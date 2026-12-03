import { affirmConfig } from './config.js';
import { affirmLog } from './redact.js';

/**
 * Affirm Direct API client (v1 Transactions API, plus v2 Read Checkout for pre-authorization checks).
 * Server-side only; it is never exposed as a proxy. Financial operations are sent exactly once per
 * call; the caller decides whether to retry (always with the same Idempotency-Key) after reconciling.
 */

export class AffirmApiError extends Error {
  /**
   * @param {object} o
   * @param {'timeout'|'network'|'http'|'invalid_response'|'not_configured'} o.kind
   */
  constructor({ kind, status = null, code = null, type = null, field = null, message, operation }) {
    super(message || `Affirm ${operation || 'request'} failed`);
    this.name = 'AffirmApiError';
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.type = type;
    this.field = field;
    this.operation = operation;
  }

  /** The request may have been applied by Affirm even though we did not get a usable answer. */
  get ambiguous() {
    return this.kind === 'timeout' || this.kind === 'network' || this.kind === 'invalid_response' || (this.kind === 'http' && this.status >= 500);
  }

  get rateLimited() {
    return this.kind === 'http' && this.status === 429;
  }

  /** A same-key request is still being processed by Affirm (documented 409). */
  get inProgress() {
    return this.kind === 'http' && this.status === 409 && /processing/i.test(this.message);
  }

  /** Affirm rejected a reused Idempotency-Key (documented 403); the earlier request's outcome must be read back. */
  get keyAlreadyUsed() {
    return this.kind === 'http' && this.status === 403 && /idempotency key/i.test(this.message);
  }

  toJSON() {
    return { kind: this.kind, status: this.status, code: this.code, type: this.type, field: this.field, message: this.message.slice(0, 200) };
  }
}

const isStr = (v) => typeof v === 'string' && v.length > 0;
const isInt = (v) => Number.isSafeInteger(v) && v >= 0;

export function validateTransaction(body, operation) {
  if (!body || typeof body !== 'object' || !isStr(body.id) || !isStr(body.status) || !isInt(body.amount) || !isStr(body.currency)) {
    throw new AffirmApiError({ kind: 'invalid_response', operation, message: `Affirm ${operation} returned an unexpected transaction shape` });
  }
  if (body.amount_refunded !== undefined && !isInt(body.amount_refunded)) {
    throw new AffirmApiError({ kind: 'invalid_response', operation, message: 'Affirm returned an invalid amount_refunded' });
  }
  if (body.events !== undefined && !Array.isArray(body.events)) {
    throw new AffirmApiError({ kind: 'invalid_response', operation, message: 'Affirm returned invalid transaction events' });
  }
  return body;
}

export function validateEvent(body, operation) {
  if (!body || typeof body !== 'object' || !isStr(body.id) || !isStr(body.type)) {
    throw new AffirmApiError({ kind: 'invalid_response', operation, message: `Affirm ${operation} returned an unexpected event shape` });
  }
  if (body.amount !== undefined && !isInt(body.amount)) {
    throw new AffirmApiError({ kind: 'invalid_response', operation, message: `Affirm ${operation} returned an invalid amount` });
  }
  return body;
}

function validateCheckout(body) {
  if (!body || typeof body !== 'object' || !isInt(body.total) || !isStr(body.currency)) {
    throw new AffirmApiError({ kind: 'invalid_response', operation: 'read_checkout', message: 'Affirm returned an unexpected checkout shape' });
  }
  return body;
}

const ID_PATTERN = /^[A-Za-z0-9-]{4,64}$/;
function assertId(id, label) {
  if (!ID_PATTERN.test(String(id || ''))) throw new TypeError(`Invalid ${label}`);
  return encodeURIComponent(id);
}

export function createAffirmClient({ config = affirmConfig, fetchImpl = (...a) => fetch(...a), sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const cfg = () => (typeof config === 'function' ? config() : config);

  async function request(operation, method, path, { body, idempotencyKey, query, readRetries = 0 } = {}) {
    const c = cfg();
    if (!c.publicKey || !c.privateKey) {
      throw new AffirmApiError({ kind: 'not_configured', operation, message: 'Affirm API keys are not configured' });
    }
    const url = new URL(`${c.apiBaseUrl}${path}`);
    for (const [k, v] of Object.entries(query || {})) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    const headers = {
      Authorization: `Basic ${Buffer.from(`${c.publicKey}:${c.privateKey}`).toString('base64')}`,
      Accept: 'application/json',
    };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

    for (let attempt = 0; ; attempt++) {
      const started = Date.now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), c.requestTimeoutMs);
      let res;
      let text = '';
      try {
        res = await fetchImpl(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal });
        text = await res.text();
      } catch (err) {
        clearTimeout(timer);
        const error = new AffirmApiError({
          kind: err?.name === 'AbortError' ? 'timeout' : 'network',
          operation,
          message: err?.name === 'AbortError' ? `Affirm ${operation} timed out` : `Affirm ${operation} network error`,
        });
        affirmLog('warn', 'affirm_api_error', { operation, ms: Date.now() - started, ...error.toJSON() });
        if (attempt < readRetries) {
          await sleep(250 * 2 ** attempt);
          continue;
        }
        throw error;
      }
      clearTimeout(timer);
      let parsed = null;
      if (text) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = null;
        }
      }
      if (res.ok) {
        if (text && parsed === null) {
          throw new AffirmApiError({ kind: 'invalid_response', status: res.status, operation, message: `Affirm ${operation} returned non-JSON` });
        }
        affirmLog('info', 'affirm_api_ok', { operation, status: res.status, ms: Date.now() - started });
        return parsed ?? {};
      }
      const error = new AffirmApiError({
        kind: 'http',
        status: res.status,
        code: parsed?.code ?? null,
        type: parsed?.type ?? null,
        field: parsed?.field ?? null,
        message: typeof parsed?.message === 'string' ? parsed.message : `Affirm ${operation} failed with HTTP ${res.status}`,
        operation,
      });
      affirmLog('warn', 'affirm_api_error', { operation, ms: Date.now() - started, ...error.toJSON() });
      if ((error.rateLimited || res.status >= 500) && attempt < readRetries) {
        const retryAfter = Number(res.headers?.get?.('retry-after'));
        await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 5) * 1000 : 500 * 2 ** attempt);
        continue;
      }
      throw error;
    }
  }

  const tx = (id) => `/api/v1/transactions/${assertId(id, 'transaction id')}`;

  return {
    /** GET /api/v2/checkout/{checkout_id}: the checkout as Affirm recorded it (total, currency, order_id). */
    async readCheckout(checkoutToken) {
      return validateCheckout(await request('read_checkout', 'GET', `/api/v2/checkout/${assertId(checkoutToken, 'checkout token')}`, { readRetries: 2 }));
    },

    /** POST /api/v1/transactions. `transaction_id` is the checkout_token from Affirm.js. */
    async authorizeTransaction({ checkoutToken, orderId, referenceId, total, currency, items, idempotencyKey }) {
      const body = { transaction_id: checkoutToken, order_id: orderId };
      if (referenceId) body.reference_id = referenceId;
      if (total !== undefined) body.total = total;
      if (currency) body.currency = currency;
      if (items) body.items = items;
      return validateTransaction(await request('authorize', 'POST', '/api/v1/transactions', { body, idempotencyKey }), 'authorize');
    },

    /** POST /api/v1/transactions/{id}/capture. No shipping fields: services are not shipped. */
    async captureTransaction(id, { orderId, referenceId, idempotencyKey } = {}) {
      const body = {};
      if (orderId) body.order_id = orderId;
      if (referenceId) body.reference_id = referenceId;
      return validateEvent(await request('capture', 'POST', `${tx(id)}/capture`, { body, idempotencyKey }), 'capture');
    },

    /** GET /api/v1/transactions/{id}?expand=events */
    async getTransaction(id, { expand = 'events' } = {}) {
      return validateTransaction(await request('read_transaction', 'GET', tx(id), { query: { expand }, readRetries: 2 }), 'read_transaction');
    },

    /** POST /api/v1/transactions/{id}/void */
    async voidTransaction(id, { referenceId, idempotencyKey } = {}) {
      const body = {};
      if (referenceId) body.reference_id = referenceId;
      return validateEvent(await request('void', 'POST', `${tx(id)}/void`, { body, idempotencyKey }), 'void');
    },

    /** POST /api/v1/transactions/{id}/refund. Amount is always explicit, never "refund everything". */
    async refundTransaction(id, { amount, referenceId, idempotencyKey }) {
      if (!Number.isSafeInteger(amount) || amount <= 0) throw new TypeError('Refund amount must be a positive integer of cents');
      const body = { amount };
      if (referenceId) body.reference_id = referenceId;
      return validateEvent(await request('refund', 'POST', `${tx(id)}/refund`, { body, idempotencyKey }), 'refund');
    },

    /** GET /api/v1/transactions (cursor pagination via before/after; `query` filters by order ID among others). */
    async listTransactions({ limit = 20, before, after, query, afterDate, beforeDate } = {}) {
      const res = await request('list_transactions', 'GET', '/api/v1/transactions', {
        query: { transaction_type: 'charge', limit, before, after, query, after_date: afterDate, before_date: beforeDate },
        readRetries: 2,
      });
      if (!Array.isArray(res.transactions)) {
        throw new AffirmApiError({ kind: 'invalid_response', operation: 'list_transactions', message: 'Affirm returned an unexpected list shape' });
      }
      res.transactions.forEach((t) => validateTransaction(t, 'list_transactions'));
      return { transactions: res.transactions, hasNext: Boolean(res.has_next), hasPrev: Boolean(res.has_prev) };
    },

    /** GET /api/v1/transactions/events */
    async listTransactionEvents({ eventType = 'all', limit = 50, afterAri, beforeAri, afterDate, beforeDate } = {}) {
      const res = await request('list_transaction_events', 'GET', '/api/v1/transactions/events', {
        query: {
          transaction_type: 'charge',
          transaction_event_type: eventType,
          limit,
          after_ari: afterAri,
          before_ari: beforeAri,
          after_date: afterDate,
          before_date: beforeDate,
        },
        readRetries: 2,
      });
      if (!Array.isArray(res.transactions)) {
        throw new AffirmApiError({ kind: 'invalid_response', operation: 'list_transaction_events', message: 'Affirm returned an unexpected events shape' });
      }
      return { transactions: res.transactions, nextPage: res.next_page || null, prevPage: res.prev_page || null };
    },

    /** POST /api/v1/transactions/{id}: order/reference metadata only. */
    async updateTransaction(id, { orderId, referenceId } = {}) {
      const body = {};
      if (orderId) body.order_id = orderId;
      if (referenceId) body.reference_id = referenceId;
      return validateEvent(await request('update', 'POST', tx(id), { body }), 'update');
    },
  };
}

let defaultClient;
export function affirmClient() {
  defaultClient ??= createAffirmClient();
  return defaultClient;
}

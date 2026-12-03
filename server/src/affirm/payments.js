import { affirmConfig } from './config.js';
import { affirmClient, AffirmApiError } from './client.js';
import {
  T,
  audit,
  withTx,
  isUniqueViolation,
  AffirmError,
  now,
  addMinutes,
  sanitizeProviderResponse,
  SYSTEM_ACTOR,
  CUSTOMER_ACTOR,
} from './repo.js';
import { hashToken, isExpired, isValidRequestKey, operationKey } from './tokens.js';
import { findSessionByRef, sessionStatusView } from './invoices.js';
import { mapProviderStatus, invoiceStatusForRefunds } from './states.js';
import { createFulfillmentEvents, dispatchAfterCommit } from './fulfillment.js';
import { isValidCents, refundableCents } from './money.js';
import { clean } from './validation.js';
import { affirmLog } from './redact.js';

/**
 * Payment lifecycle. Every financial call follows claim -> execute -> finalize:
 *   claim:    a short DB transaction records intent (operation row, IN_FLIGHT, deterministic key)
 *   execute:  the HTTP call to Affirm, with no DB transaction open
 *   finalize: a short DB transaction applies the verified outcome
 * An ambiguous outcome (timeout, network, 5xx) leaves the operation UNKNOWN. Recovery always reads
 * Affirm's state first and only then repeats the call with the same Idempotency-Key.
 */

const STALE_IN_FLIGHT_MS = 2 * 60_000;
const AUTHORIZATION_GIVE_UP_MS = 30 * 60_000;
const COLLECTED = ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED', 'REFUND_PENDING'];

let clientOverride = null;
/** Test hook: inject a client (fake Affirm). */
export function setAffirmClientForTests(client) {
  clientOverride = client;
}
const client = () => clientOverride || affirmClient();

/**
 * Lock order is always invoice -> session -> transaction. Any database transaction that changes an
 * invoice together with its sessions or transactions starts here, which rules out lock-order deadlocks.
 */
function withInvoiceLock(invoiceId, fn) {
  return withTx(async (trx) => {
    await T('affirm_invoices', trx).where({ id: invoiceId }).forNoKeyUpdate().first('id');
    return fn(trx);
  });
}

function assertReady() {
  if (!affirmConfig().ready) throw new AffirmError(503, 'affirm_not_ready', 'The Affirm integration is not enabled or not fully configured.');
}

function retryAt(attempt) {
  return addMinutes(now(), Math.min(2 ** Math.max(0, attempt - 1), 360));
}

function errorFields(error) {
  if (error instanceof AffirmApiError) {
    return { error_code: String(error.code || error.kind || 'error').slice(0, 64), error_message: String(error.message || '').slice(0, 300) };
  }
  return { error_code: 'internal_error', error_message: String(error?.message || error).slice(0, 300) };
}

function isTransient(error) {
  return !(error instanceof AffirmApiError) || error.ambiguous || error.inProgress || error.rateLimited || error.keyAlreadyUsed || error.kind === 'not_configured';
}

/* ------------------------------ operations ------------------------------ */

/**
 * Inserts the operation, or re-claims an existing one that is UNKNOWN/PENDING or stuck IN_FLIGHT.
 * Returns { op, claimed }. A re-claimed operation has attempt_count > 1, which tells the executor to
 * reconcile with Affirm before sending anything.
 */
export async function claimOperation(trx, { type, key, transactionId = null, sessionId = null, refundId = null, amount = null, actor = SYSTEM_ACTOR, reference = null }) {
  const [inserted] = await T('affirm_transaction_operations', trx)
    .insert({
      operation_type: type,
      idempotency_key: key,
      transaction_id: transactionId,
      checkout_session_id: sessionId,
      refund_id: refundId,
      amount_cents: amount,
      merchant_reference: reference,
      operation_status: 'IN_FLIGHT',
      attempt_count: 1,
      last_attempt_at: now(),
      initiated_by: actor.id ? `${actor.type}:${actor.id}`.slice(0, 255) : actor.type,
    })
    .onConflict('idempotency_key')
    .ignore()
    .returning('*');
  if (inserted) return { op: inserted, claimed: true };
  return reclaimOperation(trx, key);
}

async function reclaimOperation(trx, key) {
  const staleBefore = new Date(Date.now() - STALE_IN_FLIGHT_MS);
  const [row] = await T('affirm_transaction_operations', trx)
    .where({ idempotency_key: key })
    .andWhere((w) => w.whereIn('operation_status', ['PENDING', 'UNKNOWN']).orWhere((s) => s.where('operation_status', 'IN_FLIGHT').andWhere('last_attempt_at', '<', staleBefore)))
    .update({ operation_status: 'IN_FLIGHT', attempt_count: trx.raw('attempt_count + 1'), last_attempt_at: now(), updated_at: now() })
    .returning('*');
  if (row) return { op: row, claimed: true };
  return { op: await T('affirm_transaction_operations', trx).where({ idempotency_key: key }).first(), claimed: false };
}

async function markOperation(op, status, { error, response, trx } = {}) {
  const patch = { operation_status: status, updated_at: now() };
  if (error) Object.assign(patch, errorFields(error));
  if (response !== undefined) patch.sanitized_provider_response = sanitizeProviderResponse(response);
  if (status === 'UNKNOWN') patch.next_retry_at = retryAt(op.attempt_count);
  if (['SUCCEEDED', 'FAILED', 'CANCELLED'].includes(status)) {
    patch.completed_at = now();
    patch.next_retry_at = null;
  }
  if (status === 'SUCCEEDED') Object.assign(patch, { error_code: null, error_message: null });
  await T('affirm_transaction_operations', trx).where({ id: op.id }).update(patch);
}

async function operationUnknown(op, error, { invoiceId, transactionId, eventType }) {
  await withTx(async (trx) => {
    await markOperation(op, 'UNKNOWN', { error, trx });
    await audit(trx, { invoiceId, transactionId, eventType, metadata: { operation_id: op.id, attempt: op.attempt_count, ...errorFields(error) } });
  });
  affirmLog('warn', 'affirm_operation_unknown', { operation_id: op.id, type: op.operation_type, attempt: op.attempt_count, ...errorFields(error) });
}

/* ------------------------------ authorization ------------------------------ */

const CHECKOUT_TOKEN = /^[A-Za-z0-9-]{8,64}$/;

/**
 * Confirmation from the browser (modal onSuccess) or Affirm's redirect POST. The browser's claim of
 * success is never trusted: the checkout is read back from Affirm, authorized server-side and the
 * returned amount, currency and order are verified before anything is recorded as authorized.
 */
export async function confirmCheckout({ ref, checkoutToken }) {
  assertReady();
  if (typeof checkoutToken !== 'string' || !CHECKOUT_TOKEN.test(checkoutToken)) {
    throw new AffirmError(400, 'invalid_checkout_token', 'The Affirm checkout response was not valid.');
  }
  const session = await findSessionByRef(ref);
  if (!session) throw new AffirmError(404, 'invalid_session', 'We could not find this checkout.');
  const tokenHash = hashToken(checkoutToken);

  if (session.checkout_token_hash) {
    if (session.checkout_token_hash !== tokenHash) throw new AffirmError(409, 'session_already_confirmed', 'This checkout was already completed.');
    if (['CONFIRMATION_RECEIVED', 'AUTHORIZATION_PENDING'].includes(session.status)) return authorizeSession(session.id, checkoutToken);
    return statusResponse(session.id);
  }

  let expired = false;
  let replay = false;
  try {
    await withInvoiceLock(session.invoice_id, async (trx) => {
      const invoice = await T('affirm_invoices', trx).where({ id: session.invoice_id }).forNoKeyUpdate().first();
      const current = await T('affirm_checkout_sessions', trx).where({ id: session.id }).forNoKeyUpdate().first();
      if (current.checkout_token_hash === tokenHash) {
        replay = true;
        return;
      }
      if (current.checkout_token_hash) throw new AffirmError(409, 'session_already_confirmed', 'This checkout was already completed.');
      if (!['CREATED', 'CHECKOUT_STARTED'].includes(current.status)) {
        throw new AffirmError(409, 'session_not_active', 'This checkout is no longer active. Please start again.', { session_status: current.status });
      }
      if (isExpired(current.expires_at)) {
        expired = true;
        return;
      }
      if (invoice.environment !== affirmConfig().environment) throw new AffirmError(409, 'environment_mismatch', 'This checkout belongs to a different environment.');
      if (invoice.status !== 'OPEN' || isExpired(invoice.expires_at)) {
        throw new AffirmError(409, 'invoice_not_payable', 'This invoice can no longer be paid. No payment was taken.', { invoice_status: invoice.status });
      }
      await T('affirm_checkout_sessions', trx)
        .where({ id: session.id })
        .update({ status: 'CONFIRMATION_RECEIVED', checkout_token_hash: tokenHash, confirmed_at: now(), updated_at: now() });
      await T('affirm_invoices', trx).where({ id: invoice.id, status: 'OPEN' }).update({ status: 'PAYMENT_PENDING', updated_at: now() });
      await audit(trx, { invoiceId: invoice.id, eventType: 'CHECKOUT_CONFIRMATION_RECEIVED', actor: CUSTOMER_ACTOR, metadata: { session_id: session.id } });
    });
  } catch (error) {
    if (isUniqueViolation(error, 'affirm_checkout_sessions_checkout_token_hash_unique')) {
      await withTx((trx) => audit(trx, { invoiceId: session.invoice_id, eventType: 'CHECKOUT_TOKEN_REUSE_REJECTED', actor: CUSTOMER_ACTOR, metadata: { session_id: session.id } }));
      throw new AffirmError(409, 'checkout_token_reused', 'This Affirm checkout was already used.');
    }
    if (isUniqueViolation(error, 'affirm_checkout_sessions_one_confirming_per_invoice')) {
      throw new AffirmError(409, 'payment_in_progress', 'A payment for this invoice is already being processed.');
    }
    throw error;
  }
  if (expired) {
    await T('affirm_checkout_sessions').where({ id: session.id }).whereIn('status', ['CREATED', 'CHECKOUT_STARTED']).update({ status: 'EXPIRED', updated_at: now() });
    throw new AffirmError(410, 'session_expired', 'This checkout expired before it was completed. No payment was taken. Please start again.');
  }
  if (replay) return confirmCheckout({ ref, checkoutToken });
  return authorizeSession(session.id, checkoutToken);
}

async function failSession(sessionId, code, metadata = {}) {
  const { invoice_id: invoiceId } = await T('affirm_checkout_sessions').where({ id: sessionId }).first('invoice_id');
  await withInvoiceLock(invoiceId, async (trx) => {
    const session = await T('affirm_checkout_sessions', trx).where({ id: sessionId }).forNoKeyUpdate().first();
    await T('affirm_checkout_sessions', trx)
      .where({ id: sessionId })
      .whereIn('status', ['CREATED', 'CHECKOUT_STARTED', 'CONFIRMATION_RECEIVED', 'AUTHORIZATION_PENDING'])
      .update({ status: 'FAILED', failure_code: code, updated_at: now() });
    await reopenInvoiceIfIdle(trx, session.invoice_id);
    await audit(trx, { invoiceId: session.invoice_id, eventType: 'CHECKOUT_FAILED', metadata: { session_id: sessionId, failure_code: code, ...metadata } });
  });
}

/** PAYMENT_PENDING -> OPEN once no live transaction or confirming session remains. */
async function reopenInvoiceIfIdle(trx, invoiceId) {
  const live = await T('affirm_transactions', trx).where({ invoice_id: invoiceId }).whereNotIn('status', ['VOIDED', 'FAILED', 'EXPIRED']).first('id');
  const confirming = await T('affirm_checkout_sessions', trx).where({ invoice_id: invoiceId }).whereIn('status', ['CONFIRMATION_RECEIVED', 'AUTHORIZATION_PENDING']).first('id');
  if (live || confirming) return;
  await T('affirm_invoices', trx).where({ id: invoiceId, status: 'PAYMENT_PENDING' }).update({ status: 'OPEN', updated_at: now() });
}

function checkoutMismatch(checkout, session) {
  const problems = {};
  if (checkout.total !== session.amount_cents) problems.total = { expected: session.amount_cents, actual: checkout.total };
  if (String(checkout.currency).toUpperCase() !== session.currency) problems.currency = { expected: session.currency, actual: checkout.currency };
  if (checkout.order_id !== session.merchant_order_id) problems.order_id = { expected: session.merchant_order_id, actual: checkout.order_id ? 'different' : 'missing' };
  return Object.keys(problems).length ? problems : null;
}

async function authorizeSession(sessionId, checkoutToken) {
  let session = await T('affirm_checkout_sessions').where({ id: sessionId }).first();

  if (session.status === 'CONFIRMATION_RECEIVED') {
    let checkout;
    try {
      checkout = await client().readCheckout(checkoutToken);
    } catch (error) {
      if (error instanceof AffirmApiError && error.kind === 'http' && error.status >= 400 && error.status < 500 && error.status !== 429 && error.status !== 409) {
        await failSession(sessionId, 'checkout_invalid', { provider_status: error.status });
        throw new AffirmError(400, 'checkout_invalid', 'Affirm could not verify this checkout. No payment was taken. Please try again.');
      }
      throw new AffirmError(503, 'verification_unavailable', 'We could not reach Affirm to verify your checkout. Please wait a moment and try again.', { retryable: true });
    }
    const mismatch = checkoutMismatch(checkout, session);
    if (mismatch) {
      await failSession(sessionId, 'checkout_mismatch', { mismatch });
      throw new AffirmError(409, 'checkout_mismatch', 'We could not verify the payment details with Affirm. No payment was taken. Please start again.');
    }
  }

  let claim;
  try {
    claim = await withInvoiceLock(session.invoice_id, async (trx) => {
      session = await T('affirm_checkout_sessions', trx).where({ id: sessionId }).forNoKeyUpdate().first();
      if (!['CONFIRMATION_RECEIVED', 'AUTHORIZATION_PENDING'].includes(session.status)) return { done: true };
      let tx = await T('affirm_transactions', trx).where({ checkout_session_id: sessionId }).first();
      if (!tx) {
        [tx] = await T('affirm_transactions', trx)
          .insert({
            invoice_id: session.invoice_id,
            checkout_session_id: session.id,
            merchant_order_id: session.merchant_order_id,
            environment: session.environment,
            amount_cents: session.amount_cents,
            currency: session.currency,
            status: 'AUTHORIZATION_PENDING',
          })
          .returning('*');
        await T('affirm_checkout_sessions', trx).where({ id: sessionId }).update({ status: 'AUTHORIZATION_PENDING', updated_at: now() });
      }
      const result = await claimOperation(trx, {
        type: 'AUTHORIZE',
        key: operationKey.authorize(sessionId),
        transactionId: tx.id,
        sessionId,
        amount: tx.amount_cents,
        actor: CUSTOMER_ACTOR,
      });
      return { tx, ...result };
    });
  } catch (error) {
    if (isUniqueViolation(error, 'affirm_transactions_one_live_per_invoice')) {
      await failSession(sessionId, 'invoice_already_has_payment');
      throw new AffirmError(409, 'payment_in_progress', 'A payment for this invoice already exists. No additional payment was taken.');
    }
    throw error;
  }
  if (claim.claimed && claim.tx.status === 'AUTHORIZATION_PENDING') {
    await executeAuthorize(claim.tx, claim.op, checkoutToken);
  }
  return statusResponse(sessionId);
}

/** 202 while the outcome is still being verified, so the page keeps polling instead of showing success. */
async function statusResponse(sessionId) {
  const view = await sessionStatusView(sessionId);
  return { http: view.payment_status === 'PROCESSING' ? 202 : 200, ...view };
}

/** Finds Affirm's transaction for our order (used before any authorization retry). */
export async function findProviderTransactionByOrder(merchantOrderId) {
  const { transactions } = await client().listTransactions({ query: merchantOrderId, limit: 10 });
  const matches = transactions.filter((t) => t.order_id === merchantOrderId);
  if (matches.length > 1) {
    const live = matches.filter((t) => !['voided'].includes(String(t.status).toLowerCase()));
    if (live.length > 1) throw new AffirmError(409, 'multiple_provider_transactions', 'Affirm reports more than one transaction for this order.');
    return live[0] || matches[0];
  }
  return matches[0] || null;
}

async function executeAuthorize(tx, op, checkoutToken) {
  let providerTx = null;
  if (op.attempt_count > 1) {
    try {
      providerTx = await findProviderTransactionByOrder(tx.merchant_order_id);
    } catch (error) {
      return operationUnknown(op, error, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'AUTHORIZATION_RECOVERY_DEFERRED' });
    }
  }
  if (!providerTx) {
    if (!checkoutToken) return null;
    try {
      const invoice = await T('affirm_invoices').where({ id: tx.invoice_id }).first('invoice_number');
      providerTx = await client().authorizeTransaction({
        checkoutToken,
        orderId: tx.merchant_order_id,
        referenceId: invoice.invoice_number,
        idempotencyKey: op.idempotency_key,
      });
    } catch (error) {
      if (isTransient(error)) {
        return operationUnknown(op, error, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'AUTHORIZATION_OUTCOME_UNKNOWN' });
      }
      await withInvoiceLock(tx.invoice_id, async (trx) => {
        await markOperation(op, 'FAILED', { error, trx });
        await T('affirm_transactions', trx).where({ id: tx.id, status: 'AUTHORIZATION_PENDING' }).update({ status: 'FAILED', ...failure(error), updated_at: now() });
        await T('affirm_checkout_sessions', trx).where({ id: tx.checkout_session_id }).whereIn('status', ['CONFIRMATION_RECEIVED', 'AUTHORIZATION_PENDING']).update({ status: 'FAILED', failure_code: 'authorization_failed', updated_at: now() });
        await reopenInvoiceIfIdle(trx, tx.invoice_id);
        await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'AUTHORIZATION_FAILED', metadata: errorFields(error) });
      });
      throw new AffirmError(402, 'authorization_failed', 'Affirm could not complete this payment. No payment was taken.');
    }
  }
  return completeAuthorization(tx, op, providerTx);
}

function failure(error) {
  const f = errorFields(error);
  return { failure_code: f.error_code, failure_message: f.error_message };
}

function authorizationProblems(providerTx, tx) {
  const problems = {};
  if (providerTx.amount !== tx.amount_cents) problems.amount = { expected: tx.amount_cents, actual: providerTx.amount };
  if (String(providerTx.currency).toUpperCase() !== tx.currency) problems.currency = { expected: tx.currency, actual: providerTx.currency };
  if (providerTx.order_id && providerTx.order_id !== tx.merchant_order_id) problems.order_id = 'different';
  return Object.keys(problems).length ? problems : null;
}

/** Applies a provider authorization to our records, voiding it if it does not match the invoice. */
export async function completeAuthorization(tx, op, providerTx) {
  const problems = authorizationProblems(providerTx, tx);
  const providerState = mapProviderStatus(providerTx);
  const base = {
    affirm_transaction_id: providerTx.id,
    provider_status: String(providerTx.status).slice(0, 32),
    authorization_expires_at: providerTx.authorization_expiration ? new Date(providerTx.authorization_expiration) : null,
    updated_at: now(),
  };

  if (problems) {
    // A mismatched authorization is kept AUTHORIZED only so it can be voided; failure_code blocks capture.
    await withInvoiceLock(tx.invoice_id, async (trx) => {
      await markOperation(op, 'SUCCEEDED', { response: providerTx, trx });
      await T('affirm_transactions', trx)
        .where({ id: tx.id })
        .update({ ...base, status: providerState === 'AUTHORIZED' ? 'AUTHORIZED' : 'RECONCILIATION_REQUIRED', failure_code: 'authorization_mismatch' });
      await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'AUTHORIZATION_MISMATCH', metadata: { problems } });
    });
    if (providerState === 'AUTHORIZED') {
      try {
        await voidTransaction(tx.id, SYSTEM_ACTOR, { reason: 'authorization_mismatch', afterMismatch: true });
      } catch (error) {
        affirmLog('error', 'affirm_mismatch_void_failed', { transaction_id: tx.id, ...errorFields(error) });
      }
    }
    const after = await T('affirm_transactions').where({ id: tx.id }).first();
    await withInvoiceLock(tx.invoice_id, async (trx) => {
      await T('affirm_checkout_sessions', trx).where({ id: tx.checkout_session_id }).whereIn('status', ['CONFIRMATION_RECEIVED', 'AUTHORIZATION_PENDING']).update({ status: 'FAILED', failure_code: 'authorization_mismatch', updated_at: now() });
      if (after.status === 'VOIDED') await reopenInvoiceIfIdle(trx, tx.invoice_id);
      else await T('affirm_invoices', trx).where({ id: tx.invoice_id }).whereIn('status', ['OPEN', 'PAYMENT_PENDING']).update({ status: 'REVIEW_REQUIRED', updated_at: now() });
    });
    throw new AffirmError(409, 'authorization_mismatch', 'We could not verify the payment amount with Affirm, so the authorization was cancelled. No payment was taken.');
  }

  if (COLLECTED.includes(providerState)) {
    await withInvoiceLock(tx.invoice_id, async (trx) => {
      await markOperation(op, 'SUCCEEDED', { response: providerTx, trx });
      await T('affirm_transactions', trx).where({ id: tx.id }).update({ ...base, status: 'AUTHORIZED', authorized_at: now() });
      await T('affirm_checkout_sessions', trx).where({ id: tx.checkout_session_id }).update({ status: 'COMPLETED', updated_at: now() });
    });
    return finalizeCapture(tx.id, null, { providerTx, actor: SYSTEM_ACTOR, recovered: true });
  }

  if (providerState !== 'AUTHORIZED') {
    await withInvoiceLock(tx.invoice_id, async (trx) => {
      await markOperation(op, 'SUCCEEDED', { response: providerTx, trx });
      await T('affirm_transactions', trx).where({ id: tx.id }).update({ ...base, status: providerState === 'RECONCILIATION_REQUIRED' ? 'RECONCILIATION_REQUIRED' : providerState });
      await T('affirm_checkout_sessions', trx).where({ id: tx.checkout_session_id }).whereIn('status', ['CONFIRMATION_RECEIVED', 'AUTHORIZATION_PENDING']).update({ status: 'FAILED', failure_code: `provider_${providerState.toLowerCase()}`, updated_at: now() });
      if (providerState === 'RECONCILIATION_REQUIRED') await T('affirm_invoices', trx).where({ id: tx.invoice_id }).update({ status: 'REVIEW_REQUIRED', updated_at: now() });
      else await reopenInvoiceIfIdle(trx, tx.invoice_id);
      await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'AUTHORIZATION_UNEXPECTED_STATE', metadata: { provider_status: providerTx.status } });
    });
    return null;
  }

  try {
    await withInvoiceLock(tx.invoice_id, async (trx) => {
      await markOperation(op, 'SUCCEEDED', { response: providerTx, trx });
      await T('affirm_transactions', trx)
        .where({ id: tx.id })
        .whereIn('status', ['AUTHORIZATION_PENDING', 'RECONCILIATION_REQUIRED', 'FAILED'])
        .update({ ...base, status: 'AUTHORIZED', authorized_at: now(), failure_code: null, failure_message: null });
      await T('affirm_checkout_sessions', trx).where({ id: tx.checkout_session_id }).update({ status: 'COMPLETED', updated_at: now() });
      await T('affirm_invoices', trx).where({ id: tx.invoice_id }).whereIn('status', ['OPEN', 'PAYMENT_PENDING']).update({ status: 'PAYMENT_PENDING', updated_at: now() });
      await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'PAYMENT_AUTHORIZED', metadata: { amount_cents: providerTx.amount, authorization_expires_at: base.authorization_expires_at } });
    });
  } catch (error) {
    if (isUniqueViolation(error, 'affirm_transactions_affirm_transaction_id_unique')) {
      await withInvoiceLock(tx.invoice_id, async (trx) => {
        await T('affirm_transactions', trx).where({ id: tx.id }).update({ status: 'RECONCILIATION_REQUIRED', failure_code: 'duplicate_provider_transaction', updated_at: now() });
        await T('affirm_invoices', trx).where({ id: tx.invoice_id }).update({ status: 'REVIEW_REQUIRED', updated_at: now() });
        await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'DUPLICATE_PROVIDER_TRANSACTION' });
      });
      return null;
    }
    throw error;
  }

  if (affirmConfig().captureMode === 'automatic') {
    try {
      await captureTransaction(tx.id, SYSTEM_ACTOR, { automatic: true });
    } catch (error) {
      affirmLog('warn', 'affirm_auto_capture_deferred', { transaction_id: tx.id, ...errorFields(error) });
    }
  }
  return null;
}

/* -------------------------------- capture -------------------------------- */

export async function captureTransaction(transactionId, actor, { automatic = false } = {}) {
  assertReady();
  const claim = await withTx(async (trx) => {
    const tx = await T('affirm_transactions', trx).where({ id: transactionId }).forNoKeyUpdate().first();
    if (!tx) throw new AffirmError(404, 'not_found', 'Transaction not found.');
    if (COLLECTED.includes(tx.status)) return { done: true, tx };
    if (tx.failure_code === 'authorization_mismatch') {
      throw new AffirmError(409, 'authorization_mismatch', 'This authorization did not match the invoice and must be voided, not captured.');
    }
    if (tx.status === 'AUTHORIZED') {
      if (tx.authorization_expires_at && isExpired(tx.authorization_expires_at)) return { expired: true, tx };
      await T('affirm_transactions', trx).where({ id: tx.id }).update({ status: 'CAPTURE_PENDING', updated_at: now() });
    } else if (tx.status !== 'CAPTURE_PENDING') {
      throw new AffirmError(409, 'invalid_state', `A transaction in ${tx.status} cannot be captured.`);
    }
    const result = await claimOperation(trx, { type: 'CAPTURE', key: operationKey.capture(tx.id), transactionId: tx.id, amount: tx.amount_cents, actor });
    if (result.claimed && result.op.attempt_count === 1) {
      await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'CAPTURE_REQUESTED', actor, metadata: { automatic, amount_cents: tx.amount_cents } });
    }
    if (!result.claimed && result.op?.operation_status === 'FAILED') {
      await T('affirm_transactions', trx).where({ id: tx.id, status: 'CAPTURE_PENDING' }).update({ status: 'AUTHORIZED', updated_at: now() });
    }
    return { tx, ...result };
  });
  if (claim.done) return transactionView(transactionId);
  if (claim.expired) {
    await syncTransaction(transactionId, actor);
    throw new AffirmError(409, 'authorization_expired', 'This authorization has expired and can no longer be captured.');
  }
  if (!claim.claimed) {
    if (claim.op?.operation_status === 'FAILED') {
      throw new AffirmError(409, 'capture_previously_failed', `An earlier capture was rejected by Affirm (${claim.op.error_message || claim.op.error_code}). Run reconciliation before trying again.`);
    }
    throw new AffirmError(409, 'operation_in_progress', 'A capture for this transaction is already in progress.');
  }
  await executeCapture(claim.tx, claim.op, actor);
  return transactionView(transactionId);
}

export async function executeCapture(tx, op, actor) {
  if (op.attempt_count > 1) {
    let providerTx;
    try {
      providerTx = await client().getTransaction(tx.affirm_transaction_id);
    } catch (error) {
      return operationUnknown(op, error, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'CAPTURE_RECOVERY_DEFERRED' });
    }
    const state = mapProviderStatus(providerTx);
    if (['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(state)) return finalizeCapture(tx.id, op, { providerTx, actor, recovered: true });
    if (state !== 'AUTHORIZED') return applyProviderTerminalState(tx, op, providerTx, actor);
  }

  let event;
  try {
    event = await client().captureTransaction(tx.affirm_transaction_id, { orderId: tx.merchant_order_id, idempotencyKey: op.idempotency_key });
  } catch (error) {
    if (isTransient(error)) return operationUnknown(op, error, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'CAPTURE_OUTCOME_UNKNOWN' });
    let providerTx = null;
    try {
      providerTx = await client().getTransaction(tx.affirm_transaction_id);
    } catch {
      providerTx = null;
    }
    const state = providerTx ? mapProviderStatus(providerTx) : null;
    if (state && ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(state)) return finalizeCapture(tx.id, op, { providerTx, actor, recovered: true });
    if (state && state !== 'AUTHORIZED') return applyProviderTerminalState(tx, op, providerTx, actor);
    await withInvoiceLock(tx.invoice_id, async (trx) => {
      await markOperation(op, 'FAILED', { error, trx });
      await T('affirm_transactions', trx).where({ id: tx.id, status: 'CAPTURE_PENDING' }).update({ status: 'AUTHORIZED', updated_at: now() });
      await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'CAPTURE_FAILED', actor, metadata: errorFields(error) });
    });
    throw new AffirmError(502, 'capture_failed', `Affirm rejected the capture: ${String(error.message).slice(0, 200)}`);
  }

  let providerTx = null;
  try {
    providerTx = await client().getTransaction(tx.affirm_transaction_id);
  } catch {
    providerTx = null;
  }
  const verified = providerTx
    ? ['captured', 'partially_refunded', 'refunded'].includes(String(providerTx.status).toLowerCase()) && providerTx.amount === tx.amount_cents
    : ['capture', 'split_capture'].includes(event.type) && event.amount === tx.amount_cents;
  if (!verified) {
    await withInvoiceLock(tx.invoice_id, async (trx) => {
      await markOperation(op, 'SUCCEEDED', { response: event, trx });
      await T('affirm_transactions', trx).where({ id: tx.id }).update({ status: 'RECONCILIATION_REQUIRED', failure_code: 'capture_unverified', updated_at: now() });
      await T('affirm_invoices', trx).where({ id: tx.invoice_id }).update({ status: 'REVIEW_REQUIRED', updated_at: now() });
      await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'CAPTURE_VERIFICATION_FAILED', actor, metadata: { event_amount: event.amount, provider_status: providerTx?.status } });
    });
    throw new AffirmError(409, 'capture_verification_failed', 'Affirm accepted the capture but the captured amount could not be verified. The invoice needs review.');
  }
  return finalizeCapture(tx.id, op, { providerTx, event, actor });
}

/**
 * The single place an invoice becomes PAID. Transaction CAPTURED, invoice PAID and the fulfillment
 * events are written in one database transaction, so they always appear together.
 */
export async function finalizeCapture(transactionId, op, { providerTx = null, event = null, actor = SYSTEM_ACTOR, recovered = false }) {
  let createdEvents = [];
  const { invoice_id: invoiceId } = await T('affirm_transactions').where({ id: transactionId }).first('invoice_id');
  await withInvoiceLock(invoiceId, async (trx) => {
    const tx = await T('affirm_transactions', trx).where({ id: transactionId }).forNoKeyUpdate().first();
    if (op) await markOperation(op, 'SUCCEEDED', { response: event || providerTx, trx });
    const alreadyCaptured = tx.amount_captured_cents === tx.amount_cents && COLLECTED.includes(tx.status);
    const refunded = providerTx?.amount_refunded ?? tx.amount_refunded_cents;
    const capturedAt = tx.captured_at || now();
    if (!alreadyCaptured) {
      const providerState = providerTx ? mapProviderStatus(providerTx) : 'CAPTURED';
      await T('affirm_transactions', trx)
        .where({ id: tx.id })
        .update({
          status: ['PARTIALLY_REFUNDED', 'REFUNDED'].includes(providerState) ? providerState : 'CAPTURED',
          amount_captured_cents: tx.amount_cents,
          amount_refunded_cents: Math.min(refunded, tx.amount_cents),
          captured_at: capturedAt,
          provider_status: providerTx ? String(providerTx.status).slice(0, 32) : 'captured',
          failure_code: null,
          failure_message: null,
          updated_at: now(),
        });
    }
    const invoice = await T('affirm_invoices', trx).where({ id: tx.invoice_id }).forNoKeyUpdate().first();
    const updatedTx = await T('affirm_transactions', trx).where({ id: tx.id }).first();
    if (invoice.status === 'CANCELLED') {
      await T('affirm_invoices', trx).where({ id: invoice.id }).update({ status: 'REVIEW_REQUIRED', paid_at: capturedAt, updated_at: now() });
      await audit(trx, { invoiceId: invoice.id, transactionId: tx.id, eventType: 'CAPTURED_AFTER_CANCELLATION', actor });
    } else if (!['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(invoice.status)) {
      await T('affirm_invoices', trx).where({ id: invoice.id }).update({ status: invoiceStatusForRefunds(updatedTx), paid_at: capturedAt, updated_at: now() });
    }
    createdEvents = await createFulfillmentEvents(trx, invoice, updatedTx, capturedAt);
    if (!alreadyCaptured) {
      await audit(trx, { invoiceId: invoice.id, transactionId: tx.id, eventType: recovered ? 'PAYMENT_CAPTURED_RECOVERED' : 'PAYMENT_CAPTURED', actor, metadata: { amount_cents: tx.amount_cents } });
    }
  });
  dispatchAfterCommit(createdEvents.map((e) => e.id));
  return null;
}

/** Syncs a transaction with Affirm's terminal state (voided / expired / disputed). */
async function applyProviderTerminalState(tx, op, providerTx, actor) {
  const state = mapProviderStatus(providerTx);
  await withInvoiceLock(tx.invoice_id, async (trx) => {
    if (op) await markOperation(op, 'FAILED', { response: providerTx, error: new AffirmApiError({ kind: 'http', code: `provider_${state.toLowerCase()}`, message: `Affirm reports the transaction as ${providerTx.status}`, operation: op.operation_type }), trx });
    await T('affirm_transactions', trx)
      .where({ id: tx.id })
      .update({ status: state, provider_status: String(providerTx.status).slice(0, 32), voided_at: state === 'VOIDED' ? now() : null, updated_at: now() });
    if (state === 'RECONCILIATION_REQUIRED') await T('affirm_invoices', trx).where({ id: tx.invoice_id }).update({ status: 'REVIEW_REQUIRED', updated_at: now() });
    else await reopenInvoiceIfIdle(trx, tx.invoice_id);
    await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'PROVIDER_STATE_APPLIED', actor, metadata: { provider_status: providerTx.status, state } });
  });
  return null;
}

/* ---------------------------------- void ---------------------------------- */

export async function voidTransaction(transactionId, actor, { reason = '', cancelInvoice = false, afterMismatch = false } = {}) {
  if (!afterMismatch) assertReady();
  const claim = await withTx(async (trx) => {
    const tx = await T('affirm_transactions', trx).where({ id: transactionId }).forNoKeyUpdate().first();
    if (!tx) throw new AffirmError(404, 'not_found', 'Transaction not found.');
    if (tx.status === 'VOIDED') return { done: true, tx };
    if (COLLECTED.includes(tx.status)) throw new AffirmError(409, 'already_captured', 'This payment was captured; issue a refund instead.');
    if (tx.status === 'AUTHORIZED') {
      await T('affirm_transactions', trx).where({ id: tx.id }).update({ status: 'VOID_PENDING', updated_at: now() });
    } else if (tx.status !== 'VOID_PENDING') {
      throw new AffirmError(409, 'invalid_state', `A transaction in ${tx.status} cannot be voided.`);
    }
    const result = await claimOperation(trx, { type: 'VOID', key: operationKey.void(tx.id), transactionId: tx.id, actor, reference: cancelInvoice ? 'cancel_invoice' : null });
    if (result.claimed && result.op.attempt_count === 1) {
      await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'VOID_REQUESTED', actor, metadata: { reason: clean(reason, 300), cancel_invoice: cancelInvoice } });
    }
    return { tx, ...result };
  });
  if (claim.done) return transactionView(transactionId);
  if (!claim.claimed) throw new AffirmError(409, 'operation_in_progress', 'A void for this transaction is already in progress.');
  await executeVoid(claim.tx, claim.op, actor);
  return transactionView(transactionId);
}

export async function executeVoid(tx, op, actor) {
  if (op.attempt_count > 1) {
    let providerTx;
    try {
      providerTx = await client().getTransaction(tx.affirm_transaction_id);
    } catch (error) {
      return operationUnknown(op, error, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'VOID_RECOVERY_DEFERRED' });
    }
    const state = mapProviderStatus(providerTx);
    if (state === 'VOIDED') return finalizeVoid(tx, op, providerTx, actor);
    if (['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(state)) return finalizeCapture(tx.id, op, { providerTx, actor, recovered: true });
    if (state !== 'AUTHORIZED') return applyProviderTerminalState(tx, op, providerTx, actor);
  }
  let event;
  try {
    event = await client().voidTransaction(tx.affirm_transaction_id, { idempotencyKey: op.idempotency_key });
  } catch (error) {
    if (isTransient(error)) return operationUnknown(op, error, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'VOID_OUTCOME_UNKNOWN' });
    let providerTx = null;
    try {
      providerTx = await client().getTransaction(tx.affirm_transaction_id);
    } catch {
      providerTx = null;
    }
    const state = providerTx ? mapProviderStatus(providerTx) : null;
    if (state === 'VOIDED') return finalizeVoid(tx, op, providerTx, actor);
    if (state && state !== 'AUTHORIZED') return applyProviderTerminalState(tx, op, providerTx, actor);
    await withInvoiceLock(tx.invoice_id, async (trx) => {
      await markOperation(op, 'FAILED', { error, trx });
      await T('affirm_transactions', trx).where({ id: tx.id, status: 'VOID_PENDING' }).update({ status: 'AUTHORIZED', updated_at: now() });
      await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'VOID_FAILED', actor, metadata: errorFields(error) });
    });
    throw new AffirmError(502, 'void_failed', `Affirm rejected the void: ${String(error.message).slice(0, 200)}`);
  }
  return finalizeVoid(tx, op, event, actor);
}

async function finalizeVoid(tx, op, response, actor) {
  await withInvoiceLock(tx.invoice_id, async (trx) => {
    await markOperation(op, 'SUCCEEDED', { response, trx });
    await T('affirm_transactions', trx).where({ id: tx.id }).update({ status: 'VOIDED', provider_status: 'voided', voided_at: now(), updated_at: now() });
    if (op.merchant_reference === 'cancel_invoice') {
      await T('affirm_invoices', trx).where({ id: tx.invoice_id }).whereIn('status', ['OPEN', 'PAYMENT_PENDING', 'REVIEW_REQUIRED']).update({ status: 'CANCELLED', cancelled_at: now(), updated_at: now() });
      await T('affirm_payment_links', trx).where({ invoice_id: tx.invoice_id }).whereNull('revoked_at').update({ revoked_at: now() });
    } else {
      await reopenInvoiceIfIdle(trx, tx.invoice_id);
    }
    await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'PAYMENT_VOIDED', actor });
  });
  return null;
}

/* --------------------------------- refunds --------------------------------- */

function statusAfterRefunds(tx, pendingCount) {
  if (pendingCount > 0) return 'REFUND_PENDING';
  if (tx.amount_refunded_cents <= 0) return 'CAPTURED';
  return tx.amount_refunded_cents >= tx.amount_captured_cents ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
}

async function pendingRefunds(trx, transactionId) {
  return T('affirm_refunds', trx).where({ transaction_id: transactionId }).whereIn('status', ['PENDING', 'UNKNOWN']);
}

export async function refundTransaction(transactionId, body, requestKey, actor) {
  assertReady();
  if (!isValidRequestKey(requestKey)) throw new AffirmError(400, 'idempotency_key_required', 'A valid Idempotency-Key header is required for refunds.');
  const amount = typeof body?.amount_cents === 'string' && /^\d+$/.test(body.amount_cents) ? Number(body.amount_cents) : body?.amount_cents;
  if (!isValidCents(amount)) throw new AffirmError(400, 'invalid_amount', 'Enter the refund amount in cents as a positive whole number.');
  const reason = clean(body?.reason, 500);
  if (!reason) throw new AffirmError(400, 'reason_required', 'Enter a reason for the refund.');
  const key = operationKey.refund(transactionId, requestKey);

  const claim = await withTx(async (trx) => {
    const tx = await T('affirm_transactions', trx).where({ id: transactionId }).forNoKeyUpdate().first();
    if (!tx) throw new AffirmError(404, 'not_found', 'Transaction not found.');
    const existing = await T('affirm_refunds', trx).where({ idempotency_key: key }).first();
    if (existing) {
      if (existing.amount_cents !== amount) throw new AffirmError(409, 'idempotency_key_reused', 'This request key was already used for a different refund amount.');
      if (['SUCCEEDED', 'FAILED'].includes(existing.status)) return { done: true, tx, refund: existing };
      const result = await reclaimOperation(trx, key);
      return { tx, refund: existing, ...result };
    }
    if (!['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUND_PENDING'].includes(tx.status)) {
      throw new AffirmError(409, 'not_refundable', `A transaction in ${tx.status} cannot be refunded.`);
    }
    const pending = await pendingRefunds(trx, tx.id);
    const available = refundableCents(tx, pending.reduce((s, r) => s + r.amount_cents, 0));
    if (amount > available) throw new AffirmError(409, 'refund_exceeds_balance', `The maximum refundable amount is ${available} cents.`, { refundable_cents: available });
    const [refund] = await T('affirm_refunds', trx)
      .insert({ transaction_id: tx.id, amount_cents: amount, currency: tx.currency, reason, status: 'PENDING', idempotency_key: key, initiated_by: actor.id })
      .returning('*');
    const result = await claimOperation(trx, { type: 'REFUND', key, transactionId: tx.id, refundId: refund.id, amount, actor });
    await T('affirm_transactions', trx).where({ id: tx.id }).update({ status: 'REFUND_PENDING', updated_at: now() });
    await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'REFUND_REQUESTED', actor, metadata: { refund_id: refund.id, amount_cents: amount, reason } });
    return { tx, refund, ...result };
  });
  if (!claim.done) {
    if (!claim.claimed) throw new AffirmError(409, 'operation_in_progress', 'This refund is already being processed.');
    await executeRefund(claim.tx, claim.refund, claim.op, actor);
  }
  const refund = await T('affirm_refunds').where({ idempotency_key: key }).first();
  return { refund, transaction: await transactionView(transactionId) };
}

export async function executeRefund(tx, refund, op, actor) {
  if (op.attempt_count > 1) {
    const verdict = await reconcileRefund(tx, refund, op);
    if (verdict !== 'retry') return null;
  }
  let event;
  try {
    event = await client().refundTransaction(tx.affirm_transaction_id, { amount: refund.amount_cents, referenceId: refund.id, idempotencyKey: op.idempotency_key });
  } catch (error) {
    if (isTransient(error)) {
      await T('affirm_refunds').where({ id: refund.id, status: 'PENDING' }).update({ status: 'UNKNOWN', updated_at: now() });
      return operationUnknown(op, error, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'REFUND_OUTCOME_UNKNOWN' });
    }
    await withInvoiceLock(tx.invoice_id, async (trx) => {
      await markOperation(op, 'FAILED', { error, trx });
      await T('affirm_refunds', trx).where({ id: refund.id }).update({ status: 'FAILED', completed_at: now(), updated_at: now() });
      const locked = await T('affirm_transactions', trx).where({ id: tx.id }).forNoKeyUpdate().first();
      const pending = await pendingRefunds(trx, tx.id);
      await T('affirm_transactions', trx).where({ id: tx.id }).update({ status: statusAfterRefunds(locked, pending.length), updated_at: now() });
      await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'REFUND_FAILED', actor, metadata: { refund_id: refund.id, ...errorFields(error) } });
    });
    throw new AffirmError(502, 'refund_failed', `Affirm rejected the refund: ${String(error.message).slice(0, 200)}`);
  }
  if (event.amount !== undefined && event.amount !== refund.amount_cents) {
    await withInvoiceLock(tx.invoice_id, async (trx) => {
      await markOperation(op, 'SUCCEEDED', { response: event, trx });
      await T('affirm_refunds', trx).where({ id: refund.id }).update({ status: 'UNKNOWN', affirm_refund_reference: event.id, updated_at: now() });
      await T('affirm_transactions', trx).where({ id: tx.id }).update({ status: 'RECONCILIATION_REQUIRED', updated_at: now() });
      await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'REFUND_AMOUNT_MISMATCH', actor, metadata: { refund_id: refund.id, requested: refund.amount_cents, reported: event.amount } });
    });
    throw new AffirmError(409, 'refund_verification_failed', 'Affirm reported a different refund amount. The transaction needs review.');
  }
  return finalizeRefund(tx.id, refund.id, op, event, actor);
}

async function finalizeRefund(transactionId, refundId, op, event, actor) {
  const { invoice_id: invoiceId } = await T('affirm_transactions').where({ id: transactionId }).first('invoice_id');
  await withInvoiceLock(invoiceId, async (trx) => {
    const tx = await T('affirm_transactions', trx).where({ id: transactionId }).forNoKeyUpdate().first();
    if (op) await markOperation(op, 'SUCCEEDED', { response: event, trx });
    const [refund] = await T('affirm_refunds', trx)
      .where({ id: refundId })
      .whereIn('status', ['PENDING', 'UNKNOWN'])
      .update({ status: 'SUCCEEDED', affirm_refund_reference: event?.id ? String(event.id).slice(0, 64) : null, completed_at: now(), updated_at: now() })
      .returning('*');
    if (!refund) return;
    const refunded = Math.min(tx.amount_refunded_cents + refund.amount_cents, tx.amount_captured_cents);
    const pending = await pendingRefunds(trx, tx.id);
    const next = { ...tx, amount_refunded_cents: refunded };
    await T('affirm_transactions', trx).where({ id: tx.id }).update({ amount_refunded_cents: refunded, status: statusAfterRefunds(next, pending.length), updated_at: now() });
    await T('affirm_invoices', trx).where({ id: tx.invoice_id }).whereIn('status', ['PAID', 'PARTIALLY_REFUNDED', 'REVIEW_REQUIRED']).update({ status: invoiceStatusForRefunds(next), updated_at: now() });
    await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'REFUND_SUCCEEDED', actor, metadata: { refund_id: refund.id, amount_cents: refund.amount_cents, total_refunded_cents: refunded } });
  });
  return null;
}

/**
 * Decides an ambiguous refund from Affirm's own records: a refund event carrying our reference, or
 * the cumulative refunded amount. Returns 'done' when settled and 'retry' only when Affirm shows the
 * refund was not applied (the retry reuses the same Idempotency-Key).
 */
export async function reconcileRefund(tx, refund, op) {
  let providerTx;
  try {
    providerTx = await client().getTransaction(tx.affirm_transaction_id);
  } catch (error) {
    await operationUnknown(op, error, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'REFUND_RECOVERY_DEFERRED' });
    return 'done';
  }
  const events = Array.isArray(providerTx.events) ? providerTx.events : [];
  const matched = events.find((e) => e?.type === 'refund' && (e.reference_id === refund.id || (refund.affirm_refund_reference && e.id === refund.affirm_refund_reference)));
  if (matched) {
    await finalizeRefund(tx.id, refund.id, op, matched, SYSTEM_ACTOR);
    return 'done';
  }
  const fresh = await T('affirm_transactions').where({ id: tx.id }).first();
  const unknownCount = (await pendingRefunds(undefined, tx.id)).length;
  const providerRefunded = providerTx.amount_refunded ?? 0;
  const delta = providerRefunded - fresh.amount_refunded_cents;
  if (delta === 0) return 'retry';
  if (delta === refund.amount_cents && unknownCount === 1) {
    await finalizeRefund(tx.id, refund.id, op, { id: null }, SYSTEM_ACTOR);
    return 'done';
  }
  await withInvoiceLock(tx.invoice_id, async (trx) => {
    await T('affirm_transaction_operations', trx).where({ id: op.id }).update({ operation_status: 'UNKNOWN', next_retry_at: null, error_code: 'manual_review', error_message: 'Refund outcome could not be matched automatically', updated_at: now() });
    await T('affirm_transactions', trx).where({ id: tx.id }).update({ status: 'RECONCILIATION_REQUIRED', updated_at: now() });
    await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'REFUND_RECONCILIATION_REQUIRED', metadata: { refund_id: refund.id, provider_refunded: providerRefunded, local_refunded: fresh.amount_refunded_cents } });
  });
  return 'done';
}

/* ------------------------------ cancellation ------------------------------ */

export async function cancelInvoice(invoiceId, actor, { reason = '' } = {}) {
  const invoice = await T('affirm_invoices').where({ id: invoiceId }).first();
  if (!invoice) throw new AffirmError(404, 'not_found', 'Invoice not found.');
  if (['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(invoice.status)) throw new AffirmError(409, 'already_paid', 'This invoice is paid; issue a refund instead.');
  if (['CANCELLED', 'EXPIRED'].includes(invoice.status)) return { invoice };

  const liveTx = await T('affirm_transactions').where({ invoice_id: invoiceId }).whereNotIn('status', ['VOIDED', 'FAILED', 'EXPIRED']).first();
  if (liveTx) {
    if (liveTx.status !== 'AUTHORIZED') throw new AffirmError(409, 'operation_in_progress', `The payment is ${liveTx.status}; wait for it to settle or reconcile first.`);
    await voidTransaction(liveTx.id, actor, { reason, cancelInvoice: true });
    return { invoice: await T('affirm_invoices').where({ id: invoiceId }).first() };
  }
  await withInvoiceLock(invoiceId, async (trx) => {
    const locked = await T('affirm_invoices', trx).where({ id: invoiceId }).forNoKeyUpdate().first();
    const confirming = await T('affirm_checkout_sessions', trx).where({ invoice_id: invoiceId }).whereIn('status', ['CONFIRMATION_RECEIVED', 'AUTHORIZATION_PENDING']).first('id');
    if (confirming) throw new AffirmError(409, 'operation_in_progress', 'A customer payment is being confirmed right now; try again shortly.');
    if (!['OPEN', 'PAYMENT_PENDING', 'REVIEW_REQUIRED'].includes(locked.status)) throw new AffirmError(409, 'invalid_state', `An invoice in ${locked.status} cannot be cancelled.`);
    await T('affirm_invoices', trx).where({ id: invoiceId }).update({ status: 'CANCELLED', cancelled_at: now(), updated_at: now() });
    await T('affirm_payment_links', trx).where({ invoice_id: invoiceId }).whereNull('revoked_at').update({ revoked_at: now() });
    await T('affirm_checkout_sessions', trx).where({ invoice_id: invoiceId }).whereIn('status', ['CREATED', 'CHECKOUT_STARTED']).update({ status: 'CANCELLED', updated_at: now() });
    await audit(trx, { invoiceId, eventType: 'INVOICE_CANCELLED', actor, metadata: { reason: clean(reason, 300) } });
  });
  return { invoice: await T('affirm_invoices').where({ id: invoiceId }).first() };
}

/* -------------------------------- recovery -------------------------------- */

/** Re-claims an UNKNOWN/PENDING (or stuck IN_FLIGHT) operation for the reconciler. */
export async function reclaimOperationById(operationId) {
  const op = await T('affirm_transaction_operations').where({ id: operationId }).first();
  if (!op) return { claimed: false };
  return withTx((trx) => reclaimOperation(trx, op.idempotency_key));
}

/**
 * Resolves an authorization whose outcome is unknown. The checkout token is never stored, so
 * recovery only looks the transaction up by our order ID; if Affirm has no record after the grace
 * period, the attempt is closed as failed and the invoice reopens (no loan was created).
 */
export async function recoverAuthorization(op) {
  const tx = await T('affirm_transactions').where({ id: op.transaction_id }).first();
  if (tx.status !== 'AUTHORIZATION_PENDING') {
    await markOperation(op, ['FAILED', 'VOIDED', 'EXPIRED'].includes(tx.status) ? 'FAILED' : 'SUCCEEDED');
    return 'settled';
  }
  let providerTx;
  try {
    providerTx = await findProviderTransactionByOrder(tx.merchant_order_id);
  } catch (error) {
    await operationUnknown(op, error, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'AUTHORIZATION_RECOVERY_DEFERRED' });
    return 'deferred';
  }
  if (providerTx) {
    try {
      await completeAuthorization(tx, op, providerTx);
    } catch (error) {
      if (!(error instanceof AffirmError)) throw error;
    }
    return 'recovered';
  }
  if (Date.now() - new Date(op.created_at).getTime() < AUTHORIZATION_GIVE_UP_MS) {
    await operationUnknown(op, new AffirmApiError({ kind: 'http', code: 'not_found_yet', message: 'Affirm has no transaction for this order yet', operation: 'authorize' }), {
      invoiceId: tx.invoice_id,
      transactionId: tx.id,
      eventType: 'AUTHORIZATION_NOT_FOUND_YET',
    });
    return 'deferred';
  }
  await withInvoiceLock(tx.invoice_id, async (trx) => {
    await T('affirm_transaction_operations', trx)
      .where({ id: op.id })
      .update({ operation_status: 'FAILED', error_code: 'authorization_not_found', error_message: 'Affirm has no transaction for this order', completed_at: now(), next_retry_at: null, updated_at: now() });
    await T('affirm_transactions', trx).where({ id: tx.id, status: 'AUTHORIZATION_PENDING' }).update({ status: 'FAILED', failure_code: 'authorization_not_found', updated_at: now() });
    await T('affirm_checkout_sessions', trx).where({ id: tx.checkout_session_id }).whereIn('status', ['CONFIRMATION_RECEIVED', 'AUTHORIZATION_PENDING']).update({ status: 'FAILED', failure_code: 'authorization_not_found', updated_at: now() });
    await reopenInvoiceIfIdle(trx, tx.invoice_id);
    await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'AUTHORIZATION_NOT_FOUND' });
  });
  return 'closed';
}

/** A confirmation that never reached authorization (e.g. Read Checkout kept failing). */
export async function recoverStaleConfirmation(session) {
  let providerTx;
  try {
    providerTx = await findProviderTransactionByOrder(session.merchant_order_id);
  } catch {
    return 'deferred';
  }
  if (!providerTx) {
    await failSession(session.id, 'confirmation_abandoned');
    return 'closed';
  }
  const claim = await withTx(async (trx) => {
    const current = await T('affirm_checkout_sessions', trx).where({ id: session.id }).forNoKeyUpdate().first();
    if (current.status !== 'CONFIRMATION_RECEIVED') return null;
    const [tx] = await T('affirm_transactions', trx)
      .insert({
        invoice_id: current.invoice_id,
        checkout_session_id: current.id,
        merchant_order_id: current.merchant_order_id,
        environment: current.environment,
        amount_cents: current.amount_cents,
        currency: current.currency,
        status: 'AUTHORIZATION_PENDING',
      })
      .returning('*');
    await T('affirm_checkout_sessions', trx).where({ id: current.id }).update({ status: 'AUTHORIZATION_PENDING', updated_at: now() });
    const result = await claimOperation(trx, { type: 'AUTHORIZE', key: operationKey.authorize(current.id), transactionId: tx.id, sessionId: current.id, amount: tx.amount_cents });
    return { tx, ...result };
  });
  if (!claim?.claimed) return 'skipped';
  try {
    await completeAuthorization(claim.tx, claim.op, providerTx);
  } catch (error) {
    if (!(error instanceof AffirmError)) throw error;
  }
  return 'recovered';
}

/* ------------------------------ sync & views ------------------------------ */

/** Reads Affirm's view of one transaction and applies differences. Used by admin and reconciliation. */
export async function syncTransaction(transactionId, actor = SYSTEM_ACTOR) {
  const tx = await T('affirm_transactions').where({ id: transactionId }).first();
  if (!tx) throw new AffirmError(404, 'not_found', 'Transaction not found.');
  if (!tx.affirm_transaction_id) return { changed: false, reason: 'no_provider_id' };
  const providerTx = await client().getTransaction(tx.affirm_transaction_id);
  const state = mapProviderStatus(providerTx);
  const changes = [];

  if (['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(state) && !COLLECTED.includes(tx.status)) {
    await finalizeCapture(tx.id, null, { providerTx, actor, recovered: true });
    changes.push('capture_recorded');
  } else if (['VOIDED', 'EXPIRED'].includes(state) && ['AUTHORIZED', 'CAPTURE_PENDING', 'VOID_PENDING'].includes(tx.status)) {
    await applyProviderTerminalState(tx, null, providerTx, actor);
    changes.push(state.toLowerCase());
  } else if (state === 'RECONCILIATION_REQUIRED' && tx.status !== 'RECONCILIATION_REQUIRED') {
    await applyProviderTerminalState(tx, null, providerTx, actor);
    changes.push('review_required');
  }

  const current = await T('affirm_transactions').where({ id: tx.id }).first();
  const providerRefunded = providerTx.amount_refunded ?? 0;
  if (COLLECTED.includes(current.status) && providerRefunded > current.amount_refunded_cents) {
    const pending = await pendingRefunds(undefined, tx.id);
    if (pending.length === 0) {
      const delta = Math.min(providerRefunded, current.amount_captured_cents) - current.amount_refunded_cents;
      await withInvoiceLock(tx.invoice_id, async (trx) => {
        const [refund] = await T('affirm_refunds', trx)
          .insert({
            transaction_id: tx.id,
            amount_cents: delta,
            currency: tx.currency,
            reason: 'Recorded from Affirm during reconciliation (refund issued outside this system)',
            status: 'PENDING',
            idempotency_key: `sp-affirm:reconciled-refund:${tx.id}:${providerRefunded}`,
            initiated_by: 'reconciliation',
          })
          .onConflict('idempotency_key')
          .ignore()
          .returning('*');
        if (refund) await audit(trx, { invoiceId: tx.invoice_id, transactionId: tx.id, eventType: 'EXTERNAL_REFUND_DETECTED', actor, metadata: { amount_cents: delta, provider_refunded: providerRefunded } });
        return refund;
      }).then((refund) => (refund ? finalizeRefund(tx.id, refund.id, null, { id: null }, actor) : null));
      changes.push('external_refund_recorded');
    }
  }
  if (providerTx.authorization_expiration && current.status === 'AUTHORIZED') {
    await T('affirm_transactions').where({ id: tx.id }).update({ authorization_expires_at: new Date(providerTx.authorization_expiration), provider_status: String(providerTx.status).slice(0, 32) });
  }
  return { changed: changes.length > 0, changes, provider_status: providerTx.status };
}

export async function transactionView(transactionId) {
  const tx = await T('affirm_transactions').where({ id: transactionId }).first();
  if (!tx) return null;
  const pending = await pendingRefunds(undefined, tx.id);
  return { ...tx, refundable_cents: refundableCents(tx, pending.reduce((s, r) => s + r.amount_cents, 0)) };
}

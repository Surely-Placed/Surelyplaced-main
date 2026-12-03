import os from 'os';
import { affirmConfig } from './config.js';
import { T, raw, SCHEMA, audit, withTx, AffirmError, now, addMinutes } from './repo.js';
import { buildAcknowledgementEmail, buildInstructionsEmail, sendAffirmEmail } from './email.js';
import { affirmLog } from './redact.js';
import { parsePagination } from './validation.js';

/**
 * Durable, pluggable fulfillment. Events are inserted in the same database transaction that marks
 * the invoice PAID, then processed outside any payment request by `processDueFulfillment` (called
 * after commit and from the CLI). Handlers never invent links, scores or third-party contracts:
 * when a service has no configured delivery, the event waits in AWAITING_CONFIGURATION.
 */

export const PAYMENT_CAPTURED_EVENT = 'AFFIRM_PAYMENT_CAPTURED';
const LOCK_MINUTES = 5;
const MAX_ATTEMPTS = 5;
const BACKOFF_MINUTES = [1, 5, 30, 120, 720];

export function fulfillmentActions(invoice) {
  const actions = ['ACKNOWLEDGEMENT_EMAIL'];
  if (invoice.fulfillment_type && !['NONE', 'ACKNOWLEDGEMENT_EMAIL'].includes(invoice.fulfillment_type)) actions.push(invoice.fulfillment_type);
  for (const extra of invoice.fulfillment_config?.additional_actions || []) if (!actions.includes(extra) && extra !== 'NONE') actions.push(extra);
  return actions;
}

export function buildFulfillmentPayload(invoice, tx, capturedAt = now()) {
  return {
    invoice_id: invoice.id,
    invoice_number: invoice.invoice_number,
    transaction_id: tx.id,
    affirm_transaction_id: tx.affirm_transaction_id,
    candidate_name: invoice.candidate_name,
    candidate_email: invoice.candidate_email,
    candidate_phone: invoice.candidate_phone || null,
    service_name: invoice.service_name,
    payment_purpose: invoice.payment_purpose,
    amount_cents: tx.amount_cents,
    currency: tx.currency,
    captured_at: new Date(capturedAt).toISOString(),
    fulfillment_type: invoice.fulfillment_type,
    product_id: invoice.product_id,
    environment: invoice.environment,
    next_steps: invoice.fulfillment_config?.next_steps || null,
  };
}

/** Must be called inside the transaction that records the capture. Duplicate calls are no-ops. */
export async function createFulfillmentEvents(trx, invoice, tx, capturedAt) {
  const payload = buildFulfillmentPayload(invoice, tx, capturedAt);
  const rows = fulfillmentActions(invoice).map((type) => ({
    invoice_id: invoice.id,
    transaction_id: tx.id,
    event_type: PAYMENT_CAPTURED_EVENT,
    fulfillment_type: type,
    payload,
    status: 'PENDING',
    idempotency_key: `${PAYMENT_CAPTURED_EVENT}:${tx.id}:${type}`,
  }));
  return T('affirm_fulfillment_events', trx).insert(rows).onConflict('idempotency_key').ignore().returning(['id', 'fulfillment_type']);
}

/* ------------------------------- handlers ------------------------------- */

const awaiting = (reason) => ({ status: 'AWAITING_CONFIGURATION', result: { reason } });

async function acknowledgementHandler(event, { variant } = {}) {
  const cfg = affirmConfig();
  if (!cfg.acknowledgementEmailEnabled) return awaiting('acknowledgement_email_disabled');
  const message = buildAcknowledgementEmail({ ...event.payload, next_steps: event.payload.next_steps }, { variant: variant || event.fulfillment_type });
  const outcome = await sendAffirmEmail({ to: event.payload.candidate_email, message, messageId: `<affirm-${event.id}@surelyplaced.com>` });
  if (outcome.skipped) return awaiting(outcome.skipped);
  return { status: 'COMPLETED', result: { email_sent: true, sandbox_redirected: outcome.sandbox_redirected, provider_message_id: outcome.provider_message_id } };
}

async function configuredInstructionsHandler(event, title) {
  const cfg = affirmConfig();
  const invoice = await T('affirm_invoices').where({ id: event.invoice_id }).first();
  const config = invoice?.fulfillment_config || {};
  if (!config.link_url && !config.instructions) return awaiting('service_delivery_not_configured');
  if (!cfg.acknowledgementEmailEnabled) return awaiting('acknowledgement_email_disabled');
  const message = buildInstructionsEmail(event.payload, { title, instructions: config.instructions, linkUrl: config.link_url });
  const outcome = await sendAffirmEmail({ to: event.payload.candidate_email, message, messageId: `<affirm-${event.id}@surelyplaced.com>` });
  if (outcome.skipped) return awaiting(outcome.skipped);
  return { status: 'COMPLETED', result: { email_sent: true, link_configured: Boolean(config.link_url), sandbox_redirected: outcome.sandbox_redirected } };
}

/**
 * Assessment providers register here once a real integration contract exists. None is configured,
 * so assessment events wait; no link is ever fabricated and nothing is marked delivered.
 */
export const assessmentProviders = new Map();

async function assessmentHandler(event) {
  const cfg = affirmConfig();
  const provider = cfg.assessmentProvider ? assessmentProviders.get(cfg.assessmentProvider) : null;
  if (!provider) return awaiting('assessment_provider_not_configured');
  return provider(event);
}

export const handlers = {
  ACKNOWLEDGEMENT_EMAIL: (e) => acknowledgementHandler(e, { variant: 'ACKNOWLEDGEMENT_EMAIL' }),
  CAREER_SERVICES_CONFIRMATION: (e) => acknowledgementHandler(e, { variant: 'CAREER_SERVICES_CONFIRMATION' }),
  ASSESSMENT_LINK: assessmentHandler,
  MOCK_INTERVIEW_LINK: (e) => configuredInstructionsHandler(e, 'Your mock interview'),
  MENTORSHIP_ONBOARDING: (e) => configuredInstructionsHandler(e, 'Welcome to your mentorship'),
  CUSTOM: (e) => configuredInstructionsHandler(e, 'Next steps for your service'),
  NONE: async () => ({ status: 'COMPLETED', result: { action: 'none' } }),
};

/* ------------------------------- processing ------------------------------- */

/**
 * Claims due events with SKIP LOCKED so concurrent workers never process the same event. An event
 * left PROCESSING by a crashed worker may already have sent its email, so it becomes FAILED for a
 * manual decision instead of being resent.
 */
export async function claimDueEvents(limit = 10, ids = null) {
  await raw(
    `UPDATE "${SCHEMA}".affirm_fulfillment_events
        SET status = 'FAILED', locked_until = NULL, updated_at = now(),
            last_error = 'Worker stopped while delivering; delivery outcome unknown. Verify, then retry manually.'
      WHERE status = 'PROCESSING' AND locked_until < now()`
  );
  const idFilter = ids ? `AND id = ANY(?::uuid[])` : '';
  const result = await raw(
    `UPDATE "${SCHEMA}".affirm_fulfillment_events e
        SET status = 'PROCESSING', attempt_count = e.attempt_count + 1,
            locked_until = now() + interval '${LOCK_MINUTES} minutes', updated_at = now()
      WHERE e.id IN (
        SELECT id FROM "${SCHEMA}".affirm_fulfillment_events
         WHERE status IN ('PENDING', 'RETRY_PENDING') AND (next_retry_at IS NULL OR next_retry_at <= now()) ${idFilter}
         ORDER BY created_at
         LIMIT ?
         FOR UPDATE SKIP LOCKED)
      RETURNING e.*`,
    ids ? [ids, limit] : [limit]
  );
  return result.rows;
}

async function finish(event, patch, auditType, metadata) {
  await withTx(async (trx) => {
    const [row] = await T('affirm_fulfillment_events', trx)
      .where({ id: event.id, status: 'PROCESSING' })
      .update({ ...patch, locked_until: null, updated_at: now() })
      .returning('id');
    if (row) await audit(trx, { invoiceId: event.invoice_id, transactionId: event.transaction_id, eventType: auditType, metadata: { fulfillment_event_id: event.id, fulfillment_type: event.fulfillment_type, ...metadata } });
  });
}

export async function processEvent(event) {
  const handler = handlers[event.fulfillment_type];
  try {
    if (!handler) throw Object.assign(new Error(`No handler for ${event.fulfillment_type}`), { retryable: false });
    const outcome = await handler(event);
    if (outcome.status === 'COMPLETED') {
      await finish(event, { status: 'COMPLETED', result: outcome.result, processed_at: now(), last_error: null }, 'FULFILLMENT_COMPLETED', outcome.result);
    } else {
      await finish(event, { status: 'AWAITING_CONFIGURATION', result: outcome.result, last_error: null }, 'FULFILLMENT_AWAITING_CONFIGURATION', outcome.result);
    }
    return outcome.status;
  } catch (error) {
    const message = String(error?.message || 'Fulfillment failed').slice(0, 500);
    if (error?.retryable && event.attempt_count < MAX_ATTEMPTS) {
      const delay = BACKOFF_MINUTES[Math.min(event.attempt_count - 1, BACKOFF_MINUTES.length - 1)];
      await finish(event, { status: 'RETRY_PENDING', next_retry_at: addMinutes(now(), delay), last_error: message }, 'FULFILLMENT_RETRY_SCHEDULED', { attempt: event.attempt_count });
      return 'RETRY_PENDING';
    }
    await finish(event, { status: 'FAILED', last_error: message }, 'FULFILLMENT_FAILED', { attempt: event.attempt_count, ambiguous: Boolean(error?.ambiguous) });
    affirmLog('error', 'affirm_fulfillment_failed', { fulfillment_event_id: event.id, fulfillment_type: event.fulfillment_type, error: message });
    return 'FAILED';
  }
}

export async function processDueFulfillment({ limit = 10, ids = null } = {}) {
  const cfg = affirmConfig();
  if (!cfg.fulfillmentEnabled) return { skipped: 'fulfillment_disabled', processed: 0 };
  const events = await claimDueEvents(limit, ids);
  const summary = { processed: events.length, worker: os.hostname(), outcomes: {} };
  for (const event of events) {
    const status = await processEvent(event);
    summary.outcomes[status] = (summary.outcomes[status] || 0) + 1;
  }
  return summary;
}

/** Best-effort, post-commit dispatch for freshly created events. Durable state is already saved. */
export function dispatchAfterCommit(eventIds) {
  const cfg = affirmConfig();
  if (!cfg.fulfillmentEnabled || !eventIds?.length || process.env.AFFIRM_INLINE_FULFILLMENT === 'false') return;
  setImmediate(() => {
    processDueFulfillment({ limit: eventIds.length, ids: eventIds }).catch((error) =>
      affirmLog('error', 'affirm_fulfillment_dispatch_failed', { error: String(error?.message || error).slice(0, 200) })
    );
  });
}

/** Admin retry: only FAILED or AWAITING_CONFIGURATION events, and always audited. */
export async function retryFulfillmentEvent(eventId, actor) {
  return withTx(async (trx) => {
    const event = await T('affirm_fulfillment_events', trx).where({ id: eventId }).forNoKeyUpdate().first();
    if (!event) throw new AffirmError(404, 'not_found', 'Fulfillment event not found.');
    if (!['FAILED', 'AWAITING_CONFIGURATION'].includes(event.status)) {
      throw new AffirmError(409, 'not_retryable', `Events in ${event.status} cannot be retried.`);
    }
    const [row] = await T('affirm_fulfillment_events', trx)
      .where({ id: eventId })
      .update({ status: 'PENDING', next_retry_at: null, attempt_count: 0, updated_at: now() })
      .returning('*');
    await audit(trx, { invoiceId: event.invoice_id, transactionId: event.transaction_id, eventType: 'FULFILLMENT_RETRY_REQUESTED', actor, metadata: { fulfillment_event_id: eventId, previous_status: event.status } });
    return row;
  });
}

export async function listFulfillmentEvents(query = {}) {
  const { page, pageSize, offset } = parsePagination(query);
  const statuses = ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'RETRY_PENDING', 'AWAITING_CONFIGURATION', 'CANCELLED'];
  const base = () => {
    const q = T('affirm_fulfillment_events as f');
    if (statuses.includes(query.status)) q.where('f.status', query.status);
    return q;
  };
  const [{ count }] = await base().count({ count: '*' });
  const items = await base()
    .leftJoin('affirm_invoices as i', 'i.id', 'f.invoice_id')
    .select(
      ...['id', 'invoice_id', 'transaction_id', 'event_type', 'fulfillment_type', 'status', 'attempt_count', 'next_retry_at', 'last_error', 'result', 'processed_at', 'created_at'].map((c) => `f.${c}`),
      'i.invoice_number',
      'i.candidate_email'
    )
    .orderBy('f.created_at', 'desc')
    .limit(pageSize)
    .offset(offset);
  return { items, page, pageSize, total: Number(count) };
}

import db from '../db.js';
import { DB_SCHEMA } from '../db-schema.js';
import { redact } from './redact.js';

/** Query builder for an Affirm table, optionally inside a transaction. */
export function T(name, trx = db) {
  return trx(name).withSchema(DB_SCHEMA);
}

export function withTx(fn) {
  return db.transaction(fn);
}

export function raw(sql, bindings, trx = db) {
  return trx.raw(sql, bindings);
}

export const SCHEMA = DB_SCHEMA;

export function isUniqueViolation(error, constraint) {
  return error?.code === '23505' && (!constraint || error.constraint === constraint);
}

export async function audit(trx, { invoiceId = null, transactionId = null, eventType, actor = SYSTEM_ACTOR, metadata = {} }) {
  await T('affirm_audit_events', trx).insert({
    invoice_id: invoiceId,
    transaction_id: transactionId,
    event_type: eventType,
    actor_type: actor.type,
    actor_id: actor.id ? String(actor.id).slice(0, 255) : null,
    sanitized_metadata: redact(metadata),
  });
}

export const SYSTEM_ACTOR = Object.freeze({ type: 'SYSTEM', id: 'system' });
export const CUSTOMER_ACTOR = Object.freeze({ type: 'CUSTOMER', id: null });

/** Error with a stable code and HTTP status, safe to show to the caller. */
export class AffirmError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.name = 'AffirmError';
    this.status = status;
    this.code = code;
    Object.assign(this, extra);
  }
}

export function now() {
  return new Date();
}

export function addHours(date, hours) {
  return new Date(date.getTime() + hours * 3600_000);
}

export function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60_000);
}

/** Provider responses are stored only in this reduced form. */
export function sanitizeProviderResponse(body) {
  if (!body || typeof body !== 'object') return null;
  const pick = (o) => ({
    id: o.id,
    type: o.type,
    status: o.status,
    amount: o.amount,
    amount_refunded: o.amount_refunded,
    currency: o.currency,
    order_id: o.order_id,
    authorization_expiration: o.authorization_expiration,
    created: o.created,
    reference_id: o.reference_id,
  });
  const out = pick(body);
  if (Array.isArray(body.events)) out.events = body.events.slice(0, 20).map(pick);
  return redact(JSON.parse(JSON.stringify(out)), { pii: true });
}

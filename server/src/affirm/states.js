/**
 * Internal state machines. Every status change goes through `assertTransition`, and the database
 * updates are additionally guarded with `WHERE status IN (...)` so concurrent writers cannot skip a step.
 */

export const INVOICE = {
  OPEN: ['PAYMENT_PENDING', 'CANCELLED', 'EXPIRED', 'REVIEW_REQUIRED'],
  PAYMENT_PENDING: ['OPEN', 'PAID', 'CANCELLED', 'REVIEW_REQUIRED', 'EXPIRED'],
  PAID: ['PARTIALLY_REFUNDED', 'REFUNDED', 'REVIEW_REQUIRED'],
  PARTIALLY_REFUNDED: ['PARTIALLY_REFUNDED', 'REFUNDED', 'REVIEW_REQUIRED'],
  REFUNDED: [],
  CANCELLED: [],
  EXPIRED: [],
  REVIEW_REQUIRED: ['OPEN', 'PAYMENT_PENDING', 'PAID', 'PARTIALLY_REFUNDED', 'REFUNDED', 'CANCELLED'],
};

export const SESSION = {
  CREATED: ['CHECKOUT_STARTED', 'CONFIRMATION_RECEIVED', 'CANCELLED', 'EXPIRED', 'FAILED'],
  CHECKOUT_STARTED: ['CONFIRMATION_RECEIVED', 'CANCELLED', 'EXPIRED', 'FAILED'],
  CONFIRMATION_RECEIVED: ['AUTHORIZATION_PENDING', 'FAILED', 'COMPLETED'],
  AUTHORIZATION_PENDING: ['COMPLETED', 'FAILED'],
  COMPLETED: [],
  CANCELLED: [],
  FAILED: [],
  EXPIRED: [],
};

export const TRANSACTION = {
  AUTHORIZATION_PENDING: ['AUTHORIZED', 'FAILED', 'RECONCILIATION_REQUIRED', 'CAPTURED', 'VOIDED'],
  AUTHORIZED: ['CAPTURE_PENDING', 'VOID_PENDING', 'CAPTURED', 'VOIDED', 'EXPIRED', 'RECONCILIATION_REQUIRED'],
  CAPTURE_PENDING: ['CAPTURED', 'AUTHORIZED', 'VOIDED', 'EXPIRED', 'RECONCILIATION_REQUIRED'],
  CAPTURED: ['REFUND_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED', 'RECONCILIATION_REQUIRED'],
  VOID_PENDING: ['VOIDED', 'AUTHORIZED', 'CAPTURED', 'RECONCILIATION_REQUIRED'],
  REFUND_PENDING: ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED', 'RECONCILIATION_REQUIRED'],
  PARTIALLY_REFUNDED: ['REFUND_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED', 'RECONCILIATION_REQUIRED'],
  REFUNDED: [],
  VOIDED: [],
  FAILED: [],
  EXPIRED: [],
  RECONCILIATION_REQUIRED: [
    'AUTHORIZED',
    'CAPTURED',
    'PARTIALLY_REFUNDED',
    'REFUNDED',
    'VOIDED',
    'EXPIRED',
    'FAILED',
    'RECONCILIATION_REQUIRED',
  ],
};

export const FULFILLMENT = {
  PENDING: ['PROCESSING', 'CANCELLED', 'AWAITING_CONFIGURATION'],
  PROCESSING: ['COMPLETED', 'FAILED', 'RETRY_PENDING', 'AWAITING_CONFIGURATION'],
  RETRY_PENDING: ['PROCESSING', 'CANCELLED'],
  AWAITING_CONFIGURATION: ['PENDING', 'PROCESSING', 'CANCELLED'],
  FAILED: ['PENDING', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

const MACHINES = { invoice: INVOICE, session: SESSION, transaction: TRANSACTION, fulfillment: FULFILLMENT };

export class InvalidTransitionError extends Error {
  constructor(machine, from, to) {
    super(`Invalid ${machine} transition ${from} -> ${to}`);
    this.name = 'InvalidTransitionError';
    this.machine = machine;
    this.from = from;
    this.to = to;
  }
}

export function canTransition(machine, from, to) {
  return Boolean(MACHINES[machine]?.[from]?.includes(to));
}

export function assertTransition(machine, from, to) {
  if (!canTransition(machine, from, to)) throw new InvalidTransitionError(machine, from, to);
}

/** States from which a transition to `to` is allowed (for guarded UPDATE ... WHERE status IN (...)). */
export function sourcesFor(machine, to) {
  return Object.entries(MACHINES[machine]).filter(([, targets]) => targets.includes(to)).map(([from]) => from);
}

/** Transaction states that still hold or have collected funds (block a second collection). */
export const LIVE_TRANSACTION_STATES = Object.keys(TRANSACTION).filter((s) => !['VOIDED', 'FAILED', 'EXPIRED'].includes(s));

/**
 * Affirm transaction `status` -> internal status. `voided` covers both a merchant void and an expired
 * authorization; the events list tells them apart.
 */
export function mapProviderStatus(providerTx) {
  const status = String(providerTx?.status || '').toLowerCase();
  const events = Array.isArray(providerTx?.events) ? providerTx.events : [];
  switch (status) {
    case 'authorized':
      return 'AUTHORIZED';
    case 'captured':
      return 'CAPTURED';
    case 'partially_refunded':
      return 'PARTIALLY_REFUNDED';
    case 'refunded':
      return 'REFUNDED';
    case 'voided':
      return events.some((e) => ['auth_expired', 'expire_authorization'].includes(e?.type)) &&
        !events.some((e) => e?.type === 'void')
        ? 'EXPIRED'
        : 'VOIDED';
    case 'disputed':
    case 'dispute_refunded':
    default:
      return 'RECONCILIATION_REQUIRED';
  }
}

/** Sum of captured amounts from provider events (capture and split_capture). */
export function capturedFromEvents(providerTx) {
  const events = Array.isArray(providerTx?.events) ? providerTx.events : [];
  return events.filter((e) => ['capture', 'split_capture'].includes(e?.type)).reduce((sum, e) => sum + (Number.isSafeInteger(e.amount) ? e.amount : 0), 0);
}

/** Invoice status implied by a transaction's refund position. */
export function invoiceStatusForRefunds(tx) {
  if (tx.amount_refunded_cents <= 0) return 'PAID';
  return tx.amount_refunded_cents >= tx.amount_captured_cents ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
}

/** Customer-facing payment status: derived only from server-side state, never from browser input. */
export function customerPaymentStatus(invoice, transaction, session) {
  if (invoice.status === 'PAID' || invoice.status === 'PARTIALLY_REFUNDED') return 'PAID';
  if (invoice.status === 'REFUNDED') return 'REFUNDED';
  if (invoice.status === 'CANCELLED') return 'CANCELLED';
  if (invoice.status === 'EXPIRED') return 'EXPIRED';
  if (invoice.status === 'REVIEW_REQUIRED') return 'VERIFICATION_REQUIRED';
  if (transaction) {
    if (['AUTHORIZED', 'CAPTURE_PENDING'].includes(transaction.status)) return 'AWAITING_CAPTURE';
    if (['AUTHORIZATION_PENDING', 'RECONCILIATION_REQUIRED'].includes(transaction.status)) return 'PROCESSING';
  }
  if (session) {
    if (['CONFIRMATION_RECEIVED', 'AUTHORIZATION_PENDING'].includes(session.status)) return 'PROCESSING';
    if (session.status === 'CANCELLED') return 'CHECKOUT_CANCELLED';
    if (session.status === 'FAILED') return 'FAILED';
  }
  return 'UNPAID';
}

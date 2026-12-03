/**
 * Money helpers. Amounts are integer cents end to end; dollar strings are parsed digit by digit
 * so no floating-point arithmetic ever touches a financial value.
 */

const DOLLARS = /^\$?\s*(\d{1,7}(?:,\d{3})*|\d+)(?:\.(\d{1,2}))?$/;

/** Parses "1,250.50", "$99" or "99.5" into integer cents. Returns null for anything else. */
export function dollarsToCents(input) {
  if (typeof input === 'number') return null;
  const match = DOLLARS.exec(String(input ?? '').trim());
  if (!match) return null;
  const whole = match[1].replace(/,/g, '');
  if (whole.length > 8) return null;
  const fraction = (match[2] || '').padEnd(2, '0');
  const cents = Number(whole) * 100 + Number(fraction);
  return Number.isSafeInteger(cents) ? cents : null;
}

/** Accepts only a positive safe integer number of cents. */
export function isValidCents(value) {
  return Number.isSafeInteger(value) && value > 0;
}

/** Reads an amount from either `amount_cents` (integer) or `amount` (dollar string). */
export function readAmountCents(body = {}) {
  if (body.amount_cents !== undefined && body.amount_cents !== null && body.amount_cents !== '') {
    const n = typeof body.amount_cents === 'string' && /^\d+$/.test(body.amount_cents) ? Number(body.amount_cents) : body.amount_cents;
    return isValidCents(n) ? n : null;
  }
  if (body.amount !== undefined) return dollarsToCents(body.amount);
  return null;
}

export function formatUsd(cents) {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const whole = Math.trunc(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}$${whole}.${String(abs % 100).padStart(2, '0')}`;
}

/** Remaining refundable balance; never negative. */
export function refundableCents({ amount_captured_cents = 0, amount_refunded_cents = 0 }, pendingRefundCents = 0) {
  return Math.max(0, amount_captured_cents - amount_refunded_cents - pendingRefundCents);
}

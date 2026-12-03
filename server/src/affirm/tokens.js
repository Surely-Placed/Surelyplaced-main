import crypto from 'crypto';

/** 256-bit URL-safe random token. Only its hash is ever stored. */
export function generateToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

/** Format check before any lookup, so malformed input never reaches the database. */
export function isWellFormedToken(token) {
  return typeof token === 'string' && /^[A-Za-z0-9_-]{32,128}$/.test(token);
}

export function isExpired(expiresAt, now = new Date()) {
  return !expiresAt || new Date(expiresAt).getTime() <= now.getTime();
}

/**
 * Deterministic operation keys: a retry of the same financial operation always reuses the same
 * Idempotency-Key, so a timeout never leads to a second, differently keyed request.
 */
export const operationKey = {
  authorize: (checkoutSessionId) => `sp-affirm:authorize:${checkoutSessionId}`,
  capture: (transactionId) => `sp-affirm:capture:${transactionId}`,
  void: (transactionId) => `sp-affirm:void:${transactionId}`,
  refund: (transactionId, requestKey) => `sp-affirm:refund:${transactionId}:${requestKey}`,
  update: (transactionId, requestKey) => `sp-affirm:update:${transactionId}:${requestKey}`,
};

export function isValidRequestKey(key) {
  return typeof key === 'string' && /^[A-Za-z0-9_-]{16,100}$/.test(key);
}

export function fingerprint(value) {
  return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

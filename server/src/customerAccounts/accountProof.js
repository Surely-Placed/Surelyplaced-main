/**
 * Short-lived proof that this browser just signed up or logged in with an account email.
 *
 * The payment-success page sends it to /api/scholarship/prepn-handoff, so the Prepn test is
 * granted to, and the Prepn session opened for, the account email instead of the email on the
 * Dubai form. The browser cannot pick that email itself: the handoff signs a Prepn user in with
 * no OTP, so the email must come from a password check on this server.
 *
 *   <base64url({ email, exp })>.<base64url(HMAC-SHA256(key, payload))>
 *   key = HMAC-SHA256(SCHOLARSHIP_TOKEN_SECRET, "customer-account-proof")
 *
 * The derived key keeps a proof from ever verifying as a scholarship token, and back.
 */
import crypto from 'crypto';

export const ACCOUNT_PROOF_TTL_MS = 30 * 60 * 1000;
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function key(secret) {
  return crypto.createHmac('sha256', secret).update('customer-account-proof').digest();
}

function sign(payload, secret) {
  return crypto.createHmac('sha256', key(secret)).update(payload).digest('base64url');
}

function defaultSecret() {
  return process.env.SCHOLARSHIP_TOKEN_SECRET || '';
}

/** A proof for this email, or '' when there is no secret or the email is unusable. */
export function signAccountProof(email, { secret = defaultSecret(), now = Date.now() } = {}) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!secret || !EMAIL_PATTERN.test(normalized)) return '';
  const payload = Buffer.from(JSON.stringify({ email: normalized, exp: now + ACCOUNT_PROOF_TTL_MS }), 'utf8').toString('base64url');
  return `${payload}.${sign(payload, secret)}`;
}

/** The proven email, or '' when the proof is missing, forged, malformed or expired. */
export function verifyAccountProof(proof, { secret = defaultSecret(), now = Date.now() } = {}) {
  if (!secret || typeof proof !== 'string' || proof.length > 1024) return '';
  const parts = proof.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return '';
  const [payload, signature] = parts;
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return '';
  let body;
  try {
    body = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return '';
  }
  if (!body || typeof body.email !== 'string' || typeof body.exp !== 'number' || now > body.exp) return '';
  return EMAIL_PATTERN.test(body.email) ? body.email : '';
}

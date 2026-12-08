/**
 * Prepn login prefill for the scholarship handoff.
 *
 * The redirect to Prepn carries the email the test was granted to, so Prepn's sign-in form
 * opens with it filled in. Prepn prefills only when the signature checks out, so a link
 * built anywhere but this server cannot prefill an email:
 *
 *   ?ref=surelyplaced&login_hint=<email>&sp_ts=<unix seconds>&sp_sig=<hex>
 *   sp_sig = HMAC-SHA256(PREPN_HANDOFF_SECRET, "surelyplaced|<email lowercased>|<sp_ts>")
 *
 * Without a secret the URL is returned unchanged.
 */
import crypto from 'crypto';

export const HANDOFF_REF = 'surelyplaced';
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function signLoginHint(email, ts, secret) {
  return crypto.createHmac('sha256', secret).update(`${HANDOFF_REF}|${email}|${ts}`).digest('hex');
}

export function withLoginHint(redirectUrl, email, secret, now = Date.now()) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!redirectUrl || !secret || !EMAIL_PATTERN.test(normalized)) return redirectUrl;
  try {
    const url = new URL(redirectUrl);
    const ts = String(Math.floor(now / 1000));
    url.searchParams.set('ref', HANDOFF_REF);
    url.searchParams.set('login_hint', normalized);
    url.searchParams.set('sp_ts', ts);
    url.searchParams.set('sp_sig', signLoginHint(normalized, ts, secret));
    return url.toString();
  } catch {
    return redirectUrl;
  }
}

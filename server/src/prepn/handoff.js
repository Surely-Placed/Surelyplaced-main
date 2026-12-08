import { table } from '../db.js';
import { resolveScholarshipLead } from '../services/razorpayPayments.js';
import { config } from '../config.js';
import { verifyAccountProof } from '../customerAccounts/accountProof.js';
import { openPrepnTest } from './grant.js';
import { withLoginHint } from './loginHint.js';
import { createPrepnSession, withSessionId } from './session.js';

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/** The captured payment of this lead: the given order id when it belongs to the lead, else the latest. */
export function pickCapturedPayment(payments, orderId) {
  const captured = (payments || []).filter((row) => row?.status === 'captured');
  if (orderId) return captured.find((row) => row.gateway_order_id === orderId) || null;
  return [...captured].sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')))[0] || null;
}

const productionIo = {
  resolveLead: (token) => resolveScholarshipLead({ token }),
  capturedForLead: (leadId) => table('razorpay_payments').where({ lead_id: leadId, status: 'captured' }),
  open: (gatewayOrderId, email) => openPrepnTest(gatewayOrderId, { email }),
  verifyProof: (proof) => verifyAccountProof(proof),
  hintSecret: config.prepn?.handoffSecret || '',
  createSession: (email) => createPrepnSession(email),
  log: (message) => console.error(message),
};

/**
 * Where the browser goes once the test is granted. Signed in on Prepn through a one-time
 * session id when that works. Otherwise the same page with the signed email prefill, so the
 * user can still sign in there with email OTP. Logs only a short code: never the email,
 * credentials or session id.
 */
export async function prepnLoginUrl(pageUrl, email, io) {
  const fallback = () => withLoginHint(pageUrl, email, io.hintSecret);
  if (!io.createSession) return fallback();
  let session;
  try {
    session = await io.createSession(email);
  } catch {
    session = { state: 'failed', code: 'session_crashed' };
  }
  if (session?.state === 'ok') return withSessionId(pageUrl, session.sessionId);
  if (session?.state === 'no_account') io.log?.('[prepn] session handoff: no Prepn account for this lead');
  else if (session?.state === 'failed') io.log?.(`[prepn] session handoff failed: ${session.code}`);
  return fallback();
}

/**
 * Success page → Prepn. The signed scholarship token picks the lead, and the lead's captured
 * payment is granted once. The account proof from signup/login picks the email: the test is
 * granted to it and Prepn signs it in. With no proof, the lead's (Dubai form) email is used.
 * A proof that does not verify (forged or expired) is refused, never silently swapped for the
 * lead email. Returns { status, body } for the route.
 */
export async function scholarshipHandoff(body = {}, io = productionIo) {
  const token = typeof body.token === 'string' ? body.token.trim() : '';
  const orderId = typeof body.orderId === 'string' ? body.orderId.trim().slice(0, 64) : '';
  const proof = typeof body.accountProof === 'string' ? body.accountProof.trim() : '';
  if (!token) throw httpError(401, 'invalid_token');

  const accountEmail = proof ? (io.verifyProof?.(proof) || '') : '';
  if (proof && !accountEmail) return { status: 401, body: { error: 'login_required' } };

  const lead = await io.resolveLead(token);
  const payment = pickCapturedPayment(await io.capturedForLead(lead.id), orderId);
  if (!payment) return { status: 409, body: { error: 'payment_pending' } };

  const result = await io.open(payment.gateway_order_id, accountEmail);
  switch (result.state) {
    case 'granted': {
      // Sign in the Prepn user that holds the test: the email it was granted to. A payment granted
      // before prepn_email existed has none recorded, and was granted to the lead email.
      const grantedEmail = result.email || lead?.email;
      return { status: 200, body: { redirectUrl: await prepnLoginUrl(result.redirectUrl, grantedEmail, io) } };
    }
    case 'disabled':
      return { status: 200, body: { redirectUrl: null, skipped: true } };
    case 'not_found':
    case 'not_captured':
      return { status: 409, body: { error: 'payment_pending' } };
    case 'in_progress':
      return { status: 503, body: { error: 'prepn_busy' } };
    case 'review':
      return { status: 502, body: { error: 'prepn_review' } };
    default:
      return { status: 502, body: { error: 'prepn_failed' } };
  }
}

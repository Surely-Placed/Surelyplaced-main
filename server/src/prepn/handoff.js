import { table } from '../db.js';
import { resolveScholarshipLead } from '../services/razorpayPayments.js';
import { config } from '../config.js';
import { openPrepnTest } from './grant.js';
import { withLoginHint } from './loginHint.js';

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
  open: (gatewayOrderId) => openPrepnTest(gatewayOrderId),
  hintSecret: config.prepn?.handoffSecret || '',
};

/**
 * Success page → Prepn. The signed scholarship token picks the lead, and the lead's captured
 * payment is granted once. Returns { status, body } for the route.
 */
export async function scholarshipHandoff(body = {}, io = productionIo) {
  const token = typeof body.token === 'string' ? body.token.trim() : '';
  const orderId = typeof body.orderId === 'string' ? body.orderId.trim().slice(0, 64) : '';
  if (!token) throw httpError(401, 'invalid_token');

  const lead = await io.resolveLead(token);
  const payment = pickCapturedPayment(await io.capturedForLead(lead.id), orderId);
  if (!payment) return { status: 409, body: { error: 'payment_pending' } };

  const result = await io.open(payment.gateway_order_id);
  switch (result.state) {
    case 'granted':
      // The grant went to the lead's email, so Prepn's sign-in is prefilled with that one.
      return { status: 200, body: { redirectUrl: withLoginHint(result.redirectUrl, lead?.email, io.hintSecret) } };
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

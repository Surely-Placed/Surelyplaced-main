/**
 * Sends the Dubai scholarship payment link to an email we were given after the ad form.
 *
 * Ad submissions stored the wrong address, so this does not look up or edit those rows.
 * It keeps a Dubai application and eligibility lead for the corrected address, then sends
 * the same signed /scholarship link the form sends. Razorpay capture, account creation
 * and the Prepn test grant stay on the existing payment path.
 */
import { table } from '../db.js';
import { sendDubaiScholarshipPaymentEmail } from '../mail.js';

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

/** A name for the greeting. Callers may omit it; the payment email then says "Hi there". */
export function applicantName(email, name) {
  const given = String(name || '').trim().replace(/\s+/g, ' ');
  if (given) return given.slice(0, 255);
  return 'there';
}

export async function sendCorrectedPaymentLink(body = {}, deps = productionDeps) {
  const email = normalizeEmail(body.email);
  if (!EMAIL_PATTERN.test(email) || email.length > 255) throw httpError(400, 'invalid_input');

  if (await deps.hasCapturedPayment(email)) throw httpError(409, 'already_paid');

  const givenName = String(body.name || '').trim();
  let call = await deps.findDubaiCall(email);
  let lead = await deps.findLead(email);
  const name = givenName ? applicantName(email, givenName) : applicantName(email, lead?.name || call?.name);
  if (!call) call = await deps.insertCall({ email, name });
  if (!lead) lead = await deps.insertLead({ email, name: call.name || name });

  try {
    await deps.sendEmail({ id: call.id, email, name: call.name || name });
  } catch (error) {
    console.error(`Corrected scholarship payment email failed for ${call.id}:`, error?.message || error);
    throw httpError(503, 'unavailable');
  }

  return { ok: true, applicationId: call.id, leadId: lead.id };
}

const productionDeps = {
  findDubaiCall(email) {
    return table('booked_calls')
      .whereRaw('lower(email) = ?', [email])
      .whereRaw("metadata->>'source' = ?", ['/dubai'])
      .orderBy('created_at', 'desc')
      .first();
  },
  insertCall({ email, name }) {
    return table('booked_calls')
      .insert({
        name,
        mobile: '',
        email,
        preferred_datetime: null,
        timezone: 'Asia/Kolkata',
        query: 'Payment link for corrected application email',
        metadata: { request_type: 'payment_link', source: '/dubai' },
      })
      .returning('*')
      .then((rows) => rows[0]);
  },
  findLead(email) {
    return table('dubai_eligibility_leads').whereRaw('lower(email) = ?', [email]).orderBy('created_at', 'desc').first();
  },
  insertLead({ email, name }) {
    return table('dubai_eligibility_leads')
      .insert({ step_completed: 1, name, email, source: '/dubai' })
      .returning('*')
      .then((rows) => rows[0]);
  },
  async hasCapturedPayment(email) {
    const leads = await table('dubai_eligibility_leads').whereRaw('lower(email) = ?', [email]).select('id');
    if (!leads.length) return false;
    const payment = await table('razorpay_payments')
      .whereIn('lead_id', leads.map((lead) => lead.id))
      .where({ status: 'captured' })
      .first();
    return Boolean(payment);
  },
  sendEmail: sendDubaiScholarshipPaymentEmail,
};

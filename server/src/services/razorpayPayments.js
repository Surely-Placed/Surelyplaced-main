import crypto from 'crypto';
import { config } from '../config.js';
import db, { table, trxTable } from '../db.js';
import { verifyScholarshipToken } from '../scholarship/token.js';
import { amountMatches, nextStatusFor, scholarshipPrice, shouldApply, verifyCheckoutSignature, verifyWebhookSignature } from '../razorpay/core.js';
import { recordScholarshipPayment } from '../razorpay/sheet.js';
import { startPrepnGrant } from '../prepn/grant.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function httpError(statusCode, message, extra) {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (extra) error.payload = extra;
  return error;
}

function leadPhone(lead) {
  const mobile = String(lead?.mobile || '').trim();
  if (mobile.startsWith('+')) return mobile;
  const cc = String(lead?.country_code || '').trim();
  const phone = String(lead?.phone || '').trim();
  if (cc && phone) return `${cc.startsWith('+') ? cc : `+${cc}`}${phone.replace(/\D/g, '')}`;
  return mobile || phone;
}

export function leadView(lead) {
  return {
    name: String(lead?.name || '').trim(),
    email: String(lead?.email || '').trim(),
    phone: leadPhone(lead),
    city: String(lead?.city || '').trim(),
    role: String(lead?.role || '').trim(),
    experience: String(lead?.experience || '').trim(),
  };
}

/** Digits only, dropping a leading +91 / 0091 and a leading trunk 0. */
function canonicalPhone(raw) {
  const text = String(raw || '').trim();
  let digits = text.replace(/\D/g, '');
  const marked91 = /^\+91/.test(text) || /^0091/.test(text);
  if (marked91 || (digits.startsWith('91') && (digits.length === 12 || (digits.length === 13 && digits[2] === '0')))) {
    if (digits.startsWith('91')) digits = digits.slice(2);
  }
  return digits.replace(/^0+/, '');
}

function leadMatchesPhone(lead, phone) {
  const want = canonicalPhone(phone);
  if (!want) return false;
  const values = [lead?.mobile, lead?.phone, leadPhone(lead)];
  const cc = String(lead?.country_code || '').replace(/\D/g, '');
  const local = String(lead?.phone || lead?.mobile || '').replace(/\D/g, '').replace(/^0+/, '');
  if (cc && local) values.push(`${cc}${local}`);
  return values.some((value) => canonicalPhone(value) === want);
}

function razorpayKeys() {
  const keyId = config.razorpay.keyId;
  const keySecret = config.razorpay.keySecret;
  if (!keyId || !keySecret) throw httpError(503, 'unavailable');
  return { keyId, keySecret };
}

async function leadByEmail(email) {
  return table('dubai_eligibility_leads').whereRaw('lower(email) = ?', [email]).orderBy('created_at', 'desc');
}

/**
 * The emailed scholarship link is a signed booked_calls id. Prefer a lead with that id,
 * then the latest dubai_eligibility_leads row with the application's email.
 * With no token, match the email and phone the payer enters. Never inserts a lead.
 */
export async function resolveScholarshipLead({ token, email, phone }) {
  if (token) {
    let applicationId;
    try {
      ({ applicationId } = verifyScholarshipToken(token));
    } catch (error) {
      if (error.statusCode === 500) throw error;
      throw httpError(401, 'invalid_token');
    }
    if (!UUID_PATTERN.test(applicationId)) throw httpError(401, 'invalid_token');

    const byId = await table('dubai_eligibility_leads').where({ id: applicationId }).first();
    if (byId) return byId;

    const call = await table('booked_calls').where({ id: applicationId }).first();
    const callEmail = String(call?.email || '').trim().toLowerCase();
    if (!callEmail) throw httpError(404, 'lead_not_found');
    const byEmail = (await leadByEmail(callEmail))[0];
    if (!byEmail) throw httpError(404, 'lead_not_found');
    return byEmail;
  }

  const normalized = String(email || '').trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalized) || normalized.length > 255) throw httpError(400, 'invalid_input');
  if (!canonicalPhone(phone)) throw httpError(400, 'invalid_input');
  const rows = await leadByEmail(normalized);
  const matched = rows.find((row) => leadMatchesPhone(row, phone));
  if (!matched) throw httpError(404, 'lead_not_found');
  return matched;
}

async function capturedPayment(leadId) {
  return table('razorpay_payments').where({ lead_id: leadId, status: 'captured' }).orderBy('updated_at', 'desc').first();
}

function quoteBody(price, { paid, gatewayOrderId, lead }) {
  return {
    base_inr: price.base_inr,
    gst_rate: price.gst_rate,
    gst_inr: price.gst_inr,
    total_inr: price.total_inr,
    amount: price.amount,
    currency: price.currency,
    paid,
    gateway_order_id: gatewayOrderId,
    lead: lead ? leadView(lead) : null,
  };
}

export async function getScholarshipQuote(token) {
  const price = scholarshipPrice();
  if (!token) return quoteBody(price, { paid: false, gatewayOrderId: null, lead: null });
  let lead = null;
  try {
    lead = await resolveScholarshipLead({ token });
  } catch (error) {
    if (error.statusCode === 500) throw error;
    return quoteBody(price, { paid: false, gatewayOrderId: null, lead: null });
  }
  const captured = await capturedPayment(lead.id);
  return quoteBody(price, {
    paid: Boolean(captured),
    gatewayOrderId: captured?.gateway_order_id || null,
    lead,
  });
}

async function createGatewayOrder({ amount, currency, receipt, leadId, keyId, keySecret }) {
  let res;
  try {
    res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount,
        currency,
        receipt,
        notes: { lead_id: String(leadId) },
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (err) {
    console.error('[razorpay] create order failed:', err?.message || err);
    throw httpError(503, 'unavailable');
  }
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  if (!res.ok || !data?.id) {
    console.error(`[razorpay] create order failed: HTTP ${res.status} ${text.slice(0, 200)}`);
    throw httpError(503, 'unavailable');
  }
  return data;
}

export async function createScholarshipOrder(body = {}) {
  const token = typeof body.token === 'string' ? body.token.trim() : '';
  const email = body.email;
  const phone = body.phone;
  let lead;
  if (token) {
    try {
      lead = await resolveScholarshipLead({ token });
    } catch (error) {
      if (error.statusCode === 500) throw error;
      if (!email) throw error;
      lead = await resolveScholarshipLead({ email, phone });
    }
  } else {
    lead = await resolveScholarshipLead({ email, phone });
  }
  const captured = await capturedPayment(lead.id);
  if (captured) {
    throw httpError(409, 'already_paid', {
      error: 'already_paid',
      gateway_order_id: captured.gateway_order_id,
      prefill: leadView(lead),
    });
  }

  const price = scholarshipPrice();
  const { keyId, keySecret } = razorpayKeys();
  const id = crypto.randomUUID();
  const order = await createGatewayOrder({
    amount: price.amount,
    currency: price.currency,
    receipt: id,
    leadId: lead.id,
    keyId,
    keySecret,
  });
  if (Number(order.amount) !== price.amount || String(order.currency).toUpperCase() !== 'INR') {
    console.error('[razorpay] order amount did not match the server price');
    throw httpError(503, 'unavailable');
  }

  await table('razorpay_payments').insert({
    id,
    lead_id: lead.id,
    gateway_order_id: order.id,
    amount: price.amount,
    currency: 'INR',
    status: 'created',
    last_event: 'order.created',
    last_event_payload: { id: order.id, amount: order.amount, currency: order.currency, receipt: id },
  });

  return {
    gateway_order_id: order.id,
    amount: price.amount,
    currency: 'INR',
    key_id: keyId,
    prefill: leadView(lead),
  };
}

/**
 * Moves a payment to captured or failed. The first transition to captured returns
 * firstCapture so the sheet row is written once, whether verify or the webhook wins.
 */
export async function applyPaymentEvent({ gatewayOrderId, gatewayPaymentId, nextStatus, event, payload, amount, currency, paidAt }) {
  const outcome = await db.transaction(async (trx) => {
    const row = await trxTable(trx, 'razorpay_payments').where({ gateway_order_id: gatewayOrderId }).forUpdate().first();
    if (!row) return { found: false, firstCapture: false };
    if (!shouldApply(row.status, nextStatus)) return { found: true, firstCapture: false };
    if (nextStatus === 'captured' && !amountMatches(row, amount, currency)) {
      console.error(`[razorpay] ignoring ${event} for ${gatewayOrderId}: amount mismatch`);
      return { found: true, firstCapture: false };
    }
    const patch = {
      status: nextStatus,
      last_event: String(event || '').slice(0, 120),
      last_event_payload: payload ?? null,
      updated_at: db.fn.now(),
    };
    if (gatewayPaymentId) patch.gateway_payment_id = String(gatewayPaymentId).slice(0, 64);
    try {
      await trxTable(trx, 'razorpay_payments').where({ id: row.id }).update(patch);
    } catch (error) {
      if (error?.code === '23505') return { found: true, firstCapture: false };
      throw error;
    }
    if (nextStatus !== 'captured') return { found: true, firstCapture: false };
    const lead = await trxTable(trx, 'dubai_eligibility_leads').where({ id: row.lead_id }).first();
    return {
      found: true,
      firstCapture: true,
      leadName: lead?.name || '',
      amountInr: Number(row.amount) / 100,
      orderId: row.gateway_order_id || gatewayOrderId || '',
      transactionId: gatewayPaymentId || row.gateway_payment_id || '',
      paidAt: paidAt ?? null,
    };
  });

  if (outcome.firstCapture) {
    recordScholarshipPayment({
      name: outcome.leadName,
      amountInr: outcome.amountInr,
      orderId: outcome.orderId,
      transactionId: outcome.transactionId,
      paidAt: outcome.paidAt,
    });
  }
  // Every captured delivery asks for the grant. It runs at most once per payment (see prepn/grant.js),
  // so a redelivery heals an earlier failed attempt and never grants a second test.
  if (outcome.found && nextStatus === 'captured') startPrepnGrant(gatewayOrderId);
  return outcome;
}

export async function verifyScholarshipPayment(body = {}) {
  const orderId = typeof body.razorpay_order_id === 'string' ? body.razorpay_order_id : '';
  const paymentId = typeof body.razorpay_payment_id === 'string' ? body.razorpay_payment_id : '';
  const signature = typeof body.razorpay_signature === 'string' ? body.razorpay_signature : '';
  const { keySecret } = razorpayKeys();
  if (!verifyCheckoutSignature({ orderId, paymentId, signature, secret: keySecret })) {
    throw httpError(400, 'invalid_signature');
  }
  const outcome = await applyPaymentEvent({
    gatewayOrderId: orderId,
    gatewayPaymentId: paymentId,
    nextStatus: 'captured',
    event: 'checkout.verified',
    payload: { source: 'verify', order_id: orderId, payment_id: paymentId },
    amount: null,
    currency: null,
  });
  if (!outcome.found) throw httpError(404, 'not_found');
  return { success: true };
}

export async function handleRazorpayWebhook(rawBody, signature) {
  const secret = config.razorpay.webhookSecret;
  if (!secret) {
    console.error('[razorpay] RAZORPAY_WEBHOOK_SECRET is not set');
    throw httpError(503, 'unavailable');
  }
  if (!verifyWebhookSignature(rawBody, signature, secret)) return { ok: false, error: 'invalid_signature' };

  let event;
  try {
    event = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody));
  } catch {
    return { ok: false, error: 'invalid_body' };
  }

  const nextStatus = nextStatusFor(event?.event);
  if (!nextStatus) return { ok: true, ignored: true };
  const entity = event?.payload?.payment?.entity;
  if (!entity?.order_id) return { ok: true, ignored: true };

  await applyPaymentEvent({
    gatewayOrderId: entity.order_id,
    gatewayPaymentId: entity.id || null,
    nextStatus,
    event: event.event,
    payload: event,
    amount: entity.amount == null ? null : Number(entity.amount),
    currency: entity.currency || null,
    paidAt: entity.created_at,
  });
  return { ok: true };
}

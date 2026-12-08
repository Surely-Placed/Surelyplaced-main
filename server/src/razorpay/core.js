import crypto from 'crypto';

/** GST rate already used on the scholarship page. There is no separate GST env var. */
export const SCHOLARSHIP_GST_RATE = 0.18;

/**
 * Server-side scholarship price. SCHOLARSHIP_BASE_PRICE_INR is the only price setting.
 * Amount is paise and includes 18% GST. 1 INR is ₹1.18 (118 paise); 6000 INR is ₹7,080.
 */
export function scholarshipPrice(env = process.env) {
  const raw = env.SCHOLARSHIP_BASE_PRICE_INR;
  const base = raw === undefined || String(raw).trim() === '' ? 1 : Number(raw);
  if (!Number.isFinite(base) || base <= 0 || base > 100000) {
    const error = new Error('invalid_price');
    error.statusCode = 500;
    throw error;
  }
  const basePaise = Math.round(base * 100);
  const gstPaise = Math.round(base * SCHOLARSHIP_GST_RATE * 100);
  const amount = basePaise + gstPaise;
  return {
    base_inr: basePaise / 100,
    gst_rate: SCHOLARSHIP_GST_RATE,
    gst_inr: gstPaise / 100,
    total_inr: amount / 100,
    amount,
    currency: 'INR',
  };
}

export function formatPaymentDate(date = new Date()) {
  const formatted = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
  return `${formatted} IST`;
}

/**
 * Second-level IST time with an explicit offset. India has no daylight saving,
 * so +05:30 is the clock time. The sheet stores this as text.
 */
export function formatPaymentTimestamp(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const part = (type) => parts.find((item) => item.type === type)?.value || '00';
  return `${part('year')}-${part('month')}-${part('day')} ${part('hour')}:${part('minute')}:${part('second')} +05:30`;
}

/** Razorpay created_at is unix seconds. Anything else uses the capture time. */
export function paymentInstant(paidAt, now = new Date()) {
  const raw = Number(paidAt);
  if (!Number.isFinite(raw) || raw <= 0) return now;
  const ms = raw < 1e12 ? raw * 1000 : raw;
  const date = new Date(ms);
  const year = date.getUTCFullYear();
  if (Number.isNaN(date.getTime()) || year < 2020 || year > 2100) return now;
  return date;
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left || '').toLowerCase());
  const b = Buffer.from(String(right || '').toLowerCase());
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/** Checkout signature: HMAC SHA256 of "<order_id>|<payment_id>" with the key secret. */
export function verifyCheckoutSignature({ orderId, paymentId, signature, secret }) {
  if (!orderId || !paymentId || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  return safeEqual(expected, signature);
}

/** Webhook signature: HMAC SHA256 of the raw body with the webhook secret. */
export function verifyWebhookSignature(rawBody, signature, secret) {
  if (!rawBody || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqual(expected, signature);
}

export function nextStatusFor(eventName) {
  if (eventName === 'payment.captured') return 'captured';
  if (eventName === 'payment.failed') return 'failed';
  return null;
}

/** A captured payment is never processed again. */
export function shouldApply(currentStatus, nextStatus) {
  if (currentStatus === 'captured') return false;
  return nextStatus === 'captured' || nextStatus === 'failed';
}

export function amountMatches(row, amount, currency) {
  if (amount == null) return true;
  return Number(row.amount) === Number(amount) && row.currency === currency;
}

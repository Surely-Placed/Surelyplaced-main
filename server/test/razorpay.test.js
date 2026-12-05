import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';

const {
  scholarshipPrice,
  formatPaymentDate,
  formatPaymentTimestamp,
  paymentInstant,
  verifyCheckoutSignature,
  verifyWebhookSignature,
  nextStatusFor,
  shouldApply,
  amountMatches,
} = await import('../src/razorpay/core.js');

test('test price is 1 INR plus 18% GST, 118 paise', () => {
  const price = scholarshipPrice({ SCHOLARSHIP_BASE_PRICE_INR: '1' });
  assert.equal(price.base_inr, 1);
  assert.equal(price.gst_inr, 0.18);
  assert.equal(price.total_inr, 1.18);
  assert.equal(price.amount, 118);
  assert.equal(price.currency, 'INR');
});

test('restoring 6000 charges 708000 paise', () => {
  const price = scholarshipPrice({ SCHOLARSHIP_BASE_PRICE_INR: '6000' });
  assert.equal(price.base_inr, 6000);
  assert.equal(price.gst_inr, 1080);
  assert.equal(price.total_inr, 7080);
  assert.equal(price.amount, 708000);
});

test('an unset base price is 6000 INR plus 18% GST', () => {
  for (const env of [{}, { SCHOLARSHIP_BASE_PRICE_INR: '' }, { SCHOLARSHIP_BASE_PRICE_INR: '   ' }]) {
    const price = scholarshipPrice(env);
    assert.equal(price.base_inr, 6000);
    assert.equal(price.gst_inr, 1080);
    assert.equal(price.total_inr, 7080);
    assert.equal(price.amount, 708000);
  }
});

test('checkout signature is HMAC SHA256 of order_id|payment_id', () => {
  const secret = 'key-secret';
  const orderId = 'order_123';
  const paymentId = 'pay_456';
  const signature = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  assert.equal(verifyCheckoutSignature({ orderId, paymentId, signature, secret }), true);
  assert.equal(verifyCheckoutSignature({ orderId, paymentId, signature: signature.slice(0, -1) + 'a', secret }), false);
  assert.equal(verifyCheckoutSignature({ orderId, paymentId, signature, secret: 'other' }), false);
});

test('webhook signature covers the raw body', () => {
  const secret = 'whsec';
  const raw = Buffer.from('{"event":"payment.captured"}');
  const signature = crypto.createHmac('sha256', secret).update(raw).digest('hex');
  assert.equal(verifyWebhookSignature(raw, signature, secret), true);
  assert.equal(verifyWebhookSignature(Buffer.from('{"event":"payment.failed"}'), signature, secret), false);
});

test('only captured and failed events change a payment, and captured is terminal', () => {
  assert.equal(nextStatusFor('payment.captured'), 'captured');
  assert.equal(nextStatusFor('payment.failed'), 'failed');
  assert.equal(nextStatusFor('payment.authorized'), null);
  assert.equal(shouldApply('created', 'captured'), true);
  assert.equal(shouldApply('created', 'failed'), true);
  assert.equal(shouldApply('failed', 'captured'), true);
  assert.equal(shouldApply('captured', 'captured'), false);
  assert.equal(shouldApply('captured', 'failed'), false);
});

test('a captured webhook with a different amount is not a match', () => {
  assert.equal(amountMatches({ amount: 118, currency: 'INR' }, 118, 'INR'), true);
  assert.equal(amountMatches({ amount: 118, currency: 'INR' }, 708000, 'INR'), false);
  assert.equal(amountMatches({ amount: 118, currency: 'INR' }, null, null), true);
});

test('payment dates are formatted in IST', () => {
  const text = formatPaymentDate(new Date('2026-12-05T16:01:00.000Z'));
  assert.match(text, /05/);
  assert.match(text, /2026/);
  assert.match(text, /21:31/);
  assert.match(text, /IST$/);
});

test('payment timestamps keep seconds and the IST offset', () => {
  assert.equal(formatPaymentTimestamp(new Date('2026-12-05T16:01:07.000Z')), '2026-12-05 21:31:07 +05:30');
  assert.equal(formatPaymentTimestamp(new Date('2026-12-05T18:30:00.000Z')), '2026-12-06 00:00:00 +05:30');
});

test('a Razorpay created_at is used as the payment instant', () => {
  const createdAt = 1764954067;
  assert.equal(paymentInstant(createdAt).toISOString(), new Date(createdAt * 1000).toISOString());
  const now = new Date('2026-12-06T00:00:00.000Z');
  assert.equal(paymentInstant(null, now), now);
  assert.equal(paymentInstant('nope', now), now);
});

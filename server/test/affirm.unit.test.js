import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.AFFIRM_LOG_LEVEL = 'silent';

const { dollarsToCents, readAmountCents, formatUsd, refundableCents } = await import('../src/affirm/money.js');
const { generateToken, hashToken, isWellFormedToken, isValidRequestKey, operationKey } = await import('../src/affirm/tokens.js');
const { validateGuestCustomer, validateProduct, validateAdminInvoice, normalizeUsPhone, AffirmValidationError } = await import('../src/affirm/validation.js');
const { redact, maskEmail } = await import('../src/affirm/redact.js');
const states = await import('../src/affirm/states.js');
const { loadAffirmConfig, publicAffirmStatus } = await import('../src/affirm/config.js');
const { createAffirmClient, AffirmApiError } = await import('../src/affirm/client.js');
const { classifyMailError, buildAcknowledgementEmail } = await import('../src/affirm/email.js');
const { buildCheckoutObject } = await import('../src/affirm/invoices.js');
const { adminHardeningProblems } = await import('../src/affirm/adminAuth.js');
const { fulfillmentActions, buildFulfillmentPayload } = await import('../src/affirm/fulfillment.js');
const { createFakeAffirm } = await import('./helpers/fakeAffirm.js');

describe('affirm money', () => {
  test('parses dollar strings to integer cents without floats', () => {
    assert.equal(dollarsToCents('1,250.50'), 125_050);
    assert.equal(dollarsToCents('$99'), 9_900);
    assert.equal(dollarsToCents('0.1'), 10);
    assert.equal(dollarsToCents('19.99'), 1_999);
    for (const bad of ['', '1.234', '-5', 'abc', '1e3', '12,34', 19.99, null]) assert.equal(dollarsToCents(bad), null, String(bad));
  });
  test('amount_cents must be a positive safe integer', () => {
    assert.equal(readAmountCents({ amount_cents: 500 }), 500);
    assert.equal(readAmountCents({ amount_cents: '500' }), 500);
    for (const bad of [0, -1, 1.5, '5.00', Number.MAX_SAFE_INTEGER + 1]) assert.equal(readAmountCents({ amount_cents: bad }), null);
  });
  test('formatting and refundable balance', () => {
    assert.equal(formatUsd(123_456_78), '$123,456.78');
    assert.equal(refundableCents({ amount_captured_cents: 1000, amount_refunded_cents: 300 }, 200), 500);
    assert.equal(refundableCents({ amount_captured_cents: 1000, amount_refunded_cents: 900 }, 200), 0);
  });
});

describe('affirm tokens', () => {
  test('tokens are long, URL-safe and stored only as hashes', () => {
    const t = generateToken();
    assert.ok(isWellFormedToken(t));
    assert.equal(hashToken(t).length, 64);
    assert.notEqual(generateToken(), t);
    assert.equal(isWellFormedToken('short'), false);
    assert.equal(isWellFormedToken("'; drop table x; --".padEnd(40, 'a')), false);
  });
  test('operation keys are deterministic per operation', () => {
    assert.equal(operationKey.capture('abc'), operationKey.capture('abc'));
    assert.notEqual(operationKey.refund('t', 'k1'), operationKey.refund('t', 'k2'));
    assert.equal(isValidRequestKey('a'.repeat(16)), true);
    assert.equal(isValidRequestKey('bad key with spaces'), false);
  });
});

describe('affirm validation', () => {
  const ok = { first_name: 'Ada', last_name: 'Lovelace', email: 'ADA@Example.com', terms_accepted: true };
  test('guest customer is normalized; no account fields needed', () => {
    const c = validateGuestCustomer(ok, { requireBilling: false });
    assert.equal(c.email, 'ada@example.com');
    assert.equal(c.billing, null);
  });
  test('client-supplied amounts, card data and passwords are rejected', () => {
    for (const extra of [{ amount: '1' }, { total: 1 }, { currency: 'EUR' }, { ssn: '123' }, { card_number: '4111' }, { password: 'x' }, { otp: '1' }]) {
      assert.throws(() => validateGuestCustomer({ ...ok, ...extra }), AffirmValidationError, JSON.stringify(extra));
    }
  });
  test('names like "company" or "shipping_pin" are not mistaken for sensitive fields', () => {
    assert.doesNotThrow(() => validateGuestCustomer({ ...ok, company: 'Acme' }, { requireBilling: false }));
  });
  test('terms acceptance and US-only billing', () => {
    assert.throws(() => validateGuestCustomer({ ...ok, terms_accepted: 'true' }), (e) => Boolean(e.details.terms_accepted));
    assert.throws(() => validateGuestCustomer({ ...ok, billing: { line1: '1 Main', city: 'Austin', state: 'TX', zipcode: '78701', country: 'CA' } }), (e) => Boolean(e.details['billing.country']));
    const c = validateGuestCustomer({ ...ok, billing: { line1: '1 Main', city: 'Austin', state: 'tx', zipcode: '78701' } });
    assert.equal(c.billing.state, 'TX');
  });
  test('US phone normalization', () => {
    assert.equal(normalizeUsPhone('(415) 555-2671'), '+14155552671');
    assert.equal(normalizeUsPhone('+1 415 555 2671'), '+14155552671');
    assert.equal(normalizeUsPhone('+44 20 7946 0958'), '');
  });
  test('products and invoices enforce amount limits and https links', () => {
    const limits = { minAmountCents: 5000, maxAmountCents: 3_000_000 };
    assert.throws(() => validateProduct({ slug: 'x', name: 'X', payment_purpose: 'ASSESSMENT', amount_cents: 100 }, { limits }), (e) => Boolean(e.details.amount));
    assert.throws(() => validateProduct({ slug: 'Bad Slug', name: 'X', payment_purpose: 'ASSESSMENT', amount_cents: 6000 }), (e) => Boolean(e.details.slug));
    assert.throws(() => validateProduct({ slug: 'x', name: 'X', payment_purpose: 'ASSESSMENT', amount_cents: 6000, fulfillment_config: { link_url: 'http://insecure.test' } }), (e) => Boolean(e.details['fulfillment_config.link_url']));
    const p = validateProduct({ slug: 'mock-interview', name: 'Mock', payment_purpose: 'MOCK_INTERVIEW', amount: '150.00' }, { limits });
    assert.equal(p.amount_cents, 15_000);
    assert.equal(p.is_active, false, 'products start inactive');
    assert.equal(p.public_checkout_enabled, false);
    const inv = validateAdminInvoice({ candidate_name: 'Grace Hopper', candidate_email: 'g@example.com', service_name: 'Coaching', amount: '600' }, { limits });
    assert.equal(inv.amount_cents, 60_000);
    assert.throws(() => validateAdminInvoice({ candidate_name: 'Grace', candidate_email: 'g@example.com', service_name: 'C', amount: '600' }), (e) => Boolean(e.details.candidate_name));
  });
});

describe('affirm redaction', () => {
  test('secrets are removed and PII masked', () => {
    const out = redact({ Authorization: 'Basic abc', private_key: 'k', checkout_token: 't', session_ref: 'r', email: 'ada@example.com', amount_cents: 10, last_error: 'kept' }, { pii: true });
    assert.equal(out.Authorization, '[redacted]');
    assert.equal(out.private_key, '[redacted]');
    assert.equal(out.checkout_token, '[redacted]');
    assert.equal(out.session_ref, '[redacted]');
    assert.notEqual(out.email, 'ada@example.com');
    assert.equal(out.amount_cents, 10);
    assert.equal(out.last_error, 'kept');
    assert.equal(maskEmail('ada@example.com').includes('ada@'), false);
  });
});

describe('affirm state machines', () => {
  test('transitions are explicit', () => {
    assert.equal(states.canTransition('invoice', 'OPEN', 'PAID'), false, 'an invoice is never PAID straight from OPEN');
    assert.equal(states.canTransition('invoice', 'PAYMENT_PENDING', 'PAID'), true);
    assert.equal(states.canTransition('transaction', 'AUTHORIZED', 'REFUNDED'), false);
    assert.equal(states.canTransition('transaction', 'CAPTURED', 'VOIDED'), false);
    assert.throws(() => states.assertTransition('invoice', 'REFUNDED', 'PAID'), states.InvalidTransitionError);
  });
  test('provider status mapping distinguishes void from expiry and flags disputes', () => {
    assert.equal(states.mapProviderStatus({ status: 'voided', events: [{ type: 'void' }] }), 'VOIDED');
    assert.equal(states.mapProviderStatus({ status: 'voided', events: [{ type: 'auth_expired' }] }), 'EXPIRED');
    assert.equal(states.mapProviderStatus({ status: 'disputed' }), 'RECONCILIATION_REQUIRED');
    assert.equal(states.mapProviderStatus({ status: 'something_new' }), 'RECONCILIATION_REQUIRED');
  });
  test('customer status comes from server state only', () => {
    assert.equal(states.customerPaymentStatus({ status: 'PAYMENT_PENDING' }, { status: 'AUTHORIZED' }), 'AWAITING_CAPTURE');
    assert.equal(states.customerPaymentStatus({ status: 'OPEN' }, null, { status: 'CANCELLED' }), 'CHECKOUT_CANCELLED');
    assert.equal(states.customerPaymentStatus({ status: 'PAID' }), 'PAID');
  });
});

describe('affirm configuration', () => {
  const base = { AFFIRM_ENABLED: 'true', AFFIRM_SANDBOX_PUBLIC_API_KEY: 'pub', AFFIRM_SANDBOX_PRIVATE_API_KEY: 'priv' };
  test('disabled by default and never ready without keys', () => {
    assert.equal(loadAffirmConfig({}).ready, false);
    assert.equal(loadAffirmConfig({ AFFIRM_ENABLED: 'true' }).ready, false);
    assert.equal(loadAffirmConfig(base).ready, true);
  });
  test('production needs explicit enablement, HTTPS URLs and its own keys', () => {
    const prod = loadAffirmConfig({ AFFIRM_ENABLED: 'true', AFFIRM_ENV: 'production', AFFIRM_PRODUCTION_PUBLIC_API_KEY: 'p', AFFIRM_PRODUCTION_PRIVATE_API_KEY: 'q' });
    assert.equal(prod.ready, false);
    assert.ok(prod.problems.some((p) => p.includes('AFFIRM_PRODUCTION_ENABLED')));
    const prod2 = loadAffirmConfig({ AFFIRM_ENABLED: 'true', AFFIRM_ENV: 'production', AFFIRM_PRODUCTION_ENABLED: 'true', AFFIRM_PRODUCTION_PUBLIC_API_KEY: 'p', AFFIRM_PRODUCTION_PRIVATE_API_KEY: 'q', AFFIRM_SITE_URL: 'https://www.surelyplaced.com', AFFIRM_API_PUBLIC_URL: 'https://api.example.com' });
    assert.equal(prod2.ready, true);
    assert.equal(prod2.apiBaseUrl, 'https://api.affirm.com');
    assert.equal(prod2.invoiceCheckoutEnabled, false, 'production flows default off');
    const same = loadAffirmConfig({ ...base, AFFIRM_PRODUCTION_PUBLIC_API_KEY: 'pub', AFFIRM_PRODUCTION_PRIVATE_API_KEY: 'priv' });
    assert.equal(same.ready, false);
  });
  test('the API base URL override is refused outside local sandbox', () => {
    assert.ok(loadAffirmConfig({ ...base, NODE_ENV: 'production', AFFIRM_API_BASE_URL_OVERRIDE: 'http://x' }).problems.length > 0);
    assert.equal(loadAffirmConfig({ ...base, AFFIRM_API_BASE_URL_OVERRIDE: 'http://127.0.0.1:9' }).apiBaseUrl, 'http://127.0.0.1:9');
  });
  test('public status never exposes keys', () => {
    const s = JSON.stringify(publicAffirmStatus(loadAffirmConfig(base)));
    assert.ok(!s.includes('priv') && !s.includes('pub"'));
  });
});

describe('affirm API client (against the local fake)', () => {
  const fake = createFakeAffirm();
  let client;
  before(async () => {
    await fake.start();
    client = createAffirmClient({ config: { publicKey: 'test_public_key', privateKey: 'test_private_key', apiBaseUrl: fake.url, requestTimeoutMs: 1000 }, sleep: async () => {} });
  });
  after(() => fake.stop());

  test('authorize, read, capture, refund, void with Basic auth and idempotency keys', async () => {
    const token = fake.addCheckout({ total: 12_300, order_id: 'ORD-1' });
    const checkout = await client.readCheckout(token);
    assert.equal(checkout.total, 12_300);
    const tx = await client.authorizeTransaction({ checkoutToken: token, orderId: 'ORD-1', idempotencyKey: 'k-auth' });
    assert.equal(tx.status, 'authorized');
    const again = await client.authorizeTransaction({ checkoutToken: token, orderId: 'ORD-1', idempotencyKey: 'k-auth' });
    assert.equal(again.id, tx.id, 'same key replays the stored result');
    const cap = await client.captureTransaction(tx.id, { idempotencyKey: 'k-cap' });
    assert.equal(cap.type, 'capture');
    const ref = await client.refundTransaction(tx.id, { amount: 300, idempotencyKey: 'k-ref' });
    assert.equal(ref.amount, 300);
    const read = await client.getTransaction(tx.id);
    assert.equal(read.status, 'partially_refunded');
    const list = await client.listTransactions({ query: 'ORD-1' });
    assert.equal(list.transactions.length, 1);
    assert.ok(fake.requests.every((r) => r.operation !== 'unknown'));
  });

  test('financial POSTs are never retried by the client; reads are', async () => {
    fake.reset();
    const token = fake.addCheckout({ total: 9_000, order_id: 'ORD-2' });
    fake.fault('authorize', { mode: 'drop' });
    await assert.rejects(client.authorizeTransaction({ checkoutToken: token, orderId: 'ORD-2', idempotencyKey: 'k2' }), (e) => e instanceof AffirmApiError && e.ambiguous);
    assert.equal(fake.count('authorize'), 1);
    fake.fault('read_checkout', { mode: 'status', status: 503, times: 1 });
    const c = await client.readCheckout(token);
    assert.equal(c.total, 9_000);
    assert.equal(fake.count('read_checkout'), 2);
  });

  test('error classification follows the documented Affirm errors', async () => {
    fake.fault('capture', { mode: 'status', status: 409, body: { status_code: 409, message: 'transaction with this idempotency key is processing' } });
    await assert.rejects(client.captureTransaction('TXABCDEF', { idempotencyKey: 'x' }), (e) => e.inProgress && !e.ambiguous);
    fake.fault('capture', { mode: 'status', status: 403, body: { status_code: 403, message: 'idempotency key provided has already been used' } });
    await assert.rejects(client.captureTransaction('TXABCDEF', { idempotencyKey: 'x' }), (e) => e.keyAlreadyUsed);
    fake.fault('capture', { mode: 'status', status: 400, body: { status_code: 400, code: 'bad', message: 'bad', field: 'amount' } });
    await assert.rejects(client.captureTransaction('TXABCDEF', { idempotencyKey: 'x' }), (e) => e.status === 400 && e.field === 'amount' && !e.ambiguous);
  });

  test('wrong keys, malformed ids and bad refund amounts are refused', async () => {
    const bad = createAffirmClient({ config: { publicKey: 'nope', privateKey: 'nope', apiBaseUrl: fake.url, requestTimeoutMs: 1000 } });
    await assert.rejects(bad.getTransaction('TXABCDEF'), (e) => e.status === 401);
    await assert.rejects(client.getTransaction('../../admin'), TypeError);
    await assert.rejects(client.refundTransaction('TXABCDEF', { amount: 0 }), TypeError);
    const unconfigured = createAffirmClient({ config: { publicKey: '', privateKey: '', apiBaseUrl: fake.url, requestTimeoutMs: 1000 } });
    await assert.rejects(unconfigured.getTransaction('TXABCDEF'), (e) => e.kind === 'not_configured');
  });

  test('a slow Affirm response becomes an ambiguous timeout', async () => {
    const hanging = createAffirmClient({
      config: { publicKey: 'a', privateKey: 'b', apiBaseUrl: 'http://127.0.0.1:9', requestTimeoutMs: 1000 },
      fetchImpl: (_u, { signal }) => new Promise((_r, reject) => signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))),
    });
    await assert.rejects(hanging.voidTransaction('TXABCDEF', { idempotencyKey: 'v' }), (e) => e.kind === 'timeout' && e.ambiguous);
  });
});

describe('affirm checkout object, email and fulfillment helpers', () => {
  const cfg = loadAffirmConfig({ AFFIRM_ENABLED: 'true', AFFIRM_SANDBOX_PUBLIC_API_KEY: 'pub_key', AFFIRM_SANDBOX_PRIVATE_API_KEY: 'priv_key', AFFIRM_SITE_URL: 'https://www.surelyplaced.com', AFFIRM_API_PUBLIC_URL: 'https://api.example.com' });
  const invoice = { invoice_number: 'SPAF-001001', candidate_name: 'Ada King Lovelace', candidate_email: 'ada@example.com', candidate_phone: '+14155552671', service_name: 'Mock interview', payment_purpose: 'MOCK_INTERVIEW', amount_cents: 15_000, billing_details: null, fulfillment_type: 'MOCK_INTERVIEW_LINK', fulfillment_config: { additional_actions: ['CUSTOM'] } };

  test('checkout object uses invoice amounts, has no shipping and never includes the private key', () => {
    const obj = buildCheckoutObject(invoice, { merchant_order_id: 'SPAF-001001-AB12' }, 'REF', cfg);
    assert.equal(obj.total, 15_000);
    assert.equal(obj.items[0].unit_price, 15_000);
    assert.equal(obj.shipping, undefined);
    assert.equal(obj.order_id, 'SPAF-001001-AB12');
    assert.deepEqual(obj.billing.name, { first: 'Ada', last: 'King Lovelace' });
    assert.equal(obj.merchant.user_confirmation_url_action, 'POST');
    assert.ok(obj.merchant.user_confirmation_url.startsWith('https://api.example.com/api/affirm/checkout/confirm/redirect'));
    assert.ok(!JSON.stringify(obj).includes('priv_key'));
  });

  test('fulfillment actions always include the acknowledgement and never fabricate links', () => {
    assert.deepEqual(fulfillmentActions(invoice), ['ACKNOWLEDGEMENT_EMAIL', 'MOCK_INTERVIEW_LINK', 'CUSTOM']);
    assert.deepEqual(fulfillmentActions({ fulfillment_type: 'NONE' }), ['ACKNOWLEDGEMENT_EMAIL']);
    const payload = buildFulfillmentPayload({ ...invoice, id: 'i' }, { id: 't', affirm_transaction_id: 'TX1', amount_cents: 15_000, currency: 'USD' });
    assert.equal(payload.amount_cents, 15_000);
    assert.equal(payload.assessment_link, undefined);
  });

  test('acknowledgement email escapes customer input', () => {
    const msg = buildAcknowledgementEmail({ ...invoice, candidate_name: '<script>x</script> Doe', captured_at: new Date().toISOString() });
    assert.ok(!msg.html.includes('<script>'));
    assert.match(msg.subject, /SPAF-001001/);
  });

  test('SMTP failures before DATA retry; during/after DATA are ambiguous', () => {
    assert.equal(classifyMailError({ code: 'ECONNECTION', command: 'CONN' }).retryable, true);
    assert.equal(classifyMailError({ responseCode: 421, command: 'MAIL FROM' }).retryable, true);
    assert.equal(classifyMailError({ responseCode: 550, command: 'RCPT TO' }).retryable, false);
    const amb = classifyMailError({ code: 'ETIMEDOUT', command: 'DATA' });
    assert.equal(amb.ambiguous, true);
    assert.equal(amb.retryable, false);
  });
});

describe('affirm admin boundary', () => {
  test('default or weak admin credentials lock Affirm administration', () => {
    assert.ok(adminHardeningProblems({ tokenSecret: 'sp-webinar-ops-token-v1', password: 'x'.repeat(20) }, {}).length > 0);
    assert.ok(adminHardeningProblems({ tokenSecret: 'x'.repeat(40), password: 'webinarSSG@123' }, {}).length > 0);
    assert.equal(adminHardeningProblems({ tokenSecret: 'x'.repeat(40), password: 'a-strong-password' }, {}).length, 0);
    assert.equal(
      adminHardeningProblems({ tokenSecret: 'sp-webinar-ops-token-v1', password: 'webinarSSG@123' }, { NODE_ENV: 'production', AFFIRM_ALLOW_DEFAULT_ADMIN_CREDENTIALS_FOR_LOCAL_SANDBOX: 'true' }).length > 0,
      true,
      'the local override never applies in production'
    );
  });
});

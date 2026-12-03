// Affirm lifecycle against a real Postgres test database and a local fake Affirm API.
// Run: AFFIRM_DB_TEST=1 DATABASE_URL=postgres://localhost/surelyplaced_affirm_test npm run test:affirm-db
// Refuses to run unless DATABASE_URL points at a local database whose name ends in "_test".
import test, { describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';

const url = process.env.DATABASE_URL || '';
const safeTarget = /^postgres(ql)?:\/\/[^@/]*@?(localhost|127\.0\.0\.1)(:\d+)?\/[a-z0-9_]+_test$/i.test(url);
const enabled = process.env.AFFIRM_DB_TEST === '1' && safeTarget && (process.env.NODE_ENV || 'development') !== 'production';

process.env.AFFIRM_LOG_LEVEL = 'silent';
process.env.AFFIRM_INLINE_FULFILLMENT = 'false';
process.env.WEBINAR_ADMIN_TOKEN_SECRET = 'test-secret-'.padEnd(48, 'x');
process.env.WEBINAR_ADMIN_PASSWORD = 'a-long-test-password';

describe('Affirm integration (isolated test database)', { skip: !enabled && 'set AFFIRM_DB_TEST=1 and a local *_test DATABASE_URL' }, async () => {
  const { createFakeAffirm } = await import('./helpers/fakeAffirm.js');
  const { default: db } = await import('../src/db.js');
  const { DB_SCHEMA } = await import('../src/db-schema.js');
  const { loadAffirmConfig, setAffirmConfig } = await import('../src/affirm/config.js');
  const catalog = await import('../src/affirm/catalog.js');
  const invoices = await import('../src/affirm/invoices.js');
  const payments = await import('../src/affirm/payments.js');
  const reconcile = await import('../src/affirm/reconcile.js');
  const fulfillment = await import('../src/affirm/fulfillment.js');
  const { setAffirmMailTransport } = await import('../src/affirm/email.js');
  const { AFFIRM_TABLES } = await import('../migrations/20261203000001_create_affirm_tables.js');
  const { generateToken } = await import('../src/affirm/tokens.js');

  const T = (name) => db(name).withSchema(DB_SCHEMA);
  const ADMIN = { type: 'ADMIN', id: 'ops@surelyplaced.test' };
  const fake = createFakeAffirm();
  const sent = [];
  let mailBehavior = null;

  function configure(overrides = {}) {
    setAffirmConfig(
      loadAffirmConfig({
        NODE_ENV: 'test',
        AFFIRM_ENABLED: 'true',
        AFFIRM_ENV: 'sandbox',
        AFFIRM_SANDBOX_PUBLIC_API_KEY: 'test_public_key',
        AFFIRM_SANDBOX_PRIVATE_API_KEY: 'test_private_key',
        AFFIRM_API_BASE_URL_OVERRIDE: fake.url,
        AFFIRM_PUBLIC_CHECKOUT_ENABLED: 'true',
        AFFIRM_INVOICE_CHECKOUT_ENABLED: 'true',
        AFFIRM_FULFILLMENT_ENABLED: 'true',
        AFFIRM_ACKNOWLEDGEMENT_EMAIL_ENABLED: 'true',
        AFFIRM_SANDBOX_EMAIL_RECIPIENT: 'qa-inbox@example.test',
        AFFIRM_REQUEST_TIMEOUT_MS: '2000',
        AFFIRM_SITE_URL: 'http://localhost:3000',
        AFFIRM_API_PUBLIC_URL: 'http://localhost:8080',
        ...overrides,
      })
    );
  }

  async function wipeAffirmTables() {
    const [{ current_database: name }] = (await db.raw('select current_database()')).rows;
    assert.match(name, /_test$/, 'refusing to clean a non-test database');
    for (const t of AFFIRM_TABLES) await db.raw(`DELETE FROM "${DB_SCHEMA}".${t}`);
  }

  let slugCounter = 0;
  async function product(overrides = {}) {
    slugCounter += 1;
    return catalog.createProduct(
      {
        slug: `test-service-${Date.now()}-${slugCounter}`,
        name: 'Career assessment',
        description: 'Test service',
        payment_purpose: 'ASSESSMENT',
        amount_cents: 50_000,
        fulfillment_type: 'ASSESSMENT_LINK',
        is_active: true,
        public_checkout_enabled: true,
        ...overrides,
      },
      ADMIN
    );
  }

  const guest = (extra = {}) => ({ first_name: 'Ada', last_name: 'Lovelace', email: 'ada@example.test', phone: '(415) 555-2671', terms_accepted: true, ...extra });
  const key = () => generateToken(18);

  async function publicCheckout(p) {
    return invoices.startPublicCheckout(p.slug, guest(), key());
  }

  async function pay(checkoutResponse, checkoutOverrides = {}) {
    const token = fake.addCheckout(checkoutResponse.checkout, checkoutOverrides);
    const result = await payments.confirmCheckout({ ref: checkoutResponse.session_ref, checkoutToken: token });
    return { token, result };
  }

  async function invoiceOf(checkoutResponse) {
    return T('affirm_invoices').where({ invoice_number: checkoutResponse.invoice.invoice_number }).first();
  }

  async function txOf(invoice) {
    return T('affirm_transactions').where({ invoice_id: invoice.id }).orderBy('created_at', 'desc').first();
  }

  async function makeOperationsDue() {
    await T('affirm_transaction_operations').whereIn('operation_status', ['UNKNOWN', 'PENDING']).update({ next_retry_at: new Date(Date.now() - 1000) });
  }

  before(async () => {
    await fake.start();
    configure();
    setAffirmMailTransport(() => ({
      sendMail: async (message) => {
        if (mailBehavior) {
          const b = mailBehavior;
          mailBehavior = null;
          throw b;
        }
        sent.push(message);
        return { messageId: `<m${sent.length}@test>` };
      },
    }));
    await wipeAffirmTables();
  });

  after(async () => {
    setAffirmMailTransport(null);
    await fake.stop();
    await db.destroy();
  });

  beforeEach(() => {
    configure();
    fake.reset();
    sent.length = 0;
    mailBehavior = null;
  });

  /* ---------------- A: public checkout ---------------- */

  test('A1 public checkout snapshots the backend price and builds a checkout without shipping', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    assert.equal(res.checkout.total, 50_000);
    assert.equal(res.checkout.items[0].unit_price, 50_000);
    assert.equal(res.checkout.currency, 'USD');
    assert.equal(res.checkout.shipping, undefined);
    assert.equal(res.checkout.billing.phone_number, '4155552671');
    assert.match(res.checkout.merchant.user_confirmation_url, /\/api\/affirm\/checkout\/confirm\/redirect\?ref=/);
    assert.equal(res.public_api_key, 'test_public_key');
    const inv = await invoiceOf(res);
    assert.equal(inv.source, 'PUBLIC_CHECKOUT');
    assert.equal(inv.amount_cents, 50_000);
    assert.equal(inv.status, 'OPEN');
    const session = await T('affirm_checkout_sessions').where({ invoice_id: inv.id }).first();
    assert.equal(session.checkout_correlation_token_hash.length, 64);
    assert.notEqual(session.checkout_correlation_token_hash, res.session_ref);
  });

  test('A2 a price in the request body is rejected', async () => {
    const p = await product();
    await assert.rejects(invoices.startPublicCheckout(p.slug, guest({ amount_cents: 1 }), key()), (e) => e.code === 'validation_failed' && Boolean(e.details.amount_cents));
    await assert.rejects(invoices.startPublicCheckout(p.slug, guest({ price: '1.00' }), key()), (e) => Boolean(e.details.price));
  });

  test('A3 the same idempotency key never creates a second invoice; a different payload is refused', async () => {
    const p = await product();
    const k = key();
    const [a, b] = await Promise.all([invoices.startPublicCheckout(p.slug, guest(), k), invoices.startPublicCheckout(p.slug, guest(), k)]);
    assert.equal(a.invoice.invoice_number, b.invoice.invoice_number);
    assert.notEqual(a.session_ref, b.session_ref);
    const count = await T('affirm_invoices').where({ request_idempotency_key: `public:${k}` }).count({ c: '*' });
    assert.equal(Number(count[0].c), 1);
    await assert.rejects(invoices.startPublicCheckout(p.slug, guest({ email: 'other@example.test' }), k), (e) => e.code === 'idempotency_key_reused');
  });

  test('A4 inactive, unpublished or unknown products are not purchasable; public flag gates the flow', async () => {
    const inactive = await product({ is_active: false });
    await assert.rejects(invoices.startPublicCheckout(inactive.slug, guest(), key()), (e) => e.code === 'product_unavailable');
    const unpublished = await product({ public_checkout_enabled: false });
    await assert.rejects(invoices.startPublicCheckout(unpublished.slug, guest(), key()), (e) => e.code === 'product_unavailable');
    await assert.rejects(invoices.startPublicCheckout('no-such-thing', guest(), key()), (e) => e.code === 'product_unavailable');
    const live = await product();
    configure({ AFFIRM_PUBLIC_CHECKOUT_ENABLED: 'false' });
    await assert.rejects(invoices.startPublicCheckout(live.slug, guest(), key()), (e) => e.code === 'affirm_unavailable');
  });

  test('A5 product price changes do not alter existing invoices', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    await catalog.updateProduct(p.id, { amount_cents: 75_000 }, ADMIN);
    const inv = await invoiceOf(res);
    assert.equal(inv.amount_cents, 50_000);
    const audit = await T('affirm_audit_events').where({ event_type: 'PRODUCT_UPDATED' }).orderBy('created_at', 'desc').first();
    assert.equal(audit.sanitized_metadata.amount_before, 50_000);
    assert.equal(audit.sanitized_metadata.amount_after, 75_000);
  });

  /* ---------------- B: admin invoices and links ---------------- */

  async function adminInvoice(extra = {}, requestKey) {
    return invoices.createAdminInvoice(
      { candidate_name: 'Grace Hopper', candidate_email: 'grace@example.test', service_name: 'Career coaching package', amount: '1,250.00', ...extra },
      ADMIN,
      requestKey
    );
  }
  const tokenFrom = (link) => link.payment_url.split('/').pop();

  test('B1 admin invoice issues a hashed, expiring link and checkout uses the invoice amount', async () => {
    const { invoice, link } = await adminInvoice();
    assert.equal(invoice.amount_cents, 125_000);
    assert.equal(invoice.source, 'ADMIN_GENERATED');
    const token = tokenFrom(link);
    const stored = await T('affirm_payment_links').where({ invoice_id: invoice.id }).first();
    assert.notEqual(stored.token_hash, token);
    const view = await invoices.getInvoiceByToken(token);
    assert.equal(view.amount_cents, 125_000);
    assert.equal(view.payable, true);
    assert.equal(view.customer_first_name, 'Grace');
    assert.equal(view.candidate_email, undefined);
    const res = await invoices.startInvoiceCheckout(token);
    assert.equal(res.checkout.total, 125_000);
  });

  test('B2 revoked, regenerated and expired links behave correctly', async () => {
    const { invoice, link } = await adminInvoice();
    const first = tokenFrom(link);
    const regenerated = await invoices.regeneratePaymentLink(invoice.id, ADMIN);
    await assert.rejects(invoices.getInvoiceByToken(first), (e) => e.code === 'link_revoked');
    const second = tokenFrom(regenerated);
    await invoices.getInvoiceByToken(second);
    await T('affirm_payment_links').where({ id: regenerated.link_id }).update({ expires_at: new Date(Date.now() - 1000) });
    await assert.rejects(invoices.getInvoiceByToken(second), (e) => e.code === 'link_expired');
    await assert.rejects(invoices.getInvoiceByToken('x'.repeat(43)), (e) => e.code === 'invalid_link' && e.status === 404);
    await assert.rejects(invoices.getInvoiceByToken('bad token'), (e) => e.code === 'invalid_link');
  });

  test('B3 admin invoice idempotency: replay returns the same invoice, different payload is refused', async () => {
    const k = key();
    const a = await adminInvoice({}, k);
    const b = await adminInvoice({}, k);
    assert.equal(a.invoice.id, b.invoice.id);
    await assert.rejects(adminInvoice({ amount: '700.00' }, k), (e) => e.code === 'idempotency_key_reused');
  });

  test('B4 cancelled invoices cannot be paid', async () => {
    const { invoice, link } = await adminInvoice();
    await payments.cancelInvoice(invoice.id, ADMIN, { reason: 'test' });
    await assert.rejects(invoices.startInvoiceCheckout(tokenFrom(link)), (e) => e.code === 'link_revoked');
    const row = await T('affirm_invoices').where({ id: invoice.id }).first();
    assert.equal(row.status, 'CANCELLED');
  });

  /* ---------------- C: authorization and capture ---------------- */

  test('C1 manual capture: confirm authorizes only; admin capture marks PAID atomically with fulfillment events', async () => {
    const p = await product({ fulfillment_type: 'ASSESSMENT_LINK' });
    const res = await publicCheckout(p);
    const { result } = await pay(res);
    assert.equal(result.payment_status, 'AWAITING_CAPTURE');
    let inv = await invoiceOf(res);
    assert.equal(inv.status, 'PAYMENT_PENDING');
    const tx = await txOf(inv);
    assert.equal(tx.status, 'AUTHORIZED');
    assert.equal(fake.count('read_checkout'), 1);
    assert.deepEqual(fake.keys('authorize'), [`sp-affirm:authorize:${tx.checkout_session_id}`]);
    assert.equal((await T('affirm_fulfillment_events').where({ transaction_id: tx.id })).length, 0);

    const captured = await payments.captureTransaction(tx.id, ADMIN);
    assert.equal(captured.status, 'CAPTURED');
    inv = await invoiceOf(res);
    assert.equal(inv.status, 'PAID');
    assert.ok(inv.paid_at);
    const events = await T('affirm_fulfillment_events').where({ transaction_id: tx.id }).orderBy('fulfillment_type');
    assert.deepEqual(events.map((e) => e.fulfillment_type), ['ACKNOWLEDGEMENT_EMAIL', 'ASSESSMENT_LINK']);
    assert.ok(events.every((e) => e.event_type === 'AFFIRM_PAYMENT_CAPTURED' && e.status === 'PENDING'));
    assert.equal(events[0].payload.amount_cents, 50_000);

    const summary = await fulfillment.processDueFulfillment({ limit: 10 });
    assert.equal(summary.processed, 2);
    const after = await T('affirm_fulfillment_events').where({ transaction_id: tx.id }).orderBy('fulfillment_type');
    assert.equal(after[0].status, 'COMPLETED');
    assert.equal(after[1].status, 'AWAITING_CONFIGURATION');
    assert.equal(after[1].result.reason, 'assessment_provider_not_configured');
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, 'qa-inbox@example.test', 'sandbox email goes only to the test inbox');
    assert.match(sent[0].subject, /^\[Affirm sandbox\]/);
    assert.equal(sent[0].from.address, 'contact@surelyplaced.com');
    assert.ok(!sent[0].html.includes(res.session_ref));

    const listed = await fulfillment.listFulfillmentEvents({ status: 'AWAITING_CONFIGURATION', pageSize: 100 });
    const row = listed.items.find((e) => e.id === after[1].id);
    assert.ok(row, 'status filter applies to the joined listing');
    assert.equal(row.invoice_number, inv.invoice_number);
    assert.equal(row.candidate_email, inv.candidate_email);
    assert.ok(listed.items.every((e) => e.status === 'AWAITING_CONFIGURATION'));
    assert.equal(listed.total >= 1, true);
  });

  test('C2 automatic capture marks PAID during confirmation', async () => {
    configure({ AFFIRM_CAPTURE_MODE: 'automatic' });
    const p = await product({ fulfillment_type: 'ACKNOWLEDGEMENT_EMAIL' });
    const res = await publicCheckout(p);
    const { result } = await pay(res);
    assert.equal(result.payment_status, 'PAID');
    const inv = await invoiceOf(res);
    assert.equal(inv.status, 'PAID');
    assert.equal(fake.count('capture'), 1);
  });

  test('C3 automatic capture is ignored in production unless approved', () => {
    const cfg = loadAffirmConfig({ AFFIRM_ENABLED: 'true', AFFIRM_ENV: 'production', AFFIRM_PRODUCTION_ENABLED: 'true', AFFIRM_CAPTURE_MODE: 'automatic' });
    assert.equal(cfg.captureMode, 'manual');
  });

  test('C4 five concurrent confirmations with one token authorize exactly once', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    const token = fake.addCheckout(res.checkout);
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => payments.confirmCheckout({ ref: res.session_ref, checkoutToken: token })));
    assert.ok(results.some((r) => r.status === 'fulfilled'), JSON.stringify(results.map((r) => r.reason?.code || r.reason?.message || r.value?.payment_status)));
    assert.ok(results.every((r) => r.status === 'fulfilled'), `duplicates get the current status, not an error: ${JSON.stringify(results.map((r) => r.reason?.code || r.reason?.message || r.value?.payment_status))}`);
    assert.equal(fake.count('authorize'), 1);
    const inv = await invoiceOf(res);
    assert.equal((await T('affirm_transactions').where({ invoice_id: inv.id })).length, 1);
    const replay = await payments.confirmCheckout({ ref: res.session_ref, checkoutToken: token });
    assert.equal(replay.payment_status, 'AWAITING_CAPTURE');
    assert.equal(fake.count('authorize'), 1);
  });

  test('C5 a checkout token cannot be reused on another session, and a session cannot take a second token', async () => {
    const p = await product();
    const a = await publicCheckout(p);
    const b = await publicCheckout(p);
    const { token } = await pay(a);
    await assert.rejects(payments.confirmCheckout({ ref: b.session_ref, checkoutToken: token }), (e) => e.code === 'checkout_token_reused');
    const other = fake.addCheckout(a.checkout);
    await assert.rejects(payments.confirmCheckout({ ref: a.session_ref, checkoutToken: other }), (e) => e.code === 'session_already_confirmed');
  });

  test('C6 Read Checkout mismatch fails before authorization and reopens the invoice', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    await assert.rejects(pay(res, { total: 100 }), (e) => e.code === 'checkout_mismatch');
    assert.equal(fake.count('authorize'), 0);
    const inv = await invoiceOf(res);
    assert.equal(inv.status, 'OPEN');
    const audit = await T('affirm_audit_events').where({ invoice_id: inv.id, event_type: 'CHECKOUT_FAILED' }).first();
    assert.equal(audit.sanitized_metadata.failure_code, 'checkout_mismatch');
  });

  test('C7 an authorization for the wrong amount is voided and never captured', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    await assert.rejects(pay(res, { authorizeAmount: 49_999 }), (e) => e.code === 'authorization_mismatch');
    const inv = await invoiceOf(res);
    const tx = await txOf(inv);
    assert.equal(tx.status, 'VOIDED');
    assert.equal(inv.status, 'OPEN');
    assert.equal(fake.count('void'), 1);
    assert.equal(fake.count('capture'), 0);
  });

  test('C8 a declined authorization fails cleanly and the customer can try again', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    await assert.rejects(pay(res, { declined: true }), (e) => e.code === 'authorization_failed');
    const inv = await invoiceOf(res);
    assert.equal(inv.status, 'OPEN');
    assert.equal((await txOf(inv)).status, 'FAILED');
    const k = key();
    const again = await invoices.startPublicCheckout(p.slug, guest({ email: 'retry@example.test' }), k);
    const { result } = await pay(again);
    assert.equal(result.payment_status, 'AWAITING_CAPTURE');
  });

  test('C9 an expired session is refused and nothing is authorized', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    const inv = await invoiceOf(res);
    await T('affirm_checkout_sessions').where({ invoice_id: inv.id }).update({ expires_at: new Date(Date.now() - 1000) });
    await assert.rejects(pay(res), (e) => e.code === 'session_expired');
    assert.equal(fake.count('authorize'), 0);
  });

  test('C10 a paid invoice cannot be paid again', async () => {
    configure({ AFFIRM_CAPTURE_MODE: 'automatic' });
    const { invoice, link } = await adminInvoice();
    const res = await invoices.startInvoiceCheckout(tokenFrom(link));
    await pay(res);
    assert.equal((await T('affirm_invoices').where({ id: invoice.id }).first()).status, 'PAID');
    await assert.rejects(invoices.startInvoiceCheckout(tokenFrom(link)), (e) => e.code === 'invoice_not_payable');
  });

  test('C11 two open sessions for one invoice: only the first confirmation can authorize', async () => {
    const { link } = await adminInvoice();
    const s1 = await invoices.startInvoiceCheckout(tokenFrom(link));
    const s2 = await invoices.startInvoiceCheckout(tokenFrom(link));
    const t1 = fake.addCheckout(s1.checkout);
    const t2 = fake.addCheckout(s2.checkout);
    const results = await Promise.allSettled([
      payments.confirmCheckout({ ref: s1.session_ref, checkoutToken: t1 }),
      payments.confirmCheckout({ ref: s2.session_ref, checkoutToken: t2 }),
    ]);
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal(fake.count('authorize'), 1);
  });

  /* ---------------- D: ambiguous outcomes and recovery ---------------- */

  test('D1 authorization applied but response lost: no blind retry, reconciliation adopts it', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    fake.fault('authorize', { mode: 'apply_then_drop' });
    const { result } = await pay(res);
    assert.equal(result.payment_status, 'PROCESSING');
    assert.equal(result.http, 202);
    const inv = await invoiceOf(res);
    let tx = await txOf(inv);
    assert.equal(tx.status, 'AUTHORIZATION_PENDING');
    const op = await T('affirm_transaction_operations').where({ transaction_id: tx.id, operation_type: 'AUTHORIZE' }).first();
    assert.equal(op.operation_status, 'UNKNOWN');
    assert.equal(fake.count('authorize'), 1);

    await makeOperationsDue();
    await reconcile.recoverOperations();
    tx = await txOf(inv);
    assert.equal(tx.status, 'AUTHORIZED');
    assert.equal(fake.count('authorize'), 1, 'recovery found the transaction by order id instead of re-authorizing');
    assert.ok(fake.count('list_transactions') >= 1);
  });

  test('D2 authorization dropped before Affirm applied it: the customer retry reuses the same key', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    fake.fault('authorize', { mode: 'drop' });
    const { token, result } = await pay(res);
    assert.equal(result.payment_status, 'PROCESSING');
    const inv = await invoiceOf(res);
    await T('affirm_transaction_operations').where({ operation_type: 'AUTHORIZE' }).update({ last_attempt_at: new Date(Date.now() - 3 * 60_000) });
    const retry = await payments.confirmCheckout({ ref: res.session_ref, checkoutToken: token });
    assert.equal(retry.payment_status, 'AWAITING_CAPTURE');
    const keys = fake.keys('authorize');
    assert.equal(keys.length, 2);
    assert.equal(keys[0], keys[1], 'same Idempotency-Key on retry');
    assert.equal((await txOf(inv)).status, 'AUTHORIZED');
  });

  test('D3 an authorization Affirm never received is closed after the grace period', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    fake.fault('authorize', { mode: 'drop' });
    await pay(res);
    await T('affirm_transaction_operations').where({ operation_type: 'AUTHORIZE', operation_status: 'UNKNOWN' }).update({ created_at: new Date(Date.now() - 3600_000) });
    await makeOperationsDue();
    await reconcile.recoverOperations();
    const inv = await invoiceOf(res);
    assert.equal((await txOf(inv)).status, 'FAILED');
    assert.equal(inv.status, 'OPEN');
  });

  test('D4 capture applied but response lost: reconciliation records PAID without a second capture', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    await pay(res);
    const inv = await invoiceOf(res);
    const tx = await txOf(inv);
    fake.fault('capture', { mode: 'apply_then_drop' });
    const view = await payments.captureTransaction(tx.id, ADMIN);
    assert.equal(view.status, 'CAPTURE_PENDING');
    assert.equal((await invoiceOf(res)).status, 'PAYMENT_PENDING', 'never PAID without a verified capture');
    await makeOperationsDue();
    await reconcile.recoverOperations();
    assert.equal((await txOf(inv)).status, 'CAPTURED');
    assert.equal((await invoiceOf(res)).status, 'PAID');
    assert.equal(fake.count('capture'), 1);
    assert.equal((await T('affirm_fulfillment_events').where({ transaction_id: tx.id })).length, 2);
  });

  test('D5 capture dropped before Affirm applied it: recovery reads first, then retries with the same key', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    await pay(res);
    const tx = await txOf(await invoiceOf(res));
    fake.fault('capture', { mode: 'drop' });
    await payments.captureTransaction(tx.id, ADMIN);
    await makeOperationsDue();
    await reconcile.recoverOperations();
    const keys = fake.keys('capture');
    assert.equal(keys.length, 2);
    assert.equal(keys[0], keys[1]);
    assert.equal((await invoiceOf(res)).status, 'PAID');
  });

  test('D6 concurrent capture requests send one capture', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    await pay(res);
    const tx = await txOf(await invoiceOf(res));
    const results = await Promise.allSettled(Array.from({ length: 4 }, () => payments.captureTransaction(tx.id, ADMIN)));
    assert.equal(fake.count('capture'), 1);
    assert.ok(results.every((r) => r.status === 'fulfilled' || r.reason.code === 'operation_in_progress'));
    assert.equal((await invoiceOf(res)).status, 'PAID');
  });

  test('D7 a definitive capture rejection keeps the transaction authorized and unpaid', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    await pay(res);
    const tx = await txOf(await invoiceOf(res));
    fake.fault('capture', { mode: 'status', status: 400, body: { status_code: 400, code: 'capture-declined', message: 'Capture declined' } });
    await assert.rejects(payments.captureTransaction(tx.id, ADMIN), (e) => e.code === 'capture_failed');
    assert.equal((await txOf(await invoiceOf(res))).status, 'AUTHORIZED');
    assert.equal((await invoiceOf(res)).status, 'PAYMENT_PENDING');
  });

  test('D8 a crash between claim and send (stale IN_FLIGHT) is recovered by reading Affirm first', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    await pay(res);
    const tx = await txOf(await invoiceOf(res));
    await db.transaction(async (trx) => {
      await trx('affirm_transactions').withSchema(DB_SCHEMA).where({ id: tx.id }).update({ status: 'CAPTURE_PENDING' });
      await trx('affirm_transaction_operations').withSchema(DB_SCHEMA).insert({
        transaction_id: tx.id,
        operation_type: 'CAPTURE',
        idempotency_key: `sp-affirm:capture:${tx.id}`,
        operation_status: 'IN_FLIGHT',
        attempt_count: 1,
        last_attempt_at: new Date(Date.now() - 10 * 60_000),
      });
    });
    await reconcile.recoverOperations();
    assert.equal(fake.count('read_transaction') >= 1, true);
    assert.equal(fake.count('capture'), 1);
    assert.equal((await invoiceOf(res)).status, 'PAID');
  });

  /* ---------------- E: void and cancellation ---------------- */

  test('E1 void releases the authorization and reopens the invoice', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    await pay(res);
    const tx = await txOf(await invoiceOf(res));
    const view = await payments.voidTransaction(tx.id, ADMIN, { reason: 'customer request' });
    assert.equal(view.status, 'VOIDED');
    assert.equal((await invoiceOf(res)).status, 'OPEN');
    await assert.rejects(payments.captureTransaction(tx.id, ADMIN), (e) => e.code === 'invalid_state');
  });

  test('E2 cancelling an invoice with an authorization voids it and cancels the invoice', async () => {
    const { invoice, link } = await adminInvoice();
    const res = await invoices.startInvoiceCheckout(tokenFrom(link));
    await pay(res);
    const result = await payments.cancelInvoice(invoice.id, ADMIN, { reason: 'duplicate invoice' });
    assert.equal(result.invoice.status, 'CANCELLED');
    assert.equal(fake.count('void'), 1);
  });

  test('E3 a captured payment cannot be voided or cancelled', async () => {
    configure({ AFFIRM_CAPTURE_MODE: 'automatic' });
    const { invoice, link } = await adminInvoice();
    const res = await invoices.startInvoiceCheckout(tokenFrom(link));
    await pay(res);
    const tx = await txOf(invoice);
    await assert.rejects(payments.voidTransaction(tx.id, ADMIN), (e) => e.code === 'already_captured');
    await assert.rejects(payments.cancelInvoice(invoice.id, ADMIN), (e) => e.code === 'already_paid');
  });

  test('E4 customer cancel only closes the session and never touches a paid invoice', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    const status = await invoices.cancelCheckoutSession(res.session_ref);
    assert.equal(status.payment_status, 'CHECKOUT_CANCELLED');
    assert.equal((await invoiceOf(res)).status, 'OPEN');
  });

  /* ---------------- F: refunds ---------------- */

  async function paidTransaction() {
    configure({ AFFIRM_CAPTURE_MODE: 'automatic' });
    const p = await product();
    const res = await publicCheckout(p);
    await pay(res);
    configure();
    return { res, tx: await txOf(await invoiceOf(res)) };
  }

  test('F1 multiple partial refunds then a full refund; over-refund is refused', async () => {
    const { res, tx } = await paidTransaction();
    const r1 = await payments.refundTransaction(tx.id, { amount_cents: 10_000, reason: 'partial' }, key(), ADMIN);
    assert.equal(r1.refund.status, 'SUCCEEDED');
    assert.equal(r1.transaction.status, 'PARTIALLY_REFUNDED');
    assert.equal((await invoiceOf(res)).status, 'PARTIALLY_REFUNDED');
    await payments.refundTransaction(tx.id, { amount_cents: 15_000, reason: 'partial 2' }, key(), ADMIN);
    await assert.rejects(payments.refundTransaction(tx.id, { amount_cents: 25_001, reason: 'too much' }, key(), ADMIN), (e) => e.code === 'refund_exceeds_balance' && e.refundable_cents === 25_000);
    const last = await payments.refundTransaction(tx.id, { amount_cents: 25_000, reason: 'rest' }, key(), ADMIN);
    assert.equal(last.transaction.status, 'REFUNDED');
    assert.equal(last.transaction.amount_refunded_cents, 50_000);
    assert.equal((await invoiceOf(res)).status, 'REFUNDED');
  });

  test('F2 refund idempotency: replay sends nothing new; same key with a new amount is refused', async () => {
    const { tx } = await paidTransaction();
    const k = key();
    await payments.refundTransaction(tx.id, { amount_cents: 5_000, reason: 'r' }, k, ADMIN);
    await payments.refundTransaction(tx.id, { amount_cents: 5_000, reason: 'r' }, k, ADMIN);
    assert.equal(fake.count('refund'), 1);
    await assert.rejects(payments.refundTransaction(tx.id, { amount_cents: 6_000, reason: 'r' }, k, ADMIN), (e) => e.code === 'idempotency_key_reused');
    await assert.rejects(payments.refundTransaction(tx.id, { amount_cents: 5_000, reason: 'r' }, 'short', ADMIN), (e) => e.code === 'idempotency_key_required');
  });

  test('F3 concurrent refunds can never exceed the captured amount', async () => {
    const { tx } = await paidTransaction();
    const results = await Promise.allSettled(Array.from({ length: 4 }, () => payments.refundTransaction(tx.id, { amount_cents: 20_000, reason: 'race' }, key(), ADMIN)));
    const ok = results.filter((r) => r.status === 'fulfilled').length;
    assert.equal(ok, 2);
    const fresh = await T('affirm_transactions').where({ id: tx.id }).first();
    assert.equal(fresh.amount_refunded_cents, 40_000);
  });

  test('F4 ambiguous refund is matched by reference during reconciliation, not resent', async () => {
    const { tx } = await paidTransaction();
    fake.fault('refund', { mode: 'apply_then_drop' });
    const r = await payments.refundTransaction(tx.id, { amount_cents: 7_500, reason: 'lost response' }, key(), ADMIN);
    assert.equal(r.refund.status, 'UNKNOWN');
    await makeOperationsDue();
    await reconcile.recoverOperations();
    const refund = await T('affirm_refunds').where({ id: r.refund.id }).first();
    assert.equal(refund.status, 'SUCCEEDED');
    assert.equal(fake.count('refund'), 1);
    assert.equal((await T('affirm_transactions').where({ id: tx.id }).first()).amount_refunded_cents, 7_500);
  });

  test('F5 refunds are refused before capture', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    await pay(res);
    const tx = await txOf(await invoiceOf(res));
    await assert.rejects(payments.refundTransaction(tx.id, { amount_cents: 100, reason: 'x' }, key(), ADMIN), (e) => e.code === 'not_refundable');
  });

  /* ---------------- G: reconciliation ---------------- */

  test('G1 a refund made in the Affirm dashboard is detected and recorded', async () => {
    const { res, tx } = await paidTransaction();
    const remote = fake.transactions.get(tx.affirm_transaction_id);
    remote.amount_refunded = 20_000;
    remote.status = 'partially_refunded';
    const result = await payments.syncTransaction(tx.id);
    assert.ok(result.changes.includes('external_refund_recorded'));
    const fresh = await T('affirm_transactions').where({ id: tx.id }).first();
    assert.equal(fresh.amount_refunded_cents, 20_000);
    assert.equal((await invoiceOf(res)).status, 'PARTIALLY_REFUNDED');
  });

  test('G2 a capture made outside the app is recorded as PAID with fulfillment', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    await pay(res);
    const tx = await txOf(await invoiceOf(res));
    const remote = fake.transactions.get(tx.affirm_transaction_id);
    remote.status = 'captured';
    remote.events.push({ id: 'EVX', type: 'capture', amount: remote.amount });
    await reconcile.syncTransactions();
    assert.equal((await invoiceOf(res)).status, 'PAID');
    assert.equal((await T('affirm_fulfillment_events').where({ transaction_id: tx.id })).length, 2);
  });

  test('G3 an expired authorization is detected and the invoice reopens', async () => {
    const p = await product();
    const res = await publicCheckout(p);
    await pay(res);
    const tx = await txOf(await invoiceOf(res));
    const remote = fake.transactions.get(tx.affirm_transaction_id);
    remote.status = 'voided';
    remote.events.push({ id: 'EVE', type: 'auth_expired' });
    await payments.syncTransaction(tx.id);
    assert.equal((await txOf(await invoiceOf(res))).status, 'EXPIRED');
    assert.equal((await invoiceOf(res)).status, 'OPEN');
  });

  test('G4 the full reconciliation run is serialized and records a checkpoint', async () => {
    const [a, b] = await Promise.all([reconcile.runReconciliation(), reconcile.runReconciliation()]);
    assert.ok([a, b].some((r) => r.skipped === 'another_reconciliation_is_running') || (a.environment && b.environment));
    const cp = await T('affirm_reconciliation_checkpoints').where({ name: 'full_reconciliation' }).first();
    assert.ok(cp.last_run_at);
  });

  test('G5 missing fulfillment events for a paid invoice are recreated', async () => {
    const { tx } = await paidTransaction();
    await T('affirm_fulfillment_events').where({ transaction_id: tx.id }).del();
    const r = await reconcile.ensureFulfillmentEvents();
    assert.ok(r.created >= 1);
  });

  /* ---------------- H: fulfillment ---------------- */

  test('H1 fulfillment is created once even if capture finalization runs twice', async () => {
    const { tx } = await paidTransaction();
    await payments.finalizeCapture(tx.id, null, { actor: ADMIN });
    assert.equal((await T('affirm_fulfillment_events').where({ transaction_id: tx.id })).length, 2);
  });

  test('H2 transient SMTP errors retry with backoff; ambiguous errors fail without resending', async () => {
    const { tx } = await paidTransaction();
    await T('affirm_fulfillment_events').where({ transaction_id: tx.id }).update({ status: 'CANCELLED' });
    const [ack] = await T('affirm_fulfillment_events').where({ transaction_id: tx.id, fulfillment_type: 'ACKNOWLEDGEMENT_EMAIL' }).update({ status: 'PENDING' }).returning('*');
    mailBehavior = Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNECTION', command: 'CONN' });
    await fulfillment.processDueFulfillment({ ids: [ack.id] });
    let row = await T('affirm_fulfillment_events').where({ id: ack.id }).first();
    assert.equal(row.status, 'RETRY_PENDING');
    assert.ok(row.next_retry_at > new Date());
    await T('affirm_fulfillment_events').where({ id: ack.id }).update({ next_retry_at: new Date(Date.now() - 1000) });
    mailBehavior = Object.assign(new Error('Timeout'), { code: 'ETIMEDOUT', command: 'DATA' });
    await fulfillment.processDueFulfillment({ ids: [ack.id] });
    row = await T('affirm_fulfillment_events').where({ id: ack.id }).first();
    assert.equal(row.status, 'FAILED');
    await fulfillment.processDueFulfillment({ ids: [ack.id] });
    assert.equal(sent.length, 0, 'FAILED events are not resent automatically');
    await fulfillment.retryFulfillmentEvent(ack.id, ADMIN);
    await fulfillment.processDueFulfillment({ ids: [ack.id] });
    row = await T('affirm_fulfillment_events').where({ id: ack.id }).first();
    assert.equal(row.status, 'COMPLETED');
    assert.equal(sent.length, 1);
  });

  test('H3 a worker that died mid-delivery leaves the event FAILED, not resent', async () => {
    const { tx } = await paidTransaction();
    const [ev] = await T('affirm_fulfillment_events').where({ transaction_id: tx.id, fulfillment_type: 'ACKNOWLEDGEMENT_EMAIL' }).update({ status: 'PROCESSING', locked_until: new Date(Date.now() - 1000) }).returning('*');
    await fulfillment.processDueFulfillment({ limit: 50 });
    const row = await T('affirm_fulfillment_events').where({ id: ev.id }).first();
    assert.equal(row.status, 'FAILED');
    assert.match(row.last_error, /outcome unknown/);
  });

  test('H4 email disabled, missing sandbox inbox, and unconfigured services wait for configuration', async () => {
    const { tx } = await paidTransaction();
    configure({ AFFIRM_ACKNOWLEDGEMENT_EMAIL_ENABLED: 'false' });
    await fulfillment.processDueFulfillment({ limit: 50 });
    const ack = await T('affirm_fulfillment_events').where({ transaction_id: tx.id, fulfillment_type: 'ACKNOWLEDGEMENT_EMAIL' }).first();
    assert.equal(ack.status, 'AWAITING_CONFIGURATION');
    assert.equal(ack.result.reason, 'acknowledgement_email_disabled');
    configure({ AFFIRM_SANDBOX_EMAIL_RECIPIENT: '' });
    await fulfillment.retryFulfillmentEvent(ack.id, ADMIN);
    await fulfillment.processDueFulfillment({ ids: [ack.id] });
    assert.equal((await T('affirm_fulfillment_events').where({ id: ack.id }).first()).result.reason, 'sandbox_test_recipient_missing');
    assert.equal(sent.length, 0);
  });

  test('H5 configured onboarding instructions are emailed; fulfillment disabled leaves events pending', async () => {
    configure({ AFFIRM_CAPTURE_MODE: 'automatic', AFFIRM_FULFILLMENT_ENABLED: 'false' });
    const p = await product({ fulfillment_type: 'MENTORSHIP_ONBOARDING', payment_purpose: 'MENTORSHIP', fulfillment_config: { instructions: 'Book your first session.', link_url: 'https://cal.example.test/mentor' } });
    const res = await publicCheckout(p);
    await pay(res);
    const tx = await txOf(await invoiceOf(res));
    const r = await fulfillment.processDueFulfillment();
    assert.equal(r.skipped, 'fulfillment_disabled');
    configure();
    await fulfillment.processDueFulfillment({ limit: 50 });
    const onboarding = await T('affirm_fulfillment_events').where({ transaction_id: tx.id, fulfillment_type: 'MENTORSHIP_ONBOARDING' }).first();
    assert.equal(onboarding.status, 'COMPLETED');
    assert.ok(sent.some((m) => m.html.includes('https://cal.example.test/mentor')));
  });

  /* ---------------- I: HTTP routes and admin boundary ---------------- */

  test('I1 public and admin routes over HTTP', async () => {
    const express = (await import('express')).default;
    const { default: affirmRouter, redirectConfirmRouter } = await import('../src/routes/affirm.js');
    const { default: adminRouter } = await import('../src/routes/adminAffirm.js');
    const { issueAdminToken } = await import('../src/middleware/adminAuth.js');
    const app = express();
    app.use('/api/affirm/checkout/confirm/redirect', redirectConfirmRouter);
    app.use(express.json());
    app.use('/api/affirm', affirmRouter);
    app.use('/api/admin/affirm', adminRouter);
    const server = http.createServer(app);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const call = (path, { method = 'GET', body, headers = {} } = {}) =>
      fetch(`${base}${path}`, { method, redirect: 'manual', headers: { 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
    try {
      const p = await product();
      let res = await call(`/api/affirm/products/${p.slug}`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('cache-control'), 'no-store');
      assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
      const productBody = await res.json();
      assert.equal(productBody.product.amount_cents, 50_000);
      assert.equal(productBody.product.id, undefined);

      res = await call(`/api/affirm/products/${p.slug}/checkout`, { method: 'POST', body: guest() });
      assert.equal(res.status, 400);
      assert.equal((await res.json()).code, 'idempotency_key_required');
      res = await call(`/api/affirm/products/${p.slug}/checkout`, { method: 'POST', body: guest({ total: 1 }), headers: { 'Idempotency-Key': key() } });
      assert.equal(res.status, 400);
      res = await call(`/api/affirm/products/${p.slug}/checkout`, { method: 'POST', body: guest(), headers: { 'Idempotency-Key': key() } });
      assert.equal(res.status, 201);
      const checkout = await res.json();
      assert.ok(!JSON.stringify(checkout).includes('test_private_key'));

      const token = fake.addCheckout(checkout.checkout);
      res = await call(`/api/affirm/checkout/confirm/redirect?ref=${encodeURIComponent(checkout.session_ref)}`, {
        method: 'POST',
        body: `checkout_token=${token}`,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'https://sandbox.affirm.com' },
      });
      assert.equal(res.status, 303);
      const location = new URL(res.headers.get('location'));
      assert.equal(location.pathname, '/pay/affirm/confirmation');
      assert.equal(location.searchParams.get('error'), null);

      res = await call(`/api/affirm/checkout/status?ref=${encodeURIComponent(checkout.session_ref)}`);
      assert.equal((await res.json()).status.payment_status, 'AWAITING_CAPTURE');
      res = await call('/api/affirm/checkout/status?ref=nope');
      assert.equal(res.status, 404);

      res = await call('/api/admin/affirm/status');
      assert.equal(res.status, 401);
      const auth = { Authorization: `Bearer ${issueAdminToken()}` };
      res = await call('/api/admin/affirm/status', { headers: auth });
      const status = await res.json();
      assert.equal(status.ready, true);
      assert.ok(!JSON.stringify(status).includes('test_private_key'));

      const { config: appConfig } = await import('../src/config.js');
      const savedPassword = appConfig.admin.password;
      appConfig.admin.password = 'webinarSSG@123';
      try {
        res = await call('/api/admin/affirm/status');
        assert.equal(res.status, 401, 'unauthenticated callers get 401 even while locked');
        assert.ok(!(await res.text()).includes('WEBINAR_ADMIN'), 'lock reasons are not disclosed without a valid token');
        res = await call('/api/admin/affirm/status', { headers: auth });
        assert.equal(res.status, 503);
        const locked = await res.json();
        assert.equal(locked.code, 'admin_auth_not_hardened');
        assert.ok(locked.problems.some((problem) => problem.includes('WEBINAR_ADMIN_PASSWORD')));
      } finally {
        appConfig.admin.password = savedPassword;
      }

      res = await call('/api/admin/affirm/invoices', { method: 'POST', headers: auth, body: { candidate_name: 'Ida B', candidate_email: 'ida@example.test', service_name: 'Coaching', amount: '600' } });
      assert.equal(res.status, 201);
      const created = await res.json();
      assert.match(created.link.payment_url, /\/pay\/affirm\/invoice\//);

      const tx = await T('affirm_transactions').orderBy('created_at', 'desc').first();
      res = await call(`/api/admin/affirm/transactions/${tx.id}/refunds`, { method: 'POST', headers: auth, body: { amount_cents: 100, reason: 'x' } });
      assert.equal(res.status, 400);
      res = await call(`/api/admin/affirm/transactions/${tx.id}/capture`, { method: 'POST', headers: auth });
      assert.equal(res.status, 200);
      assert.equal((await res.json()).transaction.status, 'CAPTURED');
      res = await call('/api/admin/affirm/transactions/not-a-uuid/capture', { method: 'POST', headers: auth });
      assert.equal(res.status, 404);

      configure({ AFFIRM_ENABLED: 'false' });
      res = await call(`/api/affirm/products/${p.slug}`);
      assert.equal(res.status, 404);
      res = await call('/api/affirm/config');
      assert.equal((await res.json()).enabled, false);
    } finally {
      server.closeAllConnections?.();
      await new Promise((r) => server.close(r));
    }
  });

  test('I2 audit metadata never contains raw tokens or full customer emails', async () => {
    const rows = await T('affirm_audit_events').select('sanitized_metadata');
    const text = JSON.stringify(rows);
    assert.ok(!/ada@example\.test/.test(text));
    assert.ok(!/test_private_key/.test(text));
    const tokens = [...fake.checkouts.keys()];
    const stored = JSON.stringify(await T('affirm_transaction_operations').select('sanitized_provider_response', 'error_message'));
    const persisted = JSON.stringify([await T('affirm_checkout_sessions').select('*'), await T('affirm_transactions').select('*'), stored]);
    assert.ok(tokens.length > 0);
    for (const token of tokens) assert.ok(!persisted.includes(token), 'raw checkout tokens are never stored');
    assert.ok(!stored.includes('test_private_key'));
  });

  /* ---------------- J: migration ---------------- */

  test('J1 migration objects are prefixed, foreign keys never cascade, and rollback refuses with records', async () => {
    const tables = (await db.raw(`select table_name from information_schema.tables where table_schema = ? and table_name like 'affirm%'`, [DB_SCHEMA])).rows.map((r) => r.table_name);
    assert.deepEqual([...tables].sort(), [...AFFIRM_TABLES].sort());
    const fks = (
      await db.raw(
        `select c.conname, c.confdeltype, cl.relname as tbl, rf.relname as ref
           from pg_constraint c join pg_class cl on cl.oid = c.conrelid join pg_class rf on rf.oid = c.confrelid
           join pg_namespace n on n.oid = cl.relnamespace
          where c.contype = 'f' and n.nspname = ? and cl.relname like 'affirm%'`,
        [DB_SCHEMA]
      )
    ).rows;
    assert.ok(fks.length >= 10);
    assert.ok(fks.every((f) => f.confdeltype === 'r'), 'ON DELETE RESTRICT everywhere');
    assert.ok(fks.every((f) => f.ref.startsWith('affirm_')), 'Affirm tables only reference Affirm tables');
    const migration = await import('../migrations/20261203000001_create_affirm_tables.js');
    await assert.rejects(migration.down(db), /Refusing to roll back/);
  });
});

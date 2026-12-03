import crypto from 'crypto';
import { affirmConfig } from './config.js';
import { T, audit, withTx, isUniqueViolation, AffirmError, addHours, addMinutes, now, CUSTOMER_ACTOR } from './repo.js';
import { generateToken, hashToken, isWellFormedToken, isExpired, isValidRequestKey, fingerprint } from './tokens.js';
import { validateGuestCustomer, validateAdminInvoice, parsePagination } from './validation.js';
import { getPurchasableProduct, getProduct } from './catalog.js';
import { customerPaymentStatus } from './states.js';

const PAYABLE = ['OPEN'];

function assertReady(kind) {
  const cfg = affirmConfig();
  const allowed = cfg.ready && (kind === 'public' ? cfg.publicCheckoutEnabled : cfg.invoiceCheckoutEnabled);
  if (!allowed) throw new AffirmError(404, 'affirm_unavailable', 'Affirm payments are not available right now.');
  return cfg;
}

function apiBaseUrl(cfg) {
  return cfg.apiPublicUrl || `http://localhost:${process.env.PORT || 8080}`;
}

function splitName(full) {
  const parts = String(full || '').trim().split(/\s+/);
  return { first: parts[0] || '', last: parts.slice(1).join(' ') || parts[0] || '' };
}

function orderSuffix() {
  return crypto.randomBytes(5).toString('hex').toUpperCase();
}

/** Lazily moves an OPEN invoice past its expiry to EXPIRED. Returns the current row. */
export async function expireIfDue(invoice, trx) {
  if (invoice && invoice.status === 'OPEN' && invoice.expires_at && isExpired(invoice.expires_at)) {
    const [row] = await T('affirm_invoices', trx)
      .where({ id: invoice.id, status: 'OPEN' })
      .update({ status: 'EXPIRED', updated_at: now() })
      .returning('*');
    if (row) {
      await audit(trx, { invoiceId: invoice.id, eventType: 'INVOICE_EXPIRED' });
      return row;
    }
    return T('affirm_invoices', trx).where({ id: invoice.id }).first();
  }
  return invoice;
}

/**
 * The Affirm checkout object. Amounts come only from the invoice snapshot. Services are not shipped,
 * so no shipping address is sent or invented.
 */
export function buildCheckoutObject(invoice, session, ref, cfg = affirmConfig()) {
  const name = splitName(invoice.candidate_name);
  const billing = { name: { first: name.first, last: name.last }, email: invoice.candidate_email };
  if (invoice.candidate_phone) billing.phone_number = invoice.candidate_phone.replace(/^\+1/, '');
  const address = invoice.billing_details;
  if (address?.line1) {
    billing.address = {
      line1: address.line1,
      ...(address.line2 ? { line2: address.line2 } : {}),
      city: address.city,
      state: address.state,
      zipcode: address.zipcode,
      country: 'USA',
    };
  }
  return {
    merchant: {
      public_api_key: cfg.publicKey,
      user_confirmation_url: `${apiBaseUrl(cfg)}/api/affirm/checkout/confirm/redirect?ref=${encodeURIComponent(ref)}`,
      user_cancel_url: `${cfg.siteUrl}/pay/affirm/cancelled?ref=${encodeURIComponent(ref)}`,
      user_confirmation_url_action: 'POST',
      name: cfg.merchantName,
    },
    billing,
    items: [
      {
        display_name: invoice.service_name,
        sku: `${invoice.payment_purpose}:${invoice.invoice_number}`.slice(0, 64),
        unit_price: invoice.amount_cents,
        qty: 1,
        item_url: cfg.siteUrl,
      },
    ],
    metadata: { mode: 'modal' },
    order_id: session.merchant_order_id,
    currency: 'USD',
    shipping_amount: 0,
    tax_amount: 0,
    total: invoice.amount_cents,
  };
}

export function publicInvoiceView(invoice, { transaction = null, session = null } = {}) {
  const name = splitName(invoice.candidate_name);
  const cfg = affirmConfig();
  return {
    invoice_number: invoice.invoice_number,
    customer_first_name: name.first,
    service_name: invoice.service_name,
    service_description: invoice.service_description,
    amount_cents: invoice.amount_cents,
    currency: invoice.currency,
    payment_status: customerPaymentStatus(invoice, transaction, session),
    payable: invoice.status === 'OPEN' && !isExpired(invoice.expires_at),
    expires_at: invoice.expires_at,
    paid_at: invoice.paid_at,
    sandbox: invoice.environment === 'sandbox',
    support_email: cfg.supportEmail,
  };
}

async function createSession(trx, invoice, cfg) {
  const ref = generateToken();
  const sessionExpiry = addMinutes(now(), cfg.checkoutSessionTtlMinutes);
  const expiresAt = invoice.expires_at && new Date(invoice.expires_at) < sessionExpiry ? new Date(invoice.expires_at) : sessionExpiry;
  const [session] = await T('affirm_checkout_sessions', trx)
    .insert({
      invoice_id: invoice.id,
      merchant_order_id: `${invoice.invoice_number}-${orderSuffix()}`,
      checkout_correlation_token_hash: hashToken(ref),
      status: 'CREATED',
      environment: invoice.environment,
      amount_cents: invoice.amount_cents,
      currency: invoice.currency,
      expires_at: expiresAt,
    })
    .returning('*');
  await audit(trx, { invoiceId: invoice.id, eventType: 'CHECKOUT_SESSION_CREATED', actor: CUSTOMER_ACTOR, metadata: { session_id: session.id, merchant_order_id: session.merchant_order_id } });
  return { session, ref };
}

function checkoutResponse(invoice, session, ref, cfg) {
  return {
    session_ref: ref,
    environment: cfg.environment,
    sdk_url: cfg.sdkUrl,
    public_api_key: cfg.publicKey,
    checkout: buildCheckoutObject(invoice, session, ref, cfg),
    session_expires_at: session.expires_at,
    invoice: publicInvoiceView(invoice, { session }),
  };
}

function assertPayableInvoice(invoice, cfg) {
  if (invoice.environment !== cfg.environment) {
    throw new AffirmError(409, 'environment_mismatch', 'This payment link was created for a different environment.');
  }
  if (invoice.status === 'EXPIRED' || (invoice.status === 'OPEN' && isExpired(invoice.expires_at))) {
    throw new AffirmError(410, 'invoice_expired', 'This invoice has expired. Please contact Surely Placed for a new link.');
  }
  if (invoice.status === 'PAYMENT_PENDING') throw new AffirmError(409, 'payment_in_progress', 'A payment for this invoice is already being processed.');
  if (!PAYABLE.includes(invoice.status)) throw new AffirmError(409, 'invoice_not_payable', 'This invoice can no longer be paid.', { invoice_status: invoice.status });
  if (invoice.amount_cents < cfg.minAmountCents || invoice.amount_cents > cfg.maxAmountCents) {
    throw new AffirmError(409, 'amount_out_of_range', 'This amount is not eligible for Affirm. Please contact support.');
  }
}

/**
 * Flow A: guest checkout for a configured product. The amount always comes from `affirm_products`;
 * any amount in the request is rejected by validation. Repeating a request with the same
 * Idempotency-Key never creates a second invoice.
 */
export async function startPublicCheckout(slug, body, requestKey) {
  const cfg = assertReady('public');
  if (!isValidRequestKey(requestKey)) throw new AffirmError(400, 'idempotency_key_required', 'A valid Idempotency-Key header is required.');
  const product = await getPurchasableProduct(slug);
  if (!product) throw new AffirmError(404, 'product_unavailable', 'This service is not available for Affirm checkout.');
  const customer = validateGuestCustomer(body, { requireBilling: false });
  const requestFingerprint = fingerprint({ product: product.id, amount: product.amount_cents, customer });

  return withTx(async (trx) => {
    const inserted = await T('affirm_invoices', trx)
      .insert({
        product_id: product.id,
        source: 'PUBLIC_CHECKOUT',
        payment_purpose: product.payment_purpose,
        environment: cfg.environment,
        candidate_name: customer.name,
        candidate_email: customer.email,
        candidate_phone: customer.phone,
        billing_details: customer.billing,
        service_name: product.name,
        service_description: product.description,
        amount_cents: product.amount_cents,
        currency: product.currency,
        fulfillment_type: product.fulfillment_type,
        fulfillment_config: product.fulfillment_config,
        terms_accepted_at: now(),
        request_idempotency_key: `public:${requestKey}`,
        request_fingerprint: requestFingerprint,
        expires_at: addHours(now(), cfg.publicCheckoutTtlHours),
      })
      .onConflict('request_idempotency_key')
      .ignore()
      .returning('*');

    let invoice = inserted[0];
    if (invoice) {
      await audit(trx, { invoiceId: invoice.id, eventType: 'INVOICE_CREATED', actor: CUSTOMER_ACTOR, metadata: { source: 'PUBLIC_CHECKOUT', product_id: product.id, amount_cents: invoice.amount_cents } });
    } else {
      invoice = await T('affirm_invoices', trx).where({ request_idempotency_key: `public:${requestKey}` }).forNoKeyUpdate().first();
      if (invoice.request_fingerprint !== requestFingerprint) {
        throw new AffirmError(409, 'idempotency_key_reused', 'This request key was already used with different details.');
      }
    }
    assertPayableInvoice(invoice, cfg);
    const { session, ref } = await createSession(trx, invoice, cfg);
    return checkoutResponse(invoice, session, ref, cfg);
  });
}

/** Looks up a payment link by token hash. The raw token is never stored or logged. */
export async function resolvePaymentLink(token, { touch = true } = {}) {
  if (!isWellFormedToken(token)) throw new AffirmError(404, 'invalid_link', 'This payment link is not valid.');
  const link = await T('affirm_payment_links').where({ token_hash: hashToken(token) }).first();
  if (!link) throw new AffirmError(404, 'invalid_link', 'This payment link is not valid.');
  if (link.revoked_at) throw new AffirmError(410, 'link_revoked', 'This payment link is no longer active. Please contact Surely Placed for a new link.');
  let invoice = await T('affirm_invoices').where({ id: link.invoice_id }).first();
  invoice = await expireIfDue(invoice);
  const paidStates = ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'];
  if (isExpired(link.expires_at) && !paidStates.includes(invoice.status)) {
    throw new AffirmError(410, 'link_expired', 'This payment link has expired. Please contact Surely Placed for a new link.');
  }
  if (touch) await T('affirm_payment_links').where({ id: link.id }).update({ last_accessed_at: now() });
  return { link, invoice };
}

async function latestActivity(invoiceId) {
  const transaction = await T('affirm_transactions').where({ invoice_id: invoiceId }).orderBy('created_at', 'desc').first();
  const session = await T('affirm_checkout_sessions').where({ invoice_id: invoiceId }).orderBy('created_at', 'desc').first();
  return { transaction, session };
}

export async function getInvoiceByToken(token) {
  assertReady('invoice');
  const { invoice } = await resolvePaymentLink(token);
  return publicInvoiceView(invoice, await latestActivity(invoice.id));
}

/** Flow B: start (or restart) Affirm checkout for an admin-generated invoice. */
export async function startInvoiceCheckout(token) {
  const cfg = assertReady('invoice');
  const { invoice: resolved } = await resolvePaymentLink(token);
  return withTx(async (trx) => {
    const invoice = await T('affirm_invoices', trx).where({ id: resolved.id }).forNoKeyUpdate().first();
    assertPayableInvoice(invoice, cfg);
    const { session, ref } = await createSession(trx, invoice, cfg);
    return checkoutResponse(invoice, session, ref, cfg);
  });
}

export async function findSessionByRef(ref, trx) {
  if (!isWellFormedToken(ref)) return null;
  return T('affirm_checkout_sessions', trx).where({ checkout_correlation_token_hash: hashToken(ref) }).first();
}

/** Status for the confirmation / cancelled pages, keyed by the opaque session reference. */
export async function getSessionStatus(ref) {
  const session = await findSessionByRef(ref);
  if (!session) throw new AffirmError(404, 'invalid_session', 'We could not find this checkout.');
  return sessionStatusView(session.id);
}

export async function sessionStatusView(sessionId) {
  const session = await T('affirm_checkout_sessions').where({ id: sessionId }).first();
  const invoice = await T('affirm_invoices').where({ id: session.invoice_id }).first();
  const transaction = await T('affirm_transactions').where({ checkout_session_id: session.id }).first();
  const liveTx = transaction || (await T('affirm_transactions').where({ invoice_id: invoice.id }).orderBy('created_at', 'desc').first());
  return { ...publicInvoiceView(invoice, { transaction: liveTx, session }), session_status: session.status };
}

/** Customer closed the Affirm modal or followed the cancel URL. Never changes a paid state. */
export async function cancelCheckoutSession(ref) {
  const session = await findSessionByRef(ref);
  if (!session) throw new AffirmError(404, 'invalid_session', 'We could not find this checkout.');
  await withTx(async (trx) => {
    const [row] = await T('affirm_checkout_sessions', trx)
      .where({ id: session.id })
      .whereIn('status', ['CREATED', 'CHECKOUT_STARTED'])
      .update({ status: 'CANCELLED', updated_at: now() })
      .returning('id');
    if (row) await audit(trx, { invoiceId: session.invoice_id, eventType: 'CHECKOUT_CANCELLED_BY_CUSTOMER', actor: CUSTOMER_ACTOR, metadata: { session_id: session.id } });
  });
  return getSessionStatus(ref);
}

export async function markCheckoutOpened(ref) {
  const session = await findSessionByRef(ref);
  if (!session) throw new AffirmError(404, 'invalid_session', 'We could not find this checkout.');
  await T('affirm_checkout_sessions').where({ id: session.id, status: 'CREATED' }).update({ status: 'CHECKOUT_STARTED', updated_at: now() });
  return { ok: true };
}

/* ----------------------------- admin side ----------------------------- */

function paymentUrl(token, cfg) {
  return `${cfg.siteUrl}/pay/affirm/invoice/${token}`;
}

/** Issues a fresh link and revokes any earlier active links. Returns the raw token exactly once. */
export async function issuePaymentLink(trx, invoice, actor, { ttlHours } = {}) {
  const cfg = affirmConfig();
  if (invoice.status !== 'OPEN') throw new AffirmError(409, 'invoice_not_payable', 'Links can only be issued for open invoices.', { invoice_status: invoice.status });
  const token = generateToken();
  const expiresAt = addHours(now(), ttlHours || cfg.paymentLinkTtlHours);
  const revoked = await T('affirm_payment_links', trx).where({ invoice_id: invoice.id }).whereNull('revoked_at').update({ revoked_at: now() });
  const [link] = await T('affirm_payment_links', trx)
    .insert({ invoice_id: invoice.id, token_hash: hashToken(token), expires_at: expiresAt, created_by: actor.id })
    .returning(['id', 'expires_at', 'created_at']);
  if (!invoice.expires_at || new Date(invoice.expires_at) < expiresAt) {
    await T('affirm_invoices', trx).where({ id: invoice.id }).update({ expires_at: expiresAt, updated_at: now() });
  }
  await audit(trx, { invoiceId: invoice.id, eventType: 'PAYMENT_LINK_ISSUED', actor, metadata: { link_id: link.id, expires_at: expiresAt, revoked_previous: revoked } });
  return { link_id: link.id, payment_url: paymentUrl(token, cfg), expires_at: link.expires_at };
}

export async function createAdminInvoice(body, actor, requestKey) {
  const cfg = affirmConfig();
  const input = validateAdminInvoice(body, { limits: cfg });
  if (requestKey !== undefined && requestKey !== null && !isValidRequestKey(requestKey)) {
    throw new AffirmError(400, 'invalid_idempotency_key', 'The Idempotency-Key header is malformed.');
  }
  let product = null;
  if (input.product_id) {
    product = await getProduct(input.product_id);
    if (!product) throw new AffirmError(404, 'product_not_found', 'The selected product does not exist.');
  }
  const requestFingerprint = fingerprint(input);
  const ttlHours = input.expires_in_hours || cfg.paymentLinkTtlHours;
  const key = requestKey ? `admin:${requestKey}` : null;

  return withTx(async (trx) => {
    let invoice;
    if (key) {
      const existing = await T('affirm_invoices', trx).where({ request_idempotency_key: key }).forNoKeyUpdate().first();
      if (existing) {
        if (existing.request_fingerprint !== requestFingerprint) throw new AffirmError(409, 'idempotency_key_reused', 'This request key was already used with different details.');
        invoice = existing;
      }
    }
    if (!invoice) {
      const fulfillmentConfig = Object.keys(input.fulfillment_config).length ? input.fulfillment_config : product?.fulfillment_config || {};
      try {
        [invoice] = await T('affirm_invoices', trx)
          .insert({
            product_id: product?.id || null,
            source: 'ADMIN_GENERATED',
            payment_purpose: input.payment_purpose,
            environment: cfg.environment,
            candidate_name: input.candidate_name,
            candidate_email: input.candidate_email,
            candidate_phone: input.candidate_phone,
            service_name: input.service_name,
            service_description: input.service_description,
            amount_cents: input.amount_cents,
            fulfillment_type: input.fulfillment_type,
            fulfillment_config: fulfillmentConfig,
            request_idempotency_key: key,
            request_fingerprint: requestFingerprint,
            created_by: actor.id,
            expires_at: addHours(now(), ttlHours),
          })
          .returning('*');
      } catch (error) {
        if (isUniqueViolation(error, 'affirm_invoices_request_idempotency_key_unique')) throw new AffirmError(409, 'duplicate_request', 'This invoice request is already being processed.');
        throw error;
      }
      await audit(trx, { invoiceId: invoice.id, eventType: 'INVOICE_CREATED', actor, metadata: { source: 'ADMIN_GENERATED', amount_cents: invoice.amount_cents, product_id: invoice.product_id } });
    }
    const link = invoice.status === 'OPEN' ? await issuePaymentLink(trx, invoice, actor, { ttlHours }) : null;
    const fresh = await T('affirm_invoices', trx).where({ id: invoice.id }).first();
    return { invoice: fresh, link };
  });
}

export async function regeneratePaymentLink(invoiceId, actor, { ttlHours } = {}) {
  return withTx(async (trx) => {
    const invoice = await T('affirm_invoices', trx).where({ id: invoiceId }).forNoKeyUpdate().first();
    if (!invoice) throw new AffirmError(404, 'not_found', 'Invoice not found.');
    // An OPEN invoice past its expiry is extended by the new link; EXPIRED invoices stay closed.
    return issuePaymentLink(trx, invoice, actor, { ttlHours });
  });
}

export async function revokePaymentLinks(invoiceId, actor) {
  return withTx(async (trx) => {
    const invoice = await T('affirm_invoices', trx).where({ id: invoiceId }).first();
    if (!invoice) throw new AffirmError(404, 'not_found', 'Invoice not found.');
    const revoked = await T('affirm_payment_links', trx).where({ invoice_id: invoiceId }).whereNull('revoked_at').update({ revoked_at: now() });
    await audit(trx, { invoiceId, eventType: 'PAYMENT_LINKS_REVOKED', actor, metadata: { revoked } });
    return { revoked };
  });
}

const INVOICE_LIST_STATUSES = ['OPEN', 'PAYMENT_PENDING', 'PAID', 'CANCELLED', 'EXPIRED', 'PARTIALLY_REFUNDED', 'REFUNDED', 'REVIEW_REQUIRED'];

export async function listInvoices(query = {}) {
  const { page, pageSize, offset } = parsePagination(query);
  const base = () => {
    const q = T('affirm_invoices');
    if (INVOICE_LIST_STATUSES.includes(query.status)) q.where({ status: query.status });
    if (['PUBLIC_CHECKOUT', 'ADMIN_GENERATED'].includes(query.source)) q.where({ source: query.source });
    const search = String(query.q || '').trim().slice(0, 100);
    if (search) {
      q.where((w) => w.whereILike('candidate_email', `%${search}%`).orWhereILike('candidate_name', `%${search}%`).orWhereILike('invoice_number', `%${search}%`));
    }
    return q;
  };
  const [{ count }] = await base().count({ count: '*' });
  const items = await base()
    .select('id', 'invoice_number', 'source', 'payment_purpose', 'environment', 'candidate_name', 'candidate_email', 'service_name', 'amount_cents', 'currency', 'status', 'created_at', 'expires_at', 'paid_at')
    .orderBy('created_at', 'desc')
    .limit(pageSize)
    .offset(offset);
  return { items, page, pageSize, total: Number(count) };
}

export async function getInvoiceDetail(id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) throw new AffirmError(404, 'not_found', 'Invoice not found.');
  const invoice = await T('affirm_invoices').where({ id }).first();
  if (!invoice) throw new AffirmError(404, 'not_found', 'Invoice not found.');
  const [links, sessions, transactions, fulfillment, auditEvents] = await Promise.all([
    T('affirm_payment_links').where({ invoice_id: id }).select('id', 'expires_at', 'revoked_at', 'created_by', 'created_at', 'last_accessed_at').orderBy('created_at', 'desc'),
    T('affirm_checkout_sessions').where({ invoice_id: id }).select('id', 'merchant_order_id', 'status', 'failure_code', 'amount_cents', 'expires_at', 'confirmed_at', 'created_at').orderBy('created_at', 'desc'),
    T('affirm_transactions').where({ invoice_id: id }).orderBy('created_at', 'desc'),
    T('affirm_fulfillment_events').where({ invoice_id: id }).select('id', 'event_type', 'fulfillment_type', 'status', 'attempt_count', 'last_error', 'result', 'processed_at', 'next_retry_at', 'created_at').orderBy('created_at'),
    T('affirm_audit_events').where({ invoice_id: id }).orderBy('created_at', 'desc').limit(200),
  ]);
  const txIds = transactions.map((t) => t.id);
  const [refunds, operations] = txIds.length
    ? await Promise.all([
        T('affirm_refunds').whereIn('transaction_id', txIds).orderBy('created_at', 'desc'),
        T('affirm_transaction_operations').whereIn('transaction_id', txIds).select('id', 'transaction_id', 'operation_type', 'operation_status', 'amount_cents', 'attempt_count', 'error_code', 'error_message', 'next_retry_at', 'initiated_by', 'created_at', 'completed_at').orderBy('created_at', 'desc'),
      ])
    : [[], []];
  return { invoice, links, sessions, transactions, refunds, operations, fulfillment, audit: auditEvents };
}

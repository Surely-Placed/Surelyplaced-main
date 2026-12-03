import express from 'express';
import rateLimit from 'express-rate-limit';
import { affirmConfig } from '../affirm/config.js';
import { requireAffirmAdmin, adminHardeningProblems } from '../affirm/adminAuth.js';
import { listProducts, getProduct, createProduct, updateProduct } from '../affirm/catalog.js';
import { createAdminInvoice, listInvoices, getInvoiceDetail, regeneratePaymentLink, revokePaymentLinks } from '../affirm/invoices.js';
import { captureTransaction, voidTransaction, refundTransaction, cancelInvoice, syncTransaction, transactionView } from '../affirm/payments.js';
import { runReconciliation } from '../affirm/reconcile.js';
import { listFulfillmentEvents, retryFulfillmentEvent, processDueFulfillment } from '../affirm/fulfillment.js';
import { T, AffirmError } from '../affirm/repo.js';
import { parsePagination } from '../affirm/validation.js';
import { affirmSecurityHeaders, sendAffirmError } from './affirm.js';

const router = express.Router();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

router.use(affirmSecurityHeaders);
router.use(
  rateLimit({ windowMs: 60_000, max: 120, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests.', code: 'rate_limited' } })
);

const wrap = (context, fn) => async (req, res) => {
  try {
    for (const [k, v] of Object.entries(req.params)) {
      if (k.endsWith('Id') && !UUID.test(v)) throw new AffirmError(404, 'not_found', 'Not found.');
    }
    const result = await fn(req, res);
    if (!res.headersSent) {
      const { http, ...body } = result || {};
      res.status(http || 200).json(body);
    }
  } catch (error) {
    sendAffirmError(res, error, `admin_${context}`);
  }
};

function requireReady(_req, res, next) {
  const cfg = affirmConfig();
  if (!cfg.ready) return res.status(503).json({ error: 'The Affirm integration is not enabled or not fully configured.', code: 'affirm_not_ready', problems: cfg.problems });
  return next();
}

router.use(requireAffirmAdmin);

router.get('/status', (_req, res) => {
  const cfg = affirmConfig();
  res.json({
    enabled: cfg.enabled,
    ready: cfg.ready,
    environment: cfg.environment,
    capture_mode: cfg.captureMode,
    requested_capture_mode: cfg.requestedCaptureMode,
    public_checkout_enabled: cfg.publicCheckoutEnabled,
    invoice_checkout_enabled: cfg.invoiceCheckoutEnabled,
    fulfillment_enabled: cfg.fulfillmentEnabled,
    acknowledgement_email_enabled: cfg.acknowledgementEmailEnabled,
    sandbox_email_recipient_configured: Boolean(cfg.sandboxEmailRecipient),
    assessment_provider_configured: Boolean(cfg.assessmentProvider),
    limits: { min_amount_cents: cfg.minAmountCents, max_amount_cents: cfg.maxAmountCents },
    problems: [...cfg.problems, ...adminHardeningProblems()],
  });
});

/* products */
router.get('/products', wrap('list_products', async (req) => listProducts(req.query)));
router.get(
  '/products/:productId',
  wrap('get_product', async (req) => {
    const product = await getProduct(req.params.productId);
    if (!product) throw new AffirmError(404, 'not_found', 'Product not found.');
    return { product };
  })
);
router.post('/products', wrap('create_product', async (req) => ({ http: 201, product: await createProduct(req.body || {}, req.affirmActor) })));
router.patch('/products/:productId', wrap('update_product', async (req) => ({ product: await updateProduct(req.params.productId, req.body || {}, req.affirmActor) })));

/* invoices */
router.get('/invoices', wrap('list_invoices', async (req) => listInvoices(req.query)));
router.get('/invoices/:invoiceId', wrap('get_invoice', async (req) => getInvoiceDetail(req.params.invoiceId)));
router.post(
  '/invoices',
  requireReady,
  wrap('create_invoice', async (req) => ({ http: 201, ...(await createAdminInvoice(req.body || {}, req.affirmActor, req.get('Idempotency-Key') || null)) }))
);
router.post(
  '/invoices/:invoiceId/payment-link',
  requireReady,
  wrap('regenerate_link', async (req) => ({ http: 201, link: await regeneratePaymentLink(req.params.invoiceId, req.affirmActor, { ttlHours: Number.isInteger(req.body?.expires_in_hours) ? Math.min(Math.max(req.body.expires_in_hours, 1), 1440) : undefined }) }))
);
router.post('/invoices/:invoiceId/revoke-links', wrap('revoke_links', async (req) => revokePaymentLinks(req.params.invoiceId, req.affirmActor)));
router.post('/invoices/:invoiceId/cancel', requireReady, wrap('cancel_invoice', async (req) => cancelInvoice(req.params.invoiceId, req.affirmActor, { reason: req.body?.reason })));

/* transactions */
router.get(
  '/transactions',
  wrap('list_transactions', async (req) => {
    const { page, pageSize, offset } = parsePagination(req.query);
    const base = () => {
      const q = T('affirm_transactions');
      if (typeof req.query.status === 'string' && /^[A-Z_]{3,32}$/.test(req.query.status)) q.where({ status: req.query.status });
      return q;
    };
    const [{ count }] = await base().count({ count: '*' });
    const items = await base().orderBy('created_at', 'desc').limit(pageSize).offset(offset);
    return { items, page, pageSize, total: Number(count) };
  })
);
router.get(
  '/transactions/:transactionId',
  wrap('get_transaction', async (req) => {
    const transaction = await transactionView(req.params.transactionId);
    if (!transaction) throw new AffirmError(404, 'not_found', 'Transaction not found.');
    const [refunds, operations] = await Promise.all([
      T('affirm_refunds').where({ transaction_id: transaction.id }).orderBy('created_at', 'desc'),
      T('affirm_transaction_operations').where({ transaction_id: transaction.id }).select('id', 'operation_type', 'operation_status', 'amount_cents', 'attempt_count', 'error_code', 'error_message', 'next_retry_at', 'initiated_by', 'created_at', 'completed_at').orderBy('created_at', 'desc'),
    ]);
    return { transaction, refunds, operations };
  })
);
router.post('/transactions/:transactionId/capture', requireReady, wrap('capture', async (req) => ({ transaction: await captureTransaction(req.params.transactionId, req.affirmActor) })));
router.post('/transactions/:transactionId/void', requireReady, wrap('void', async (req) => ({ transaction: await voidTransaction(req.params.transactionId, req.affirmActor, { reason: req.body?.reason }) })));
router.post(
  '/transactions/:transactionId/refunds',
  requireReady,
  wrap('refund', async (req) => refundTransaction(req.params.transactionId, req.body || {}, req.get('Idempotency-Key'), req.affirmActor))
);
router.post('/transactions/:transactionId/sync', requireReady, wrap('sync', async (req) => ({ result: await syncTransaction(req.params.transactionId, req.affirmActor), transaction: await transactionView(req.params.transactionId) })));

/* reconciliation & fulfillment */
router.post('/reconcile', requireReady, wrap('reconcile', async () => ({ result: await runReconciliation({ limit: 25 }) })));
router.get('/fulfillment', wrap('list_fulfillment', async (req) => listFulfillmentEvents(req.query)));
router.post('/fulfillment/:eventId/retry', wrap('retry_fulfillment', async (req) => ({ event: await retryFulfillmentEvent(req.params.eventId, req.affirmActor) })));
router.post('/fulfillment/process', wrap('process_fulfillment', async () => ({ result: await processDueFulfillment({ limit: 20 }) })));

/* audit */
router.get(
  '/audit',
  wrap('audit', async (req) => {
    const { page, pageSize, offset } = parsePagination(req.query);
    const q = T('affirm_audit_events');
    if (req.query.invoice_id && UUID.test(req.query.invoice_id)) q.where({ invoice_id: req.query.invoice_id });
    const items = await q.orderBy('created_at', 'desc').limit(pageSize).offset(offset);
    return { items, page, pageSize };
  })
);

export default router;

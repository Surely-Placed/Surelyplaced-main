import express from 'express';
import rateLimit from 'express-rate-limit';
import { affirmConfig, publicAffirmStatus } from '../affirm/config.js';
import { listPublicProducts, getPurchasableProduct, toPublicProduct } from '../affirm/catalog.js';
import {
  startPublicCheckout,
  startInvoiceCheckout,
  getInvoiceByToken,
  getSessionStatus,
  cancelCheckoutSession,
  markCheckoutOpened,
} from '../affirm/invoices.js';
import { confirmCheckout } from '../affirm/payments.js';
import { AffirmError } from '../affirm/repo.js';
import { AffirmValidationError } from '../affirm/validation.js';
import { affirmLog } from '../affirm/redact.js';

/**
 * Public Affirm endpoints. Nothing here accepts an amount from the browser, proxies arbitrary Affirm
 * calls or reveals whether an email or invoice exists.
 */

export function sendAffirmError(res, error, context) {
  if (error instanceof AffirmValidationError) {
    return res.status(400).json({ error: error.message, code: error.code, details: error.details });
  }
  if (error instanceof AffirmError) {
    const body = { error: error.message, code: error.code };
    if (error.retryable) body.retryable = true;
    if (error.refundable_cents !== undefined) body.refundable_cents = error.refundable_cents;
    return res.status(error.status).json(body);
  }
  affirmLog('error', 'affirm_route_error', { context, error: String(error?.message || error).slice(0, 300) });
  return res.status(500).json({ error: 'Something went wrong. No additional payment was taken. Please try again or contact support.', code: 'internal_error' });
}

const wrap = (context, fn) => async (req, res) => {
  try {
    const result = await fn(req, res);
    if (!res.headersSent) {
      const { http, ...body } = result || {};
      res.status(http || 200).json(body);
    }
  } catch (error) {
    sendAffirmError(res, error, context);
  }
};

export function affirmSecurityHeaders(_req, res, next) {
  res.set({
    'Cache-Control': 'no-store',
    Pragma: 'no-cache',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow',
  });
  next();
}

function featureGate(_req, res, next) {
  if (!affirmConfig().ready) return res.status(404).json({ error: 'Affirm payments are not available right now.', code: 'affirm_unavailable' });
  return next();
}

const limiter = (max, windowMs = 60_000) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait a moment and try again.', code: 'rate_limited' },
  });

const checkoutLimiter = limiter(10);
const confirmLimiter = limiter(20);
const readLimiter = limiter(60);

const router = express.Router();
router.use(affirmSecurityHeaders);

router.get('/config', (_req, res) => {
  const cfg = affirmConfig();
  res.json({ ...publicAffirmStatus(cfg), sdk_url: cfg.ready ? cfg.sdkUrl : null });
});

router.use(featureGate);

router.get('/products', readLimiter, wrap('list_products', async () => ({ products: await listPublicProducts() })));

router.get(
  '/products/:slug',
  readLimiter,
  wrap('get_product', async (req) => {
    const product = await getPurchasableProduct(req.params.slug);
    if (!product) throw new AffirmError(404, 'product_unavailable', 'This service is not available for Affirm checkout.');
    return { product: toPublicProduct(product) };
  })
);

router.post(
  '/products/:slug/checkout',
  checkoutLimiter,
  wrap('public_checkout', async (req) => ({ http: 201, ...(await startPublicCheckout(req.params.slug, req.body || {}, req.get('Idempotency-Key'))) }))
);

router.get('/invoices/:token', readLimiter, wrap('get_invoice', async (req) => ({ invoice: await getInvoiceByToken(req.params.token) })));

router.post('/invoices/:token/checkout', checkoutLimiter, wrap('invoice_checkout', async (req) => ({ http: 201, ...(await startInvoiceCheckout(req.params.token)) })));

router.post(
  '/checkout/confirm',
  confirmLimiter,
  wrap('confirm', async (req) => {
    const { session_ref: ref, checkout_token: checkoutToken } = req.body || {};
    return confirmCheckout({ ref, checkoutToken });
  })
);

router.post('/checkout/opened', readLimiter, wrap('opened', async (req) => markCheckoutOpened(req.body?.session_ref)));

router.post('/checkout/cancel', readLimiter, wrap('cancel', async (req) => ({ status: await cancelCheckoutSession(req.body?.session_ref) })));

router.get('/checkout/status', readLimiter, wrap('status', async (req) => ({ status: await getSessionStatus(String(req.query.ref || '')) })));

export default router;

/**
 * Affirm's redirect-mode confirmation: the customer's browser POSTs checkout_token from an affirm.com
 * page, so this handler is mounted before the global CORS check (it returns only a redirect, never data).
 */
export const redirectConfirmRouter = express.Router();
redirectConfirmRouter.post(
  '/',
  limiter(20),
  affirmSecurityHeaders,
  express.urlencoded({ extended: false, limit: '8kb' }),
  async (req, res) => {
    const cfg = affirmConfig();
    const ref = String(req.query.ref || '');
    const target = new URL(`${cfg.siteUrl}/pay/affirm/confirmation`);
    target.searchParams.set('ref', ref.slice(0, 128));
    if (!cfg.ready) {
      target.searchParams.set('error', 'affirm_unavailable');
      return res.redirect(303, target.toString());
    }
    try {
      await confirmCheckout({ ref, checkoutToken: req.body?.checkout_token });
    } catch (error) {
      target.searchParams.set('error', error instanceof AffirmError ? error.code : 'internal_error');
      if (!(error instanceof AffirmError)) affirmLog('error', 'affirm_redirect_confirm_error', { error: String(error?.message || error).slice(0, 300) });
    }
    return res.redirect(303, target.toString());
  }
);

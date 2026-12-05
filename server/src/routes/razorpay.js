import { Router } from 'express';
import {
  createScholarshipOrder,
  getScholarshipQuote,
  handleRazorpayWebhook,
  verifyScholarshipPayment,
} from '../services/razorpayPayments.js';

function sendKnownError(error, res, next) {
  if (error?.payload) return res.status(error.statusCode).json(error.payload);
  if (error?.statusCode === 400 && error.message === 'invalid_signature') return res.status(400).json({ error: 'invalid_signature' });
  if (error?.statusCode === 400) return res.status(400).json({ error: 'invalid_input' });
  if (error?.statusCode === 401) return res.status(401).json({ error: 'invalid_token' });
  if (error?.statusCode === 404 && error.message === 'not_found') return res.status(404).json({ error: 'not_found' });
  if (error?.statusCode === 404) return res.status(404).json({ error: 'lead_not_found' });
  if (error?.statusCode === 409) return res.status(409).json({ error: 'already_paid' });
  if (error?.statusCode === 503) return res.status(503).json({ error: 'unavailable' });
  return next(error);
}

const router = Router();

router.get('/quote', async (req, res, next) => {
  try {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    return res.json(await getScholarshipQuote(token));
  } catch (error) {
    return sendKnownError(error, res, next);
  }
});

router.post('/create-order', async (req, res, next) => {
  try {
    const order = await createScholarshipOrder(req.body || {});
    return res.status(201).json(order);
  } catch (error) {
    return sendKnownError(error, res, next);
  }
});

router.post('/verify', async (req, res, next) => {
  try {
    const result = await verifyScholarshipPayment(req.body || {});
    return res.json(result);
  } catch (error) {
    return sendKnownError(error, res, next);
  }
});

export const razorpayWebhookRouter = Router();

razorpayWebhookRouter.post('/', async (req, res, next) => {
  try {
    const raw = req.rawBody;
    if (!Buffer.isBuffer(raw)) return res.status(400).json({ error: 'invalid_body' });
    const result = await handleRazorpayWebhook(raw, req.get('x-razorpay-signature') || '');
    if (!result.ok && result.error === 'invalid_signature') return res.status(400).json({ error: 'invalid_signature' });
    if (!result.ok && result.error === 'invalid_body') return res.status(400).json({ error: 'invalid_body' });
    return res.json({ received: true });
  } catch (error) {
    return sendKnownError(error, res, next);
  }
});

export default router;

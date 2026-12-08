import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { scholarshipHandoff } from '../prepn/handoff.js';
import { createScholarshipAccount, getScholarshipApplicant } from '../scholarship/accounts.js';

const handoffLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'rate_limited' },
});

const router = Router();

function sendKnownError(error, res, next) {
  if (error.statusCode === 401) return res.status(401).json({ error: 'invalid_token' });
  if (error.statusCode === 400) return res.status(400).json({ error: 'invalid_input' });
  if (error.statusCode === 409) return res.status(409).json({ error: 'account_exists' });
  if (error.statusCode === 503) return res.status(503).json({ error: 'unavailable' });
  return next(error);
}

router.get('/applicant', async (req, res, next) => {
  try {
    const applicant = await getScholarshipApplicant(req.query.token);
    return res.json(applicant);
  } catch (error) {
    return sendKnownError(error, res, next);
  }
});

router.post('/create-account', async (req, res, next) => {
  try {
    await createScholarshipAccount(req.body || {});
    return res.status(201).json({ ok: true });
  } catch (error) {
    return sendKnownError(error, res, next);
  }
});

// After the success page's account submit: grant the paid Prepn test once, then send the
// browser to Prepn's test page. The browser never talks to Prepn's admin or API.
router.post('/prepn-handoff', handoffLimiter, async (req, res, next) => {
  try {
    const result = await scholarshipHandoff(req.body || {});
    return res.status(result.status).json(result.body);
  } catch (error) {
    if (error?.statusCode === 404) return res.status(409).json({ error: 'payment_pending' });
    return sendKnownError(error, res, next);
  }
});

export default router;

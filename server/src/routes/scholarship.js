import { Router } from 'express';
import { createScholarshipAccount, getScholarshipApplicant } from '../scholarship/accounts.js';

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

export default router;

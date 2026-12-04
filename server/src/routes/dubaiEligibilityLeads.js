import { Router } from 'express';
import { saveDubaiLeadStep1, saveDubaiLeadStep2 } from '../services/dubaiEligibilityLeads.js';

const router = Router();

function sendKnownError(error, res, next) {
  if (error.statusCode === 400) return res.status(400).json({ error: 'invalid_input' });
  if (error.statusCode === 404) return res.status(404).json({ error: 'not_found' });
  return next(error);
}

router.post('/step1', async (req, res, next) => {
  try {
    const row = await saveDubaiLeadStep1(req.body || {});
    return res.status(201).json({ id: row.id });
  } catch (error) {
    return sendKnownError(error, res, next);
  }
});

router.post('/step2', async (req, res, next) => {
  try {
    const row = await saveDubaiLeadStep2(req.body || {});
    return res.json({ id: row.id });
  } catch (error) {
    return sendKnownError(error, res, next);
  }
});

export default router;

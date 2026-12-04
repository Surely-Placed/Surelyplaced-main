import { Router } from 'express';
import multer from 'multer';
import { saveDubaiLeadStep1, saveDubaiLeadStep2 } from '../services/dubaiEligibilityLeads.js';

const router = Router();

const RESUME_EXTENSIONS = new Set(['pdf', 'doc', 'docx']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, callback) {
    const ext = (file.originalname?.split('.').pop() || '').toLowerCase();
    if (!RESUME_EXTENSIONS.has(ext)) {
      const error = new Error('Upload a PDF or Word file (.pdf, .doc or .docx).');
      error.statusCode = 400;
      callback(error);
      return;
    }
    callback(null, true);
  },
});

function acceptOptionalResume(req, res, next) {
  upload.single('resume')(req, res, (error) => {
    if (!error) return next();
    const detail =
      error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE'
        ? 'That file is over 5 MB. Please upload a smaller version.'
        : error.message;
    return res.status(400).json({ error: 'invalid_input', detail });
  });
}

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

router.post('/step2', acceptOptionalResume, async (req, res, next) => {
  try {
    const row = await saveDubaiLeadStep2(req.body || {}, req.file);
    return res.json({ id: row.id });
  } catch (error) {
    return sendKnownError(error, res, next);
  }
});

export default router;

import { Router } from 'express';
import multer from 'multer';
import { createBookedCall } from '../services/bookedCalls.js';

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

function validationDetail(errors) {
  const first = Object.values(errors)[0];
  if (typeof first === 'string' && first) return first;
  return 'Please check the form and try again.';
}

function acceptOptionalResume(req, res, next) {
  upload.single('resume')(req, res, (error) => {
    if (!error) return next();
    const detail =
      error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE'
        ? 'That file is over 5 MB. Please upload a smaller version.'
        : error.message;
    return res.status(400).json({ detail, errors: { resume: detail } });
  });
}

function deliveryStatus(result) {
  return result?.status || 'pending';
}

router.post('/', acceptOptionalResume, async (req, res, next) => {
  try {
    const attachments = req.file
      ? [{ filename: req.file.originalname, content: req.file.buffer, contentType: req.file.mimetype }]
      : [];
    const body = { ...(req.body || {}) };
    if (req.file) {
      const details = typeof body.details === 'string' ? safeJson(body.details) : body.details || {};
      body.details = { ...details, Resume: `${req.file.originalname} (attached to team email)` };
    }

    const { row, replayed, delivery } = await createBookedCall(body, {
      idempotencyKey: req.get('Idempotency-Key'),
      attachments,
    });

    return res.status(replayed ? 200 : 201).json({
      id: row.id,
      name: row.name,
      preferred_datetime: row.preferred_datetime,
      created_at: row.created_at,
      status: 'received',
      request_type: row.metadata?.request_type || (row.preferred_call_window ? 'callback' : 'legacy_datetime'),
      preferred_call_window: row.preferred_call_window || null,
      timezone: row.timezone,
      acknowledgement_email: deliveryStatus(delivery.acknowledgement_email),
      sheet_sync: deliveryStatus(delivery.sheet),
      replayed,
    });
  } catch (error) {
    if (error.statusCode === 400 && error.details) {
      return res.status(400).json({
        detail: validationDetail(error.details),
        errors: error.details,
      });
    }
    return next(error);
  }
});

function safeJson(value) {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export default router;

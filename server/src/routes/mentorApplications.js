import { Router } from 'express';
import multer from 'multer';
import { createMentorApplication } from '../services/mentorApplications.js';

const router = Router();

const CV_EXTENSIONS = new Set(['pdf', 'doc', 'docx']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, callback) {
    const ext = (file.originalname?.split('.').pop() || '').toLowerCase();
    if (!CV_EXTENSIONS.has(ext)) {
      const error = new Error('Unsupported file format. Please upload a PDF, DOC, or DOCX file.');
      error.statusCode = 400;
      callback(error);
      return;
    }
    callback(null, true);
  },
});

function acceptCv(req, res, next) {
  upload.single('cv')(req, res, (error) => {
    if (!error) return next();
    const detail =
      error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE'
        ? 'That file is over 10 MB. Please upload a smaller version.'
        : error.message;
    return res.status(400).json({ detail, errors: { cv: detail } });
  });
}

router.post('/', acceptCv, async (req, res, next) => {
  try {
    const cv = req.file
      ? { filename: req.file.originalname, content: req.file.buffer, contentType: req.file.mimetype }
      : null;
    const row = await createMentorApplication(req.body || {}, { cv });

    return res.status(201).json({
      id: row.id,
      created_at: row.created_at,
      status: 'received',
    });
  } catch (error) {
    if (error.statusCode === 400 && error.details) {
      return res.status(400).json({
        detail: Object.values(error.details)[0] || 'Please check the form and try again.',
        errors: error.details,
      });
    }
    return next(error);
  }
});

export default router;

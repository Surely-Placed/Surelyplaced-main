import crypto from 'crypto';
import fs from 'fs/promises';
import os from 'os';
import { Router } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import {
  defaultMentorApplicationDeps,
  isValidIdempotencyKey,
  MentorApplicationError,
  submitMentorApplication,
} from '../services/mentorApplications.js';
import {
  inspectResumeFile,
  RESUME_MAX_BYTES,
  RESUME_TYPES,
  resumeExtension,
  sanitizeResumeFilename,
} from '../utils/resumeFile.js';

const UNSUPPORTED_FILE = 'Unsupported file format. Please upload a PDF, DOC, or DOCX file.';

const MESSAGES = {
  in_progress: 'Your application is still being sent. Please wait a moment and press Submit again.',
  idempotency_mismatch: 'Your details changed while we were sending them. Please press Submit again.',
  email_failed: "We couldn't send your application right now. Please try again in a moment; your details are still filled in.",
  internal: 'Something went wrong on our side and your application was not sent. Please try again.',
};

/** Resumes go to a temp file with a random name (never the client's), so memory stays flat and paths can't be injected. */
const upload = multer({
  storage: multer.diskStorage({
    destination: os.tmpdir(),
    filename: (_req, _file, callback) => callback(null, `sp-mentor-${crypto.randomUUID()}`),
  }),
  limits: { fileSize: RESUME_MAX_BYTES, files: 1, fields: 20, fieldSize: 4 * 1024, parts: 25 },
  fileFilter(_req, file, callback) {
    if (!Object.hasOwn(RESUME_TYPES, resumeExtension(file.originalname))) {
      const error = new Error(UNSUPPORTED_FILE);
      error.code = 'UNSUPPORTED_FILE';
      callback(error);
      return;
    }
    callback(null, true);
  },
});

function fail(res, status, detail, extra = {}) {
  return res.status(status).json({ detail, ...extra });
}


function acceptCv(req, res, next) {
  upload.single('cv')(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      const detail = 'PDF file size no more than 10MB';
      return fail(res, 413, detail, { code: 'file_too_large', errors: { cv: detail } });
    }
    if (error.code === 'UNSUPPORTED_FILE') {
      return fail(res, 400, UNSUPPORTED_FILE, { code: 'unsupported_file', errors: { cv: UNSUPPORTED_FILE } });
    }
    if (error instanceof multer.MulterError) {
      return fail(res, 400, 'The form could not be read. Please try again.', { code: 'bad_multipart' });
    }
    return next(error);
  });
}

/** Processes one submission and returns the HTTP status and JSON body; never throws. */
async function handle(req, deps) {
  const reply = (status, detail, extra = {}) => ({ status, body: { detail, ...extra } });
  try {
    const idempotencyKey = req.get('Idempotency-Key') || '';
    if (!isValidIdempotencyKey(idempotencyKey)) {
      return reply(400, 'Missing or invalid Idempotency-Key header.', { code: 'invalid_idempotency_key' });
    }
    if (!req.file) {
      return reply(400, 'Please upload your resume.', { code: 'validation_failed', errors: { cv: 'Please upload your resume.' } });
    }

    const inspected = await inspectResumeFile(req.file.path);
    if (!inspected.type || inspected.type !== resumeExtension(req.file.originalname) || inspected.size === 0) {
      return reply(400, UNSUPPORTED_FILE, { code: 'unsupported_file', errors: { cv: UNSUPPORTED_FILE } });
    }

    const { row, replayed } = await submitMentorApplication(
      req.body || {},
      {
        idempotencyKey,
        cv: {
          path: req.file.path,
          filename: sanitizeResumeFilename(req.file.originalname, inspected.type),
          mimeType: RESUME_TYPES[inspected.type].mime,
          size: inspected.size,
          sha256: inspected.sha256,
        },
      },
      deps
    );

    return { status: replayed ? 200 : 201, body: { id: row.id, status: 'received', created_at: row.created_at, replayed } };
  } catch (error) {
    if (error instanceof MentorApplicationError) {
      if (error.code === 'validation_failed') {
        return reply(400, Object.values(error.details)[0] || 'Please check the form and try again.', {
          code: error.code,
          errors: error.details,
        });
      }
      return reply(error.status, MESSAGES[error.code] || MESSAGES.internal, { code: error.code, retryable: error.retryable });
    }
    deps.log('mentor_application.unexpected_error', { reason: error?.code || error?.name || 'error' });
    return reply(500, MESSAGES.internal, { code: 'internal', retryable: true });
  }
}

export function createMentorApplicationsRouter(deps = defaultMentorApplicationDeps) {
  const router = Router();
  const mentorLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { detail: 'Too many attempts. Please wait a minute and try again.', code: 'rate_limited', retryable: true },
  });

  router.post('/', mentorLimiter, acceptCv, async (req, res) => {
    const tempPath = req.file?.path;
    let result;
    try {
      result = await handle(req, deps);
    } finally {
      if (tempPath) await fs.rm(tempPath, { force: true }).catch(() => {});
    }
    return res.status(result.status).json(result.body);
  });

  return router;
}

export default createMentorApplicationsRouter();

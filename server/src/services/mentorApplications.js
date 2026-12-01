import crypto from 'crypto';
import db, { table } from '../db.js';
import { sendMentorApplicationEmail } from '../mail.js';
import { MENTOR_COHORTS } from './mentorCohorts.js';

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const EMAIL_UNSAFE = /[,;<>"()[\]\\]/;
const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;
/** A claim older than this is treated as abandoned (e.g. the machine restarted mid-send) and may be retried. */
export const STALE_SENDING_MS = 3 * 60 * 1000;

export class MentorApplicationError extends Error {
  constructor(message, { status, code, details, retryable = false, applicationId } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryable = retryable;
    this.applicationId = applicationId;
  }
}

/** Trims, drops control characters (so values cannot break email headers) and caps the length. */
function text(value, max) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .trim()
    .slice(0, max);
}

function validEmail(value) {
  return value.length <= 255 && EMAIL_PATTERN.test(value) && !EMAIL_UNSAFE.test(value);
}

/** Same rule as the form's normalizeWhatsApp: E.164 with country code, 8-15 digits. */
function normalizeMobile(value) {
  let v = text(value, 40);
  if (v.startsWith('00')) v = '+' + v.slice(2);
  if (!v.startsWith('+')) return '';
  const digits = v.replace(/\D/g, '');
  return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : '';
}

function normalizeUrl(value) {
  const raw = text(value, 500);
  if (!raw) return '';
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    return url.hostname.includes('.') && withScheme.length <= 500 ? withScheme : '';
  } catch {
    return '';
  }
}

export function isValidIdempotencyKey(key) {
  return typeof key === 'string' && IDEMPOTENCY_KEY_PATTERN.test(key);
}

/** Validates the multipart text fields. Field names and rules follow the /coach-form submission. */
export function validateMentorApplication(payload = {}) {
  const errors = {};

  const name = text(payload.name, 255);
  const personalEmail = text(payload.personal_email, 255).toLowerCase();
  const mobile = normalizeMobile(payload.mobile);
  const working = text(payload.is_currently_working, 5).toLowerCase();
  const currentRole = text(payload.current_role, 255);
  const company = text(payload.company, 255);
  const yearsRaw = text(payload.years_experience, 10);
  const workEmail = text(payload.work_email, 255).toLowerCase();
  const linkedinUrl = normalizeUrl(payload.linkedin_url);
  const domainExpertise = text(payload.domain_expertise, 500);
  const preferredCohort = text(payload.preferred_cohort, 32);

  if (!name) errors.name = 'Name is required';
  if (!personalEmail) errors.personal_email = 'Email is required';
  else if (!validEmail(personalEmail)) errors.personal_email = 'Enter a valid email address';
  if (!mobile) errors.mobile = 'Include your country code, e.g. +1 555 000 0000';
  if (working !== 'true' && working !== 'false') errors.is_currently_working = 'Tell us whether you are currently working';
  if (!currentRole) errors.current_role = 'Role is required';
  if (!company) errors.company = 'Company is required';
  if (!/^\d{1,2}$/.test(yearsRaw)) errors.years_experience = 'Enter your years of experience as a number';
  if (!workEmail) errors.work_email = 'Work email is required';
  else if (!validEmail(workEmail)) errors.work_email = 'Enter a valid email address';
  if (!linkedinUrl) errors.linkedin_url = 'Enter a valid link, e.g. linkedin.com/in/your-name';
  if (!domainExpertise) errors.domain_expertise = 'Domain expertise is required';
  if (preferredCohort && !Object.hasOwn(MENTOR_COHORTS, preferredCohort)) errors.preferred_cohort = 'Choose a cohort from the list';

  return {
    errors,
    values: {
      name,
      personal_email: personalEmail,
      mobile,
      is_currently_working: working === 'true',
      current_role: currentRole,
      company,
      years_experience: Number.parseInt(yearsRaw, 10),
      work_email: workEmail,
      linkedin_url: linkedinUrl,
      domain_expertise: domainExpertise,
      preferred_cohort: preferredCohort || null,
    },
  };
}

/** Identifies "the same submission": every field plus the resume bytes. */
export function requestFingerprint(values, cvSha256) {
  return crypto.createHash('sha256').update(JSON.stringify({ ...values, cv_sha256: cvSha256 })).digest('hex');
}

export const defaultMentorApplicationDeps = {
  /** Inserts the row already claimed for sending; returns null when the idempotency key exists. */
  insertClaimed: async (values) => {
    const [row] = await table('mentor_applications')
      .insert({ ...values, email_status: 'sending', email_attempts: 1, email_last_attempt_at: db.fn.now() })
      .onConflict('idempotency_key')
      .ignore()
      .returning('*');
    return row || null;
  },
  findByKey: (key) => table('mentor_applications').where({ idempotency_key: key }).first(),
  /** Atomically claims a pending/failed (or abandoned) row for another send attempt; null if someone else holds it. */
  claimForRetry: async (id) => {
    const staleBefore = new Date(Date.now() - STALE_SENDING_MS);
    const [row] = await table('mentor_applications')
      .where({ id })
      .andWhere((q) =>
        q.whereIn('email_status', ['pending', 'failed']).orWhere((q2) =>
          q2.where('email_status', 'sending').andWhere('email_last_attempt_at', '<', staleBefore)
        )
      )
      .update({
        email_status: 'sending',
        email_attempts: db.raw('email_attempts + 1'),
        email_last_attempt_at: db.fn.now(),
        updated_at: db.fn.now(),
      })
      .returning('*');
    return row || null;
  },
  markSent: (id, messageId) =>
    table('mentor_applications').where({ id }).update({
      email_status: 'sent',
      email_sent_at: db.fn.now(),
      email_message_id: messageId ? String(messageId).slice(0, 255) : null,
      email_error: null,
      updated_at: db.fn.now(),
    }),
  markFailed: (id, reason) =>
    table('mentor_applications').where({ id }).update({
      email_status: 'failed',
      email_error: String(reason).slice(0, 300),
      updated_at: db.fn.now(),
    }),
  sendEmail: sendMentorApplicationEmail,
  log: (event, fields) => console.log(JSON.stringify({ event, ...fields })),
};

function failureReason(error) {
  return [error?.code, error?.responseCode].filter(Boolean).join(' ') || 'send_failed';
}

/**
 * Saves (or finds) the application for this idempotency key, then emails it to contact@surelyplaced.com
 * with the resume attached. Succeeds only once the mail server has accepted that message.
 *
 * @param {object} payload multipart text fields
 * @param {{ idempotencyKey: string, cv: { path: string, filename: string, mimeType: string, size: number, sha256: string } }} input
 */
export async function submitMentorApplication(payload, { idempotencyKey, cv }, deps = defaultMentorApplicationDeps) {
  const { errors, values } = validateMentorApplication(payload);
  if (Object.keys(errors).length) {
    throw new MentorApplicationError('Validation failed', { status: 400, code: 'validation_failed', details: errors });
  }

  const fingerprint = requestFingerprint(values, cv.sha256);
  let row = await deps.insertClaimed({
    ...values,
    idempotency_key: idempotencyKey,
    request_fingerprint: fingerprint,
    cv_filename: cv.filename,
    cv_mime_type: cv.mimeType,
    cv_size_bytes: cv.size,
    cv_sha256: cv.sha256,
    cv_storage_key: null,
  });
  let replayed = false;

  if (!row) {
    replayed = true;
    const existing = await deps.findByKey(idempotencyKey);
    if (!existing) {
      throw new MentorApplicationError('Application not found after conflict', { status: 500, code: 'internal', retryable: true });
    }
    if (existing.request_fingerprint !== fingerprint) {
      throw new MentorApplicationError('Idempotency key reused with different data', {
        status: 409,
        code: 'idempotency_mismatch',
        retryable: true,
      });
    }
    if (existing.email_status === 'sent') return { row: existing, replayed: true };

    row = await deps.claimForRetry(existing.id);
    if (!row) {
      const latest = await deps.findByKey(idempotencyKey);
      if (latest?.email_status === 'sent') return { row: latest, replayed: true };
      throw new MentorApplicationError('This application is still being sent', {
        status: 409,
        code: 'in_progress',
        retryable: true,
        applicationId: existing.id,
      });
    }
  }

  let messageId;
  try {
    ({ messageId } = await deps.sendEmail(row, {
      attachment: { filename: cv.filename, path: cv.path, contentType: cv.mimeType },
    }));
  } catch (error) {
    const reason = failureReason(error);
    deps.log('mentor_application.email_failed', { application_id: row.id, attempt: row.email_attempts, reason });
    try {
      await deps.markFailed(row.id, reason);
    } catch (dbError) {
      deps.log('mentor_application.status_save_failed', { application_id: row.id, reason: dbError.code || 'db_error' });
    }
    throw new MentorApplicationError('Notification email was not accepted', {
      status: 503,
      code: 'email_failed',
      retryable: true,
      applicationId: row.id,
    });
  }

  try {
    await deps.markSent(row.id, messageId);
  } catch (dbError) {
    deps.log('mentor_application.status_save_failed', { application_id: row.id, reason: dbError.code || 'db_error' });
  }
  deps.log('mentor_application.email_sent', { application_id: row.id, attempt: row.email_attempts });

  return { row: { ...row, email_status: 'sent', email_message_id: messageId }, replayed: false, retried: replayed };
}

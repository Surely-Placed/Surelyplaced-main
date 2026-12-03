import { table } from '../db.js';
import { sendBookCallEmails, sendDubaiScholarshipPaymentEmail } from '../mail.js';
import { syncBookedCallToSheet } from './bookedCallSheet.js';
import { applySmsConsentFromFormSubmission } from './smsConsent.js';
import { parseExplicitSmsConsent, SMS_DISCLOSURE_VERSION } from './smsConsentConstants.js';
import {
  callWindowLabel,
  isCallbackRequest,
  timezoneOffsetLabel,
  validateCallbackRequest,
} from './bookCallRequest.js';

const PHONE_PATTERN = /^\+?\d{10,15}$/;

function normalizeEmail(email) {
  return String(email || '')
    .trim()
    .toLowerCase();
}

function extractEmailFromText(text) {
  const match = String(text || '').match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return match ? normalizeEmail(match[0]) : '';
}

/** Legacy contract (exact preferred_datetime). Still accepted from older clients. */
export function validateBookedCall(payload = {}) {
  const errors = {};

  const name = String(payload.name || '').trim();
  const mobile = String(payload.mobile || payload.phone || '').trim();
  const timezone = String(payload.timezone || '').trim();
  const query = String(payload.query || payload.message || '').trim();
  const preferredRaw = payload.preferred_datetime || payload.preferredDatetime;
  const emailFromPayload = normalizeEmail(payload.email);
  const emailFromQuery = extractEmailFromText(query);
  const email = emailFromPayload || emailFromQuery;

  if (!name) {
    errors.name = 'Name is required';
  }

  if (!mobile) {
    errors.mobile = 'Phone number is required';
  } else if (!PHONE_PATTERN.test(mobile.replace(/\s/g, ''))) {
    errors.mobile = 'Please enter a valid phone number';
  }

  if (!timezone) {
    errors.timezone = 'Timezone is required';
  }

  if (!query) {
    errors.query = 'Message is required';
  }

  let preferredDatetime = null;
  if (!preferredRaw) {
    errors.preferred_datetime = 'Preferred date and time is required';
  } else {
    preferredDatetime = new Date(preferredRaw);
    if (Number.isNaN(preferredDatetime.getTime())) {
      errors.preferred_datetime = 'Preferred date and time is invalid';
    } else if (preferredDatetime.getTime() < Date.now() - 60_000) {
      errors.preferred_datetime = 'Please select a current or future time';
    }
  }

  return { errors, name, mobile, timezone, query, preferredDatetime, email };
}

function buildInsert(payload) {
  if (isCallbackRequest(payload)) {
    const v = validateCallbackRequest(payload);
    return {
      errors: v.errors,
      insert: {
        name: v.name,
        mobile: v.mobile,
        email: v.email,
        preferred_datetime: null,
        preferred_call_window: v.preferredCallWindow,
        timezone: v.timezone,
        query: v.message,
        zoom_meeting_id: null,
        zoom_join_url: null,
        metadata: {
          request_type: 'callback',
          preferred_call_window_label: callWindowLabel(v.preferredCallWindow),
          timezone_offset: timezoneOffsetLabel(v.timezone),
          source: v.source,
          details: v.details,
          sms_consent: parseExplicitSmsConsent(payload.sms_consent),
        },
      },
    };
  }

  const v = validateBookedCall(payload);
  return {
    errors: v.errors,
    insert: {
      name: v.name,
      mobile: v.mobile,
      email: v.email || null,
      preferred_datetime: v.preferredDatetime,
      preferred_call_window: null,
      timezone: v.timezone,
      query: v.query,
      zoom_meeting_id: null,
      zoom_join_url: null,
      metadata: {
        request_type: 'legacy_datetime',
        source: String(payload.source || payload.sms_consent_source || '/book-a-call').slice(0, 120),
        sms_consent: parseExplicitSmsConsent(payload.sms_consent),
      },
    },
  };
}

function isUniqueViolation(error) {
  return error?.code === '23505' || /unique|duplicate key/i.test(String(error?.message || ''));
}

export const defaultBookedCallDeps = {
  findByIdempotencyKey: (key) => table('booked_calls').where({ idempotency_key: key }).first(),
  insert: async (values) => {
    const [row] = await table('booked_calls').insert(values).returning('*');
    return row;
  },
  updateMetadata: (id, metadata) => table('booked_calls').where({ id }).update({ metadata }),
  syncSheet: syncBookedCallToSheet,
  sendEmails: sendBookCallEmails,
  sendScholarshipPaymentEmail: sendDubaiScholarshipPaymentEmail,
  applySmsConsent: applySmsConsentFromFormSubmission,
};

/**
 * Persist a Book A Call request, append it to the Booked Calls sheet and send the
 * acknowledgement email. Never creates a meeting, calendar event or meeting link.
 *
 * With an idempotency key, a retried submission returns the original request without
 * re-running any side effect (no duplicate row, sheet entry or email).
 */
export async function createBookedCall(payload = {}, { idempotencyKey, attachments = [] } = {}, deps = defaultBookedCallDeps) {
  const { errors, insert } = buildInsert(payload);

  if (Object.keys(errors).length) {
    const error = new Error('Validation failed');
    error.statusCode = 400;
    error.details = errors;
    throw error;
  }

  const key = idempotencyKey ? String(idempotencyKey).trim().slice(0, 128) : '';
  if (key) {
    const existing = await deps.findByIdempotencyKey(key);
    if (existing) return { row: existing, replayed: true, delivery: existing.metadata?.delivery || {} };
  }

  let row;
  try {
    row = await deps.insert({ ...insert, idempotency_key: key || null });
  } catch (insertError) {
    if (key && isUniqueViolation(insertError)) {
      const raced = await deps.findByIdempotencyKey(key);
      if (raced) return { row: raced, replayed: true, delivery: raced.metadata?.delivery || {} };
    }
    throw insertError;
  }

  const delivery = {};
  const now = () => new Date().toISOString();

  try {
    const result = await deps.syncSheet(row);
    delivery.sheet = result?.skipped
      ? { status: 'skipped', reason: 'not_configured', at: now() }
      : { status: 'synced', via: result?.via, at: now() };
  } catch (sheetError) {
    console.error('Booked call Google Sheets sync failed:', sheetError.message);
    delivery.sheet = { status: 'failed', error: sheetError.message.slice(0, 300), at: now() };
  }

  const mail = await deps.sendEmails(row, { sheet: delivery.sheet, attachments });
  delivery.acknowledgement_email = mail.acknowledgement;
  delivery.team_email = mail.team;

  if (row.metadata?.source === '/dubai' && typeof deps.sendScholarshipPaymentEmail === 'function') {
    try {
      await deps.sendScholarshipPaymentEmail(row);
    } catch (paymentEmailError) {
      console.error(`Dubai scholarship payment email failed for application ${row.id}:`, paymentEmailError.message);
    }
  }

  try {
    await deps.applySmsConsent({
      name: row.name,
      mobile: row.mobile,
      sms_consent: payload.sms_consent,
      sms_consent_source: payload.sms_consent_source || row.metadata?.source || '/book-a-call',
      sms_consent_disclosure_version: payload.sms_consent_disclosure_version || SMS_DISCLOSURE_VERSION,
    });
    delivery.sms_consent = { status: 'recorded', at: now() };
  } catch (consentError) {
    console.error('Book-a-call SMS consent persist failed:', consentError.message);
    delivery.sms_consent = { status: 'failed', error: consentError.message.slice(0, 300), at: now() };
  }

  const metadata = { ...(row.metadata || {}), delivery };
  try {
    await deps.updateMetadata(row.id, metadata);
  } catch (metaError) {
    console.error('Book-a-call delivery status save failed:', metaError.message);
  }

  return { row: { ...row, metadata }, replayed: false, delivery };
}

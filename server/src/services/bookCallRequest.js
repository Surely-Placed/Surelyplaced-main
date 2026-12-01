import { normalizeToE164 } from '../utils/phoneE164.js';

/** Book A Call is a callback request: the customer picks a window, an advisor confirms the exact time. */
export const CALL_WINDOWS = Object.freeze({
  morning: 'Morning (9am to 12pm)',
  afternoon: 'Afternoon (12pm to 4pm)',
  evening: 'Evening (4pm to 8pm)',
  any: 'Any time',
});

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const UTC_OFFSET_PATTERN = /^UTC[+-]\d{2}:\d{2}$/;
const MAX_MESSAGE_LENGTH = 2000;
const MAX_DETAIL_ENTRIES = 20;
const MAX_DETAIL_VALUE_LENGTH = 500;

export function callWindowLabel(windowId) {
  return CALL_WINDOWS[windowId] || '';
}

/** Accepts an IANA zone ("Asia/Dubai") or a fixed offset label ("UTC+04:00"). Returns '' when invalid. */
export function normalizeTimezone(raw) {
  const tz = String(raw || '').trim();
  if (!tz || tz.length > 64) return '';
  if (UTC_OFFSET_PATTERN.test(tz)) return tz;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return '';
  }
}

export function timezoneOffsetLabel(timezone, at = new Date()) {
  const tz = String(timezone || '').trim();
  if (!tz) return '';
  if (UTC_OFFSET_PATTERN.test(tz)) return tz;
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' })
      .formatToParts(at)
      .find((p) => p.type === 'timeZoneName');
    const value = part?.value || '';
    if (value === 'GMT') return 'UTC+00:00';
    return value.replace(/^GMT/, 'UTC');
  } catch {
    return '';
  }
}

export function formatTimezoneLabel(timezone) {
  const offset = timezoneOffsetLabel(timezone);
  if (!offset || offset === timezone) return timezone || '';
  return `${timezone} (${offset})`;
}

export function isCallbackRequest(payload = {}) {
  if (payload.request_type === 'callback') return true;
  if (payload.preferred_call_window) return true;
  return !(payload.preferred_datetime || payload.preferredDatetime);
}

function sanitizeDetails(raw) {
  let details = raw;
  if (typeof details === 'string') {
    try {
      details = JSON.parse(details);
    } catch {
      return {};
    }
  }
  if (!details || typeof details !== 'object' || Array.isArray(details)) return {};

  const clean = {};
  for (const [key, value] of Object.entries(details).slice(0, MAX_DETAIL_ENTRIES)) {
    const k = String(key).trim().slice(0, 40);
    if (!k || value == null) continue;
    const v = (typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value)).trim();
    if (v) clean[k] = v.slice(0, MAX_DETAIL_VALUE_LENGTH);
  }
  return clean;
}

function normalizeWhatsapp(raw) {
  let value = String(raw || '').trim();
  if (value.startsWith('00')) value = `+${value.slice(2)}`;
  if (!value.startsWith('+')) {
    return { error: 'Include your country code, e.g. +1 555 000 0000' };
  }
  const normalized = normalizeToE164(value);
  if (normalized.error) {
    return { error: 'Please enter a valid WhatsApp number with country code' };
  }
  return { e164: normalized.e164 };
}

export function validateCallbackRequest(payload = {}) {
  const errors = {};

  const name = String(payload.name || payload.full_name || '').trim();
  const email = String(payload.email || '')
    .trim()
    .toLowerCase();
  const rawMobile = payload.mobile || payload.whatsapp || payload.phone || '';
  const timezone = normalizeTimezone(payload.timezone);
  const windowId = String(payload.preferred_call_window || '').trim();
  const message = String(payload.query || payload.message || '')
    .trim()
    .slice(0, MAX_MESSAGE_LENGTH);
  const source = String(payload.source || payload.sms_consent_source || '/book-a-call')
    .trim()
    .slice(0, 120);
  const details = sanitizeDetails(payload.details);

  if (name.length < 2) {
    errors.name = 'Please enter your full name';
  } else if (name.length > 255) {
    errors.name = 'Name is too long';
  }

  if (!email) {
    errors.email = 'Email is required';
  } else if (!EMAIL_PATTERN.test(email) || email.length > 255) {
    errors.email = 'Please enter a valid email address';
  }

  let mobile = '';
  if (!String(rawMobile).trim()) {
    errors.mobile = 'WhatsApp number is required';
  } else {
    const normalized = normalizeWhatsapp(rawMobile);
    if (normalized.error) errors.mobile = normalized.error;
    else mobile = normalized.e164;
  }

  if (!String(payload.timezone || '').trim()) {
    errors.timezone = 'Timezone is required';
  } else if (!timezone) {
    errors.timezone = 'Timezone is invalid';
  }

  if (!windowId) {
    errors.preferred_call_window = 'Please choose the best time to call';
  } else if (!CALL_WINDOWS[windowId]) {
    errors.preferred_call_window = 'Please choose a valid time window';
  }

  return {
    errors,
    name,
    email,
    mobile,
    timezone,
    preferredCallWindow: windowId,
    message,
    source,
    details,
  };
}

/** Human-readable summary for the spreadsheet "query" column and the team notification. */
export function buildCallbackSummary(row) {
  const meta = row?.metadata || {};
  const windowLabel = callWindowLabel(row?.preferred_call_window) || meta.preferred_call_window_label || '';
  const parts = [
    'Callback request: advisor to contact via WhatsApp or email to confirm a time.',
    windowLabel ? `Preferred window: ${windowLabel}.` : '',
    meta.source ? `Source: ${meta.source}.` : '',
    row?.query ? `Message: ${row.query}` : '',
  ];
  const details = meta.details && typeof meta.details === 'object' ? meta.details : {};
  const detailText = Object.entries(details)
    .map(([key, value]) => `${key}: ${value}`)
    .join('; ');
  if (detailText) parts.push(`Details: ${detailText}`);
  return parts.filter(Boolean).join(' ');
}

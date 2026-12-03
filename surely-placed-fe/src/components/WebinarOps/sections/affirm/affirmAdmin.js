import { getPaymentsApiUrl } from '@/lib/payments';

/** Like adminFetch, plus optional Idempotency-Key for refunds and invoice creation. */
export async function affirmAdmin(path, { token, method = 'GET', body, idempotencyKey } = {}) {
  let response;
  try {
    response = await fetch(`${getPaymentsApiUrl()}/api/admin/affirm${path}`, {
      method,
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(`Cannot reach backend API at ${getPaymentsApiUrl()}.`);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    error.code = data.code;
    error.details = data.details;
    error.problems = data.problems;
    throw error;
  }
  return data;
}

export function newKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return `ops-${crypto.randomUUID()}`;
  return `ops-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
}

export function usd(cents) {
  if (typeof cents !== 'number') return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
}

export function when(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' });
}

export const PURPOSES = ['CAREER_SERVICES_INVOICE', 'ASSESSMENT', 'MOCK_INTERVIEW', 'MENTORSHIP', 'PLACEMENT_PROGRAM', 'CUSTOM_SERVICE'];
export const FULFILLMENT_TYPES = ['CAREER_SERVICES_CONFIRMATION', 'ACKNOWLEDGEMENT_EMAIL', 'ASSESSMENT_LINK', 'MOCK_INTERVIEW_LINK', 'MENTORSHIP_ONBOARDING', 'CUSTOM', 'NONE'];
export const label = (s) => String(s || '').replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

const tones = {
  OPEN: 'info',
  PAYMENT_PENDING: 'warning',
  PAID: 'success',
  PARTIALLY_REFUNDED: 'secondary',
  REFUNDED: 'default',
  CANCELLED: 'default',
  EXPIRED: 'default',
  REVIEW_REQUIRED: 'error',
  AUTHORIZED: 'warning',
  CAPTURED: 'success',
  VOIDED: 'default',
  FAILED: 'error',
  RECONCILIATION_REQUIRED: 'error',
  COMPLETED: 'success',
  AWAITING_CONFIGURATION: 'warning',
  RETRY_PENDING: 'warning',
  PENDING: 'info',
  SUCCEEDED: 'success',
  UNKNOWN: 'error',
};
export const toneFor = (status) => tones[status] || 'default';

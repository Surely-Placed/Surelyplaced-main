import { readAmountCents } from './money.js';

export const PAYMENT_PURPOSES = ['CAREER_SERVICES_INVOICE', 'ASSESSMENT', 'MOCK_INTERVIEW', 'MENTORSHIP', 'PLACEMENT_PROGRAM', 'CUSTOM_SERVICE'];
export const FULFILLMENT_TYPES = [
  'ACKNOWLEDGEMENT_EMAIL',
  'ASSESSMENT_LINK',
  'MOCK_INTERVIEW_LINK',
  'MENTORSHIP_ONBOARDING',
  'CAREER_SERVICES_CONFIRMATION',
  'CUSTOM',
  'NONE',
];

export const US_STATES = new Set(
  'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR GU VI AS MP'.split(' ')
);

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;
const FORBIDDEN_FIELDS =
  /^(ssn|social_security(_number)?|card|card_?number|cvv|cvc|pan|password|affirm_password|otp|pin|dob|date_of_birth|birth_?date)$/i;

export class AffirmValidationError extends Error {
  constructor(details, code = 'validation_failed') {
    super('Please check the highlighted fields.');
    this.name = 'AffirmValidationError';
    this.code = code;
    this.details = details;
    this.status = 400;
  }
}

export function clean(value, max) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function isEmail(value) {
  return value.length <= 254 && EMAIL.test(value) && !/[\r\n]/.test(value);
}

/** US numbers only (Affirm validates US mobile numbers). Returns E.164 or ''. */
export function normalizeUsPhone(raw) {
  const digits = String(raw ?? '').replace(/\D/g, '');
  const national = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(national)) return '';
  return `+1${national}`;
}

function rejectSensitiveFields(body, errors) {
  for (const key of Object.keys(body || {})) {
    if (FORBIDDEN_FIELDS.test(key)) errors[key] = 'This information is never collected by Surely Placed.';
  }
}

function rejectClientAmounts(body, errors) {
  for (const key of ['amount', 'amount_cents', 'total', 'price', 'currency']) {
    if (body && Object.prototype.hasOwnProperty.call(body, key)) errors[key] = 'The amount and currency are set by Surely Placed and cannot be supplied.';
  }
}

export function validateBilling(raw = {}, { required }) {
  const errors = {};
  const billing = {
    line1: clean(raw.line1, 120),
    line2: clean(raw.line2, 120),
    city: clean(raw.city, 80),
    state: clean(raw.state, 2).toUpperCase(),
    zipcode: clean(raw.zipcode, 10),
    country: 'US',
  };
  const any = billing.line1 || billing.city || billing.zipcode || billing.state;
  if (!required && !any) return { billing: null, errors };
  if (!billing.line1) errors['billing.line1'] = 'Enter your street address';
  if (!billing.city) errors['billing.city'] = 'Enter your city';
  if (!US_STATES.has(billing.state)) errors['billing.state'] = 'Choose your state';
  if (!/^\d{5}(-\d{4})?$/.test(billing.zipcode)) errors['billing.zipcode'] = 'Enter a 5-digit ZIP code';
  if (raw.country && !['US', 'USA'].includes(String(raw.country).toUpperCase())) errors['billing.country'] = 'Affirm financing is available for US billing addresses only';
  if (!billing.line2) delete billing.line2;
  return { billing, errors };
}

/** Guest customer for public checkout. No account, login or prior record is needed. */
export function validateGuestCustomer(body = {}, { requireBilling = true } = {}) {
  const errors = {};
  rejectSensitiveFields(body, errors);
  rejectClientAmounts(body, errors);
  const firstName = clean(body.first_name, 80);
  const lastName = clean(body.last_name, 80);
  const email = clean(body.email, 254).toLowerCase();
  const phoneRaw = clean(body.phone, 30);
  if (!firstName) errors.first_name = 'Enter your first name';
  if (!lastName) errors.last_name = 'Enter your last name';
  if (!isEmail(email)) errors.email = 'Enter a valid email address';
  const phone = phoneRaw ? normalizeUsPhone(phoneRaw) : '';
  if (phoneRaw && !phone) errors.phone = 'Enter a valid US mobile number, or leave it blank';
  if (body.terms_accepted !== true) errors.terms_accepted = 'Please accept the payment terms to continue';
  const { billing, errors: billingErrors } = validateBilling(body.billing || {}, { required: requireBilling });
  Object.assign(errors, billingErrors);
  if (Object.keys(errors).length) throw new AffirmValidationError(errors);
  return { firstName, lastName, name: `${firstName} ${lastName}`, email, phone: phone || null, billing };
}

function validateFulfillmentConfig(raw, errors) {
  const cfg = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {};
  if (cfg.additional_actions !== undefined) {
    const actions = Array.isArray(cfg.additional_actions) ? cfg.additional_actions : [];
    if (!actions.every((a) => FULFILLMENT_TYPES.includes(a) && a !== 'NONE')) errors['fulfillment_config.additional_actions'] = 'Unknown fulfillment action';
    out.additional_actions = [...new Set(actions)].slice(0, 5);
  }
  if (cfg.next_steps !== undefined) out.next_steps = clean(cfg.next_steps, 1000);
  if (cfg.instructions !== undefined) out.instructions = clean(cfg.instructions, 2000);
  if (cfg.link_url !== undefined && cfg.link_url !== '') {
    const url = clean(cfg.link_url, 500);
    try {
      const u = new URL(url);
      if (u.protocol !== 'https:') throw new Error('https only');
      out.link_url = u.toString();
    } catch {
      errors['fulfillment_config.link_url'] = 'Use a full https:// link';
    }
  }
  if (JSON.stringify(out).length > 4000) errors.fulfillment_config = 'Fulfillment configuration is too large';
  return out;
}

export function validateProduct(body = {}, { partial = false, limits } = {}) {
  const errors = {};
  const out = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body, k);
  if (!partial || has('slug')) {
    out.slug = clean(body.slug, 80).toLowerCase();
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(out.slug)) errors.slug = 'Use lowercase letters, numbers and hyphens';
  }
  if (!partial || has('name')) {
    out.name = clean(body.name, 160);
    if (!out.name) errors.name = 'Enter a service name';
  }
  if (!partial || has('description')) out.description = clean(body.description, 2000);
  if (!partial || has('payment_purpose')) {
    out.payment_purpose = String(body.payment_purpose || '');
    if (!PAYMENT_PURPOSES.includes(out.payment_purpose)) errors.payment_purpose = 'Choose a payment purpose';
  }
  if (!partial || has('amount_cents') || has('amount')) {
    out.amount_cents = readAmountCents(body);
    if (out.amount_cents === null) errors.amount = 'Enter a USD amount such as 1250 or 1250.00';
    else if (limits && (out.amount_cents < limits.minAmountCents || out.amount_cents > limits.maxAmountCents)) {
      errors.amount = `Amount must be between $${limits.minAmountCents / 100} and $${limits.maxAmountCents / 100}`;
    }
  }
  if (has('currency') && String(body.currency).toUpperCase() !== 'USD') errors.currency = 'Only USD is supported';
  if (!partial || has('fulfillment_type')) {
    out.fulfillment_type = String(body.fulfillment_type || 'ACKNOWLEDGEMENT_EMAIL');
    if (!FULFILLMENT_TYPES.includes(out.fulfillment_type)) errors.fulfillment_type = 'Choose a fulfillment type';
  }
  if (!partial || has('fulfillment_config')) out.fulfillment_config = validateFulfillmentConfig(body.fulfillment_config, errors);
  for (const k of ['is_active', 'public_checkout_enabled']) {
    if (!partial || has(k)) {
      if (has(k) && typeof body[k] !== 'boolean') errors[k] = 'Must be true or false';
      out[k] = body[k] === true;
    }
  }
  if (Object.keys(errors).length) throw new AffirmValidationError(errors);
  return out;
}

export function validateAdminInvoice(body = {}, { limits } = {}) {
  const errors = {};
  rejectSensitiveFields(body, errors);
  const out = {
    candidate_name: clean(body.candidate_name, 160),
    candidate_email: clean(body.candidate_email, 254).toLowerCase(),
    candidate_phone: null,
    service_name: clean(body.service_name, 160),
    service_description: clean(body.service_description, 2000),
    payment_purpose: String(body.payment_purpose || 'CAREER_SERVICES_INVOICE'),
    fulfillment_type: String(body.fulfillment_type || 'CAREER_SERVICES_CONFIRMATION'),
    amount_cents: readAmountCents(body),
    product_id: body.product_id ? String(body.product_id) : null,
  };
  if (!out.candidate_name || out.candidate_name.split(' ').length < 2) errors.candidate_name = 'Enter the candidate’s first and last name';
  if (!isEmail(out.candidate_email)) errors.candidate_email = 'Enter a valid email address';
  if (body.candidate_phone) {
    out.candidate_phone = normalizeUsPhone(body.candidate_phone) || null;
    if (!out.candidate_phone) errors.candidate_phone = 'Enter a valid US phone number or leave it blank';
  }
  if (!out.service_name) errors.service_name = 'Describe the service being invoiced';
  if (!PAYMENT_PURPOSES.includes(out.payment_purpose)) errors.payment_purpose = 'Choose a payment purpose';
  if (!FULFILLMENT_TYPES.includes(out.fulfillment_type)) errors.fulfillment_type = 'Choose a fulfillment type';
  if (out.amount_cents === null) errors.amount = 'Enter a USD amount such as 1250 or 1250.00';
  else if (limits && (out.amount_cents < limits.minAmountCents || out.amount_cents > limits.maxAmountCents)) {
    errors.amount = `Amount must be between $${limits.minAmountCents / 100} and $${limits.maxAmountCents / 100}`;
  }
  if (body.currency && String(body.currency).toUpperCase() !== 'USD') errors.currency = 'Only USD is supported';
  if (out.product_id && !/^[0-9a-f-]{36}$/i.test(out.product_id)) errors.product_id = 'Invalid product';
  out.fulfillment_config = validateFulfillmentConfig(body.fulfillment_config, errors);
  if (body.expires_in_hours !== undefined) {
    const h = Number(body.expires_in_hours);
    if (!Number.isInteger(h) || h < 1 || h > 24 * 60) errors.expires_in_hours = 'Between 1 hour and 60 days';
    else out.expires_in_hours = h;
  }
  if (Object.keys(errors).length) throw new AffirmValidationError(errors);
  return out;
}

export function parsePagination(query = {}) {
  const page = Math.max(1, Math.min(10_000, Number.parseInt(query.page, 10) || 1));
  const pageSize = Math.max(1, Math.min(100, Number.parseInt(query.pageSize ?? query.page_size, 10) || 20));
  return { page, pageSize, offset: (page - 1) * pageSize };
}

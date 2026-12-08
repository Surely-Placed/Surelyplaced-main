import db, { table } from '../db.js';
import { verifyScholarshipToken } from '../scholarship/token.js';
import { hashPassword, verifyPassword } from './password.js';
import { normalizeAccountPhone, normalizeEmail, parseLogin, parseSignup } from './validation.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EMPTY_LINK = {
  customerId: null,
  city: null,
  role: null,
  experience: null,
  applicant: null,
};

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function detailValue(row, key) {
  const details = row?.metadata?.details;
  if (!details || typeof details !== 'object' || Array.isArray(details)) return null;
  const value = details[key];
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text ? text.slice(0, 255) : null;
}

function isUniqueViolation(error) {
  return error?.code === '23505';
}

async function findCustomerId(email, deps) {
  if (!email) return null;
  const customer = await deps.findCustomerByEmail(email);
  return customer?.id ? String(customer.id) : null;
}

/**
 * The token is the only source of customer_id. A missing or invalid token is a plain signup:
 * no prefill and a null customer_id. A missing token secret is a server failure.
 */
async function resolveLink(token, deps) {
  if (!token) return EMPTY_LINK;

  let applicationId;
  try {
    ({ applicationId } = verifyScholarshipToken(token));
  } catch (error) {
    if (error.statusCode === 500) throw error;
    return EMPTY_LINK;
  }
  if (!UUID_PATTERN.test(applicationId)) return EMPTY_LINK;

  const row = await deps.findApplication(applicationId);
  const source = row?.metadata?.source;
  if (!row || source !== '/dubai') return EMPTY_LINK;

  const email = normalizeEmail(row.email);
  return {
    customerId: await findCustomerId(email, deps),
    city: detailValue(row, 'City'),
    role: detailValue(row, 'Role'),
    experience: detailValue(row, 'Experience'),
    applicant: {
      fullName: String(row.name || '').trim().slice(0, 255),
      email,
      phone: normalizeAccountPhone(row.mobile) || String(row.mobile || '').trim().slice(0, 50),
    },
  };
}

function profileValue(sent, fallback) {
  return sent === undefined ? fallback : sent;
}

export const defaultCustomerAccountDeps = {
  findAccountByEmail: (email) => table('customer_accounts').where({ email }).first(),
  insertAccount: (values) => table('customer_accounts').insert(values),
  touchLogin: (id) =>
    table('customer_accounts').where({ id }).update({
      last_login_at: db.fn.now(),
      updated_at: db.fn.now(),
    }),
  findApplication: (id) => table('booked_calls').where({ id }).first(),
  findCustomerByEmail: (email) => table('customers').whereRaw('lower(email) = ?', [email]).first(),
  hashPassword,
  verifyPassword,
};

let timingHash;

async function dummyPasswordHash(deps) {
  if (!timingHash) timingHash = await deps.hashPassword('customer-accounts-timing-padding');
  return timingHash;
}

export async function signupCustomerAccount(body, deps = defaultCustomerAccountDeps) {
  const parsed = parseSignup(body);
  if (!parsed.ok) throw httpError(400, 'invalid_input');

  const { value } = parsed;
  const link = await resolveLink(value.token, deps);
  const existing = await deps.findAccountByEmail(value.email);
  if (existing) throw httpError(409, 'account_exists');

  const passwordHash = await deps.hashPassword(value.password);
  try {
    await deps.insertAccount({
      customer_id: link.customerId,
      full_name: value.fullName,
      email: value.email,
      phone: value.phone,
      password_hash: passwordHash,
      programme: 'dubai',
      source: 'scholarship_payment_success',
      email_verified: false,
      city: profileValue(value.city, link.city),
      role: profileValue(value.role, link.role),
      experience: profileValue(value.experience, link.experience),
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw httpError(409, 'account_exists');
    throw error;
  }
  return { email: value.email };
}

export async function loginCustomerAccount(body, deps = defaultCustomerAccountDeps) {
  const parsed = parseLogin(body);
  const account = parsed ? await deps.findAccountByEmail(parsed.email) : null;
  const password = parsed ? parsed.password : '';
  const hash = account?.password_hash || (await dummyPasswordHash(deps));
  const matches = password ? await deps.verifyPassword(password, hash) : false;

  if (!parsed || !account || !matches) throw httpError(401, 'invalid_credentials');

  await deps.touchLogin(account.id);
  return { email: normalizeEmail(account.email) };
}

/** Applicant fields for the payment-success form. Null when the token does not resolve. Never includes a customer id. */
export async function prefillCustomerAccount(token, deps = defaultCustomerAccountDeps) {
  const link = await resolveLink(typeof token === 'string' ? token : '', deps);
  if (!link.applicant || !link.applicant.email || !link.applicant.fullName) return null;
  return {
    fullName: link.applicant.fullName,
    email: link.applicant.email,
    phone: link.applicant.phone,
    city: link.city || '',
    role: link.role || '',
    experience: link.experience || '',
  };
}

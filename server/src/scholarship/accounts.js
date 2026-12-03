import { table } from '../db.js';
import { verifyScholarshipToken } from './token.js';

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function firstNameOf(name) {
  return String(name || '').trim().split(/\s+/)[0] || '';
}

async function loadDubaiApplication(token) {
  let applicationId;
  try {
    ({ applicationId } = verifyScholarshipToken(token));
  } catch (error) {
    if (error.statusCode === 500) throw error;
    throw httpError(401, 'invalid_token');
  }
  if (!UUID_PATTERN.test(applicationId)) throw httpError(401, 'invalid_token');

  const row = await table('booked_calls').where({ id: applicationId }).first();
  const source = row?.metadata?.source;
  if (!row || source !== '/dubai' || !row.email) throw httpError(401, 'invalid_token');
  return row;
}

export async function getScholarshipApplicant(token) {
  const row = await loadDubaiApplication(token);
  const firstName = firstNameOf(row.name);
  if (!firstName) throw httpError(401, 'invalid_token');
  return { firstName, email: row.email };
}

export async function createScholarshipAccount(body = {}) {
  const token = typeof body.token === 'string' ? body.token : '';
  const email = String(body.email || '').trim().toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  // TODO: require verified payment before account creation
  await loadDubaiApplication(token);

  if (!EMAIL_PATTERN.test(email) || email.length > 255) throw httpError(400, 'invalid_input');
  if (password.length < 8 || password.length > 128) throw httpError(400, 'invalid_input');

  const existing = await table('customers').whereRaw('lower(email) = ?', [email]).first();
  if (existing) throw httpError(409, 'account_exists');

  // The customers table has name, email and contact only. There is no password column and no
  // signup hasher in this server. Storing a password would require a schema change, which this
  // feature is not allowed to make. The password is not logged or written anywhere.
  throw httpError(503, 'unavailable');
}

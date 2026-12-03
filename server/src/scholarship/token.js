import crypto from 'crypto';

const TTL_MS = 7 * 24 * 60 * 60 * 1000;

function secret() {
  const value = process.env.SCHOLARSHIP_TOKEN_SECRET;
  if (!value) {
    const error = new Error('Scholarship token secret is not configured');
    error.statusCode = 500;
    throw error;
  }
  return value;
}

function signPayload(payload) {
  return crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
}

function safeEqual(left, right) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/** Signed token whose payload is only the booked_calls id and an expiry. No email or name. */
export function signScholarshipToken(applicationId) {
  const body = { applicationId: String(applicationId), exp: Date.now() + TTL_MS };
  const payload = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  return `${payload}.${signPayload(payload)}`;
}

export function verifyScholarshipToken(token) {
  if (!token || typeof token !== 'string') {
    const error = new Error('invalid_token');
    error.statusCode = 401;
    throw error;
  }
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    const error = new Error('invalid_token');
    error.statusCode = 401;
    throw error;
  }
  const [payload, signature] = parts;
  const expected = signPayload(payload);
  if (!safeEqual(signature, expected)) {
    const error = new Error('invalid_token');
    error.statusCode = 401;
    throw error;
  }
  let body;
  try {
    body = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    const error = new Error('invalid_token');
    error.statusCode = 401;
    throw error;
  }
  if (!body || typeof body.applicationId !== 'string' || !body.applicationId || typeof body.exp !== 'number' || Date.now() > body.exp) {
    const error = new Error('invalid_token');
    error.statusCode = 401;
    throw error;
  }
  return { applicationId: body.applicationId };
}

export { TTL_MS };

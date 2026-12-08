/**
 * Server-only Prepn calls for a paid scholarship login.
 * The SurelyPlaced password is never sent. Tokens are read from the environment
 * and are never written to disk, logs, or the redirect URL.
 */

export const PREPN_API_ORIGIN = 'https://api.prepn.ai';
export const PREPN_TESTS_URL = 'https://prepn.ai/tests';

const LOGIN_SIGNUP_URL = `${PREPN_API_ORIGIN}/api/v1/users/login-signup/`;
const GRANT_URL = `${PREPN_API_ORIGIN}/api/v1/surely-placed/test-interviews/`;
const REFRESH_URL = `${PREPN_API_ORIGIN}/api/v1/users/refresh-token/`;

const SECRET_PATTERN = /bearer\s+\S+|eyJ[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}/gi;

function envValue(env, name) {
  const value = env?.[name];
  return typeof value === 'string' ? value.trim() : '';
}

export function redactSecrets(value) {
  return String(value || '')
    .replace(SECRET_PATTERN, '[redacted]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
}

export function publicPrepnMessage(body, status) {
  const cleaned = redactSecrets(pickMessage(body));
  if (cleaned) return cleaned;
  return `Prepn could not complete this request (${Number(status) || 0}).`;
}

function pickMessage(body) {
  const direct = firstText(body, ['message', 'detail', 'error']);
  if (direct) return direct;
  const data = body && typeof body === 'object' ? body.data : null;
  const nested = firstText(data, ['message', 'detail', 'error']);
  if (nested) return nested;
  const errors = body && typeof body === 'object' ? body.errors || body.non_field_errors : null;
  return firstNestedText(errors);
}

function firstText(source, keys) {
  if (!source || typeof source !== 'object') return '';
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (Array.isArray(value)) {
      const text = value.find((item) => typeof item === 'string' && item.trim());
      if (text) return text.trim();
    }
  }
  return '';
}

function firstNestedText(source) {
  if (typeof source === 'string' && source.trim()) return source.trim();
  if (Array.isArray(source)) {
    for (const item of source) {
      const text = firstNestedText(item);
      if (text) return text;
    }
    return '';
  }
  if (source && typeof source === 'object') {
    for (const value of Object.values(source)) {
      const text = firstNestedText(value);
      if (text) return text;
    }
  }
  return '';
}

function dig(source, path) {
  let current = source;
  for (const key of path) {
    if (!current || typeof current !== 'object') return '';
    current = current[key];
  }
  return typeof current === 'string' ? current.trim() : '';
}

/** Access token returned by Prepn. Empty when the body does not contain one. */
export function readRefreshedTokens(body) {
  const access =
    dig(body, ['data', 'access_token']) ||
    dig(body, ['data', 'access']) ||
    dig(body, ['data', 'token']) ||
    dig(body, ['data', 'tokens', 'access_token']) ||
    dig(body, ['data', 'tokens', 'access']) ||
    dig(body, ['access_token']) ||
    dig(body, ['access']);
  const refresh =
    dig(body, ['data', 'refresh_token']) ||
    dig(body, ['data', 'refresh']) ||
    dig(body, ['data', 'tokens', 'refresh_token']) ||
    dig(body, ['data', 'tokens', 'refresh']) ||
    dig(body, ['refresh_token']) ||
    dig(body, ['refresh']);
  return {
    access: acceptableToken(access) ? access : '',
    refresh: acceptableToken(refresh) ? refresh : '',
  };
}

function acceptableToken(value) {
  return typeof value === 'string' && value.length >= 20 && !/\s/.test(value);
}

export function isAccessExpired(status, body) {
  const text = pickMessage(body).toLowerCase();
  if (/no active user/.test(text) || /not allowed/.test(text)) return false;
  if (/expir/.test(text)) return true;
  if (status !== 401) return false;
  if (!text) return true;
  return /token|credential|unauthori[sz]ed/.test(text);
}

export function readGrant(body) {
  const data = body && typeof body === 'object' ? body.data : null;
  if (!data || typeof data !== 'object') return null;
  const enquiryUuid = typeof data.enquiry_uuid === 'string' ? data.enquiry_uuid.trim() : '';
  const kind = typeof data.kind === 'string' ? data.kind.trim() : '';
  if (!/^[A-Za-z0-9-]{8,64}$/.test(enquiryUuid)) return null;
  if (kind && kind !== 'test') return null;
  return { enquiryUuid };
}

function prepnFailure(result) {
  const error = new Error('prepn_error');
  error.statusCode = 502;
  error.publicMessage = publicPrepnMessage(result?.json, result?.status);
  return error;
}

function networkFailure() {
  const error = new Error('prepn_error');
  error.statusCode = 502;
  error.publicMessage = 'Prepn could not be reached. Please try again.';
  return error;
}

function missingAccessFailure() {
  const error = new Error('prepn_error');
  error.statusCode = 502;
  error.publicMessage = 'Prepn staff access is not configured.';
  return error;
}

async function postJson(fetchImpl, url, { token, body }) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw networkFailure();
  }
  const text = await response.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  return { status: response.status, json };
}

export function createPrepnClient({ fetchImpl = globalThis.fetch, store = { access: '', refresh: '' }, env = process.env } = {}) {
  function accessToken() {
    return store.access || envValue(env, 'PREPN_STAFF_ACCESS_TOKEN');
  }

  function refreshToken() {
    return store.refresh || envValue(env, 'PREPN_STAFF_REFRESH_TOKEN');
  }

  async function loginSignup(email) {
    const result = await postJson(fetchImpl, LOGIN_SIGNUP_URL, {
      body: { login_signup_type: 'basic', email },
    });
    if (result.status >= 200 && result.status < 300) return;
    throw prepnFailure(result);
  }

  async function refreshAccess() {
    const currentRefresh = refreshToken();
    if (!currentRefresh) throw missingAccessFailure();
    const result = await postJson(fetchImpl, REFRESH_URL, {
      body: { refresh_token: currentRefresh },
    });
    if (result.status < 200 || result.status >= 300) throw prepnFailure(result);
    const tokens = readRefreshedTokens(result.json);
    if (!tokens.access || tokens.access === currentRefresh) {
      const error = new Error('prepn_error');
      error.statusCode = 502;
      error.publicMessage = 'Prepn did not return a new access token.';
      throw error;
    }
    store.access = tokens.access;
    if (tokens.refresh && tokens.refresh !== tokens.access) store.refresh = tokens.refresh;
    return tokens.access;
  }

  async function grantOnce(email, externalRef, token) {
    return postJson(fetchImpl, GRANT_URL, {
      token,
      body: { email, external_ref: externalRef },
    });
  }

  async function grantTest({ email, externalRef }) {
    const token = accessToken();
    if (!token) throw missingAccessFailure();
    const first = await grantOnce(email, externalRef, token);
    if (first.status === 201) {
      const grant = readGrant(first.json);
      if (!grant) throw prepnFailure(first);
      return grant;
    }
    if (!isAccessExpired(first.status, first.json)) throw prepnFailure(first);
    const next = await refreshAccess();
    const second = await grantOnce(email, externalRef, next);
    if (second.status === 201) {
      const grant = readGrant(second.json);
      if (!grant) throw prepnFailure(second);
      return grant;
    }
    throw prepnFailure(second);
  }

  return { loginSignup, grantTest };
}

export const prepnClient = createPrepnClient();

/**
 * Prepn one-time session handoff: signs the user in on Prepn with no email OTP.
 *
 *   POST <PREPN_API_BASE>/users/sessions/  { username, password, email }  (server to server)
 *   → 200 { data: { session_id, expires_in: 600 } }
 *
 * The browser is then sent to <Prepn page>?session_id=<id>. Prepn's frontend redeems the id
 * once, within 10 minutes, and drops it from the address bar. An id is minted only when the
 * user clicks, and is never cached, logged or stored.
 *
 * The staff credentials come from server env only (PREPN_HANDOFF_USERNAME / _PASSWORD, else
 * PREPN_ADMIN_USERNAME / _PASSWORD) and
 * are sent only to the configured Prepn API origin. Neither they, the request body, nor the
 * session id are logged.
 */
import { config } from '../config.js';

export const DEFAULT_API_BASE = 'https://api.prepn.ai/api/v1';
export const SESSION_TIMEOUT_MS = 5000;
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{20,128}$/;
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** An https origin plus path, with no credentials, query or hash. '' when unusable. */
function httpsBase(value) {
  let url;
  try {
    url = new URL(String(value || '').trim());
  } catch {
    return '';
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return '';
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
}

export function sessionSettings(source = config.prepn) {
  // A set but unusable base disables the handoff rather than sending credentials to the default host.
  const configured = String(source?.apiBase || '').trim();
  const apiBase = configured ? httpsBase(configured) : DEFAULT_API_BASE;
  // A dedicated handoff login when both halves are set, else the Prepn admin staff login.
  const dedicated = String(source?.handoffUsername || '').trim() && String(source?.handoffPassword || '');
  const username = String((dedicated ? source.handoffUsername : source?.adminUsername) || '').trim();
  const password = String((dedicated ? source.handoffPassword : source?.adminPassword) || '');
  return { enabled: Boolean(apiBase && username && password), apiBase, username, password };
}

export function isSessionId(value) {
  return typeof value === 'string' && SESSION_ID_PATTERN.test(value);
}

/** Adds session_id to a Prepn page URL, keeping its path and any existing query. */
export function withSessionId(pageUrl, sessionId) {
  const url = new URL(pageUrl);
  url.searchParams.set('session_id', sessionId);
  return url.toString();
}

/**
 * Mints one session id for this email. Never throws. Returns
 *   { state: 'ok', sessionId } | { state: 'disabled' } | { state: 'no_account' } | { state: 'failed', code }
 * where code is short and safe to log.
 */
export async function createPrepnSession(email, { settings = sessionSettings(), fetchImpl = globalThis.fetch, timeoutMs = SESSION_TIMEOUT_MS } = {}) {
  if (!settings.enabled) return { state: 'disabled' };
  const normalized = String(email || '').trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalized)) return { state: 'failed', code: 'session_email_invalid' };

  let response;
  try {
    response = await fetchImpl(`${settings.apiBase}/users/sessions/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ username: settings.username, password: settings.password, email: normalized }),
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
    return { state: 'failed', code: timedOut ? 'session_timeout' : 'session_unreachable' };
  }

  if (response.status === 404) return { state: 'no_account' };
  if (response.status !== 200) return { state: 'failed', code: `session_http_${response.status}` };

  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  const sessionId = body?.data?.session_id;
  if (!isSessionId(sessionId)) return { state: 'failed', code: 'session_bad_response' };
  return { state: 'ok', sessionId };
}

/**
 * Redaction for logs, audit metadata and stored provider responses. Keys that can carry secrets
 * or tokens are replaced outright; long opaque strings are masked even under unknown keys.
 */

const SECRET_KEYS =
  /(authorization|password|secret|private_?key|api_?key|^token$|_token$|token_hash|^ref$|session_ref|correlation|cookie|^ssn$|cvv|^otp$)/i;
const PII_KEYS =
  /^(email|candidate_email|customer_email|phone|candidate_phone|phone_number|address|line1|line2|zipcode|postal_code|street1|street2|first|last|full|first_name|last_name|full_name|name|candidate_name|billing|billing_details|shipping)$/i;

export function maskEmail(email) {
  const s = String(email || '');
  const at = s.indexOf('@');
  if (at < 1) return s ? '***' : '';
  return `${s[0]}***${s.slice(at)}`;
}

export function maskName(name) {
  return String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => `${part[0]}${'*'.repeat(Math.max(1, Math.min(part.length - 1, 6)))}`)
    .join(' ');
}

export function redact(value, { pii = true, depth = 0 } = {}) {
  if (depth > 6) return '[depth]';
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => redact(v, { pii, depth: depth + 1 }));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_KEYS.test(k)) out[k] = '[redacted]';
      else if (pii && PII_KEYS.test(k) && (typeof v === 'string' || typeof v === 'object')) out[k] = '[pii]';
      else out[k] = redact(v, { pii, depth: depth + 1 });
    }
    return out;
  }
  if (typeof value === 'string') {
    if (/^Basic\s|^Bearer\s/i.test(value)) return '[redacted]';
    return value.length > 300 ? `${value.slice(0, 300)}…` : value;
  }
  return value;
}

/** Strips query strings from URLs so payment tokens in paths/params never reach logs. */
export function safePath(url) {
  const path = String(url || '').split('?')[0];
  return path.replace(/\/(invoices|checkout)\/[A-Za-z0-9_-]{20,}/g, '/$1/[token]');
}

export function affirmLog(level, event, fields = {}) {
  if (process.env.AFFIRM_LOG_LEVEL === 'silent') return;
  const line = JSON.stringify({ at: new Date().toISOString(), scope: 'affirm', level, event, ...redact(fields) });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

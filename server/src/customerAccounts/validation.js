/**
 * Phone rules match `normalizeWhatsApp` in the frontend (surely-placed-fe/src/lib/bookCall.ts)
 * once a country code is included. The Dubai form submits that combined E.164 number, and this
 * account form collects the same value in one field.
 */
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_DIGITS = /^[1-9]\d{7,14}$/;

export function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase();
}

export function isValidAccountEmail(value) {
  return value.length > 0 && value.length <= 320 && EMAIL_PATTERN.test(value);
}

/** @returns {string | null} E.164, or null when the number is not acceptable. */
export function normalizeAccountPhone(raw) {
  let value = String(raw ?? '').trim();
  if (!value) return null;
  if (value.startsWith('00')) value = `+${value.slice(2)}`;

  if (!value.startsWith('+')) return null;
  const digits = value.replace(/\D/g, '');
  if (!PHONE_DIGITS.test(digits)) return null;
  return `+${digits}`;
}

function optionalProfile(value) {
  if (value === undefined) return undefined;
  const text = String(value ?? '').trim();
  if (!text) return null;
  return text.slice(0, 255);
}

/**
 * @param {unknown} body
 * @returns {{ ok: true, value: { fullName: string, email: string, phone: string, password: string, token: string, city: string | null | undefined, role: string | null | undefined, experience: string | null | undefined } } | { ok: false }}
 */
export function parseSignup(body) {
  const source = body && typeof body === 'object' ? body : {};
  const fullName = String(source.fullName ?? source.full_name ?? '').trim();
  const email = normalizeEmail(source.email);
  const phone = normalizeAccountPhone(source.phone);
  const password = typeof source.password === 'string' ? source.password : '';
  const token = typeof source.token === 'string' ? source.token.trim() : '';

  if (fullName.length < 2 || fullName.length > 255) return { ok: false };
  if (!isValidAccountEmail(email)) return { ok: false };
  if (!phone) return { ok: false };
  if (password.length < 8 || password.length > 128) return { ok: false };

  return {
    ok: true,
    value: {
      fullName,
      email,
      phone,
      password,
      token,
      city: optionalProfile(source.city),
      role: optionalProfile(source.role),
      experience: optionalProfile(source.experience),
    },
  };
}

/**
 * Login failures all look the same, including a malformed email or a short password.
 * @param {unknown} body
 */
export function parseLogin(body) {
  const source = body && typeof body === 'object' ? body : {};
  const email = normalizeEmail(source.email);
  const password = typeof source.password === 'string' ? source.password : '';
  if (!isValidAccountEmail(email) || password.length < 8 || password.length > 128) return null;
  return { email, password };
}

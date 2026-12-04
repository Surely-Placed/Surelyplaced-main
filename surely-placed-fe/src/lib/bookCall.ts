/**
 * Book A Call client for the payments API `POST /book-call`.
 *
 * Book A Call is a callback request: the visitor picks a window, an advisor confirms the
 * exact time by WhatsApp or email. Nothing here schedules a meeting.
 */

export type CallWindow = "morning" | "afternoon" | "evening" | "any";

export const callWindowOptions: { label: string; value: CallWindow }[] = [
  { label: "Morning (9am to 12pm)", value: "morning" },
  { label: "Afternoon (12pm to 4pm)", value: "afternoon" },
  { label: "Evening (4pm to 8pm)", value: "evening" },
];

export type BookCallRequest = {
  name: string;
  email: string;
  mobile: string;
  timezone: string;
  preferredCallWindow: CallWindow;
  message?: string;
  source: string;
  details?: Record<string, string | number | boolean>;
  smsConsent: boolean;
};

export type BookCallResult = {
  id: number | string;
  status: string;
  acknowledgementEmail: string;
  sheetSync: string;
  replayed: boolean;
};

export type BookCallFieldErrors = Partial<Record<"name" | "email" | "mobile" | "timezone" | "preferred_call_window" | "resume" | "form", string>>;

export class BookCallError extends Error {
  readonly fieldErrors: BookCallFieldErrors;
  readonly status: number;
  /** True when the same request can safely be retried (same idempotency key, no duplicate). */
  readonly retryable: boolean;

  constructor(message: string, { fieldErrors = {}, status = 0, retryable = false }: { fieldErrors?: BookCallFieldErrors; status?: number; retryable?: boolean } = {}) {
    super(message);
    this.name = "BookCallError";
    this.fieldErrors = fieldErrors;
    this.status = status;
    this.retryable = retryable;
  }
}

export const SMS_DISCLOSURE_VERSION = "sms_v1";
const REQUEST_TIMEOUT_MS = 45_000;
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function isValidEmail(value: string): boolean {
  const v = value.trim();
  return v.length <= 255 && EMAIL_PATTERN.test(v);
}

/**
 * Normalizes a WhatsApp number to E.164 (`+<country code><number>`), keeping the country code.
 * With `countryCode` (e.g. "+44") the number may be entered without it; a leading trunk 0 is dropped.
 * Without it the number must start with "+" or "00". Returns null when it can't be normalized.
 */
export function normalizeWhatsApp(raw: string, countryCode?: string): string | null {
  let value = String(raw || "").trim();
  if (!value) return null;
  if (value.startsWith("00")) value = "+" + value.slice(2);

  let digits: string;
  if (value.startsWith("+")) {
    digits = value.replace(/\D/g, "");
  } else if (countryCode) {
    const cc = countryCode.replace(/\D/g, "");
    if (!cc) return null;
    digits = cc + value.replace(/\D/g, "").replace(/^0+/, "");
  } else {
    return null;
  }

  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  return "+" + digits;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** The visitor's IANA timezone, or a fixed `UTC±hh:mm` label when the browser doesn't expose one. */
export function detectTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) return tz;
  } catch {}
  const offset = -new Date().getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "-";
  const abs = Math.abs(offset);
  return `UTC${sign}${pad2(Math.floor(abs / 60))}:${pad2(abs % 60)}`;
}

/** Legacy IANA ids that name the same zone as a canonical one (so a dropdown doesn't list India twice). */
const IANA_ALIAS: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Rangoon": "Asia/Yangon",
  "America/Indianapolis": "America/Indiana/Indianapolis",
  "US/Eastern": "America/New_York",
  "US/Central": "America/Chicago",
  "US/Mountain": "America/Denver",
  "US/Pacific": "America/Los_Angeles",
};

/** Map a legacy zone id onto the canonical id when we know it. The original string is returned otherwise. */
export function canonicalTimeZone(timeZone: string): string {
  const trimmed = timeZone.trim();
  return IANA_ALIAS[trimmed] || trimmed;
}

/**
 * Human name for an IANA zone, e.g. "Asia/Calcutta" → "India Standard Time".
 * Display only: keep sending the IANA id in form payloads.
 */
export function friendlyTimeZoneName(timeZone: string): string {
  const zone = canonicalTimeZone(timeZone);
  const read = (z: string) => {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: z, timeZoneName: "long" }).formatToParts(new Date());
    return parts.find((p) => p.type === "timeZoneName")?.value || "";
  };
  try {
    const name = read(zone) || (zone !== timeZone.trim() ? read(timeZone.trim()) : "");
    if (name && !name.includes("/")) return name;
  } catch {
    /* Unknown zone: fall through to the raw id. */
  }
  return timeZone;
}

export function createIdempotencyKey(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.randomUUID === "function") return `book-call-${c.randomUUID()}`;
  return `book-call-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** Client-side checks mirroring the server, so most mistakes are caught before a request. */
export function validateBookCall(req: Partial<BookCallRequest>): BookCallFieldErrors {
  const errors: BookCallFieldErrors = {};
  if (String(req.name || "").trim().length < 2) errors.name = "Enter your full name";
  if (!isValidEmail(String(req.email || ""))) errors.email = "Enter a valid email address";
  if (!req.mobile || !normalizeWhatsApp(req.mobile)) errors.mobile = "Include your country code, e.g. +1 555 000 0000";
  if (!req.preferredCallWindow) errors.preferred_call_window = "Choose the best time to call";
  if (!String(req.timezone || "").trim()) errors.timezone = "Choose your timezone";
  return errors;
}

/** The JSON body sent to `POST /book-call`. */
export function buildBookCallPayload(req: BookCallRequest) {
  const mobile = normalizeWhatsApp(req.mobile) ?? req.mobile.trim();
  const consentSource = req.source || "/book-a-call";
  return {
    request_type: "callback" as const,
    name: req.name.trim(),
    email: req.email.trim(),
    mobile,
    timezone: req.timezone,
    preferred_call_window: req.preferredCallWindow,
    query: (req.message || "").trim(),
    source: consentSource,
    details: req.details ?? {},
    sms_consent: req.smsConsent === true,
    sms_consent_source: consentSource,
    sms_consent_disclosure_version: SMS_DISCLOSURE_VERSION,
  };
}

export function apiBaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_PAYMENTS_API_URL || "http://localhost:8080";
  return url.replace(/\/$/, "");
}

function toFieldErrors(raw: unknown): BookCallFieldErrors {
  if (!raw || typeof raw !== "object") return {};
  const out: BookCallFieldErrors = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value !== "string") continue;
    const k = key === "preferred_datetime" ? "preferred_call_window" : key;
    (out as Record<string, string>)[k] = value;
  }
  return out;
}

/**
 * Sends the request. The same `idempotencyKey` must be reused for retries of the same request;
 * the server then returns the original result instead of creating a second entry.
 */
export async function submitBookCall(
  req: BookCallRequest,
  { idempotencyKey, resume, fetchImpl = fetch }: { idempotencyKey: string; resume?: File | null; fetchImpl?: typeof fetch },
): Promise<BookCallResult> {
  const payload = buildBookCallPayload(req);
  let body: BodyInit;
  const headers: Record<string, string> = { "Idempotency-Key": idempotencyKey };
  if (resume) {
    const form = new FormData();
    for (const [key, value] of Object.entries(payload)) {
      form.append(key, typeof value === "object" ? JSON.stringify(value) : String(value));
    }
    form.append("resume", resume);
    body = form;
  } else {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(payload);
  }

  let response: Response;
  try {
    response = await fetchImpl(`${apiBaseUrl()}/book-call`, {
      method: "POST",
      headers,
      body,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    const timedOut = err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError");
    throw new BookCallError(
      timedOut
        ? "This is taking longer than expected. Please try again; your request won't be sent twice."
        : "We couldn't reach our servers. Check your connection and try again.",
      { retryable: true },
    );
  }

  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const fieldErrors = toFieldErrors(data.errors);
    if (response.status === 400 || response.status === 422) {
      throw new BookCallError(String(data.detail || "Please check the highlighted fields."), { fieldErrors, status: response.status });
    }
    if (response.status === 429) {
      throw new BookCallError("Too many attempts. Please wait a minute and try again.", { status: 429, retryable: true });
    }
    throw new BookCallError("Something went wrong on our side and your request was not saved. Please try again.", {
      status: response.status,
      retryable: true,
    });
  }

  return {
    id: data.id as number | string,
    status: String(data.status || "received"),
    acknowledgementEmail: String(data.acknowledgement_email || ""),
    sheetSync: String(data.sheet_sync || ""),
    replayed: data.replayed === true,
  };
}

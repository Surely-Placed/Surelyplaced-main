import { isValidEmail, normalizeWhatsApp } from "@/lib/bookCall";

export type AccountPrefill = {
  fullName: string;
  email: string;
  phone: string;
  city: string;
  role: string;
  experience: string;
};

export type SignupInput = {
  token?: string;
  fullName: string;
  email: string;
  phone: string;
  password: string;
  city?: string;
  role?: string;
  experience?: string;
};

export type AccountCallResult =
  // accountProof: short-lived server proof of the account email, sent on to the Prepn handoff. "" when absent.
  | { ok: true; message: string; accountProof: string }
  | { ok: false; reason: "account_exists" | "invalid_credentials" | "generic" };

const FALLBACK_MESSAGE = "Working ! Will provide dashboard later";

function apiBase(): string {
  return (process.env.NEXT_PUBLIC_PAYMENTS_API_URL || "http://localhost:8080").replace(/\/$/, "");
}

function readMessage(body: unknown): string {
  if (!body || typeof body !== "object" || !("message" in body)) return "";
  return typeof body.message === "string" ? body.message : "";
}

function readError(body: unknown): string {
  if (!body || typeof body !== "object" || !("error" in body)) return "";
  return typeof body.error === "string" ? body.error : "";
}

function readString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  return typeof value === "string" ? value.trim() : "";
}

function readPrefill(body: unknown): AccountPrefill | null {
  if (!body || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;
  const fullName = readString(record, "fullName");
  const email = readString(record, "email");
  if (!fullName || !email) return null;
  return {
    fullName,
    email,
    phone: readString(record, "phone"),
    city: readString(record, "city"),
    role: readString(record, "role"),
    experience: readString(record, "experience"),
  };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function resultFromResponse(response: Response, body: unknown, okStatus: number): AccountCallResult {
  if (response.status === okStatus) {
    const proof = body && typeof body === "object" ? (body as { accountProof?: unknown }).accountProof : "";
    return { ok: true, message: readMessage(body) || FALLBACK_MESSAGE, accountProof: typeof proof === "string" ? proof : "" };
  }
  const error = readError(body);
  if (response.status === 409 && error === "account_exists") return { ok: false, reason: "account_exists" };
  if (response.status === 401 && error === "invalid_credentials") return { ok: false, reason: "invalid_credentials" };
  return { ok: false, reason: "generic" };
}

async function postAccount(path: string, payload: SignupInput | { email: string; password: string }, okStatus: number): Promise<AccountCallResult> {
  let response: Response;
  try {
    response = await fetch(`${apiBase()}/api/customer-accounts/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return { ok: false, reason: "generic" };
  }
  return resultFromResponse(response, await readJson(response), okStatus);
}

/** Server-side lookup. An invalid token is an empty prefill, not a failed page. */
export async function loadAccountPrefill(token: string | undefined): Promise<AccountPrefill | null> {
  const value = token?.trim();
  if (!value) return null;
  let response: Response;
  try {
    response = await fetch(`${apiBase()}/api/customer-accounts/prefill?token=${encodeURIComponent(value)}`, { cache: "no-store" });
  } catch {
    console.error("Customer account prefill failed");
    return null;
  }
  if (response.status === 401) return null;
  if (!response.ok) {
    console.error(`Customer account prefill failed with status ${response.status}`);
    return null;
  }
  try {
    return readPrefill(await response.json());
  } catch {
    console.error("Customer account prefill returned invalid JSON");
    return null;
  }
}

export function signupCustomerAccount(input: SignupInput): Promise<AccountCallResult> {
  const phone = normalizeWhatsApp(input.phone);
  const payload: SignupInput = {
    fullName: input.fullName.trim(),
    email: input.email.trim(),
    phone: phone || input.phone.trim(),
    password: input.password,
  };
  const token = input.token?.trim();
  if (token) payload.token = token;
  if (input.city !== undefined) payload.city = input.city;
  if (input.role !== undefined) payload.role = input.role;
  if (input.experience !== undefined) payload.experience = input.experience;
  return postAccount("signup", payload, 201);
}

export function loginCustomerAccount(input: { email: string; password: string }): Promise<AccountCallResult> {
  return postAccount("login", { email: input.email.trim(), password: input.password }, 200);
}

export function accountEmailOk(value: string): boolean {
  return isValidEmail(value);
}

export function accountPhoneOk(value: string): boolean {
  return !!normalizeWhatsApp(value);
}

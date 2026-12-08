/** Prepn's test list. A redirect is accepted only when it is this page. */
export const PREPN_TESTS_URL = "https://prepn.ai/tests";

// Query params the server may add: the one-time sign-in id, or the signed email prefill.
const SESSION_ID = /^[A-Za-z0-9_-]{20,128}$/;
const PREFILL_PARAMS = new Set(["ref", "login_hint", "sp_ts", "sp_sig"]);

/** The redirect when it is Prepn's test page, bare or with only the params above. Else "". */
export function prepnTestsRedirect(body: unknown): string {
  if (!body || typeof body !== "object" || !("redirectUrl" in body)) return "";
  const raw = (body as { redirectUrl?: unknown }).redirectUrl;
  if (typeof raw !== "string") return "";
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return "";
  }
  if (`${url.origin}${url.pathname}` !== PREPN_TESTS_URL || url.hash || url.username || url.password) return "";
  for (const [key, value] of url.searchParams) {
    if (key === "session_id" ? !SESSION_ID.test(value) : !PREFILL_PARAMS.has(key)) return "";
  }
  if (url.searchParams.getAll("session_id").length > 1) return "";
  return url.toString();
}

export type PrepnHandoffResult =
  | { kind: "redirect"; url: string }
  | { kind: "skipped" }
  | { kind: "failed"; reason: "payment_pending" | "busy" | "review" | "login" | "generic" };

function apiBase(): string {
  return (process.env.NEXT_PUBLIC_PAYMENTS_API_URL || "http://localhost:8080").replace(/\/$/, "");
}

export function readHandoff(status: number, body: unknown): PrepnHandoffResult {
  if (status === 200) {
    const url = prepnTestsRedirect(body);
    if (url) return { kind: "redirect", url };
    if (body && typeof body === "object" && (body as { skipped?: unknown }).skipped === true) return { kind: "skipped" };
    return { kind: "failed", reason: "generic" };
  }
  const error = body && typeof body === "object" ? (body as { error?: unknown }).error : "";
  if (status === 409 && error === "payment_pending") return { kind: "failed", reason: "payment_pending" };
  if (status === 503 && error === "prepn_busy") return { kind: "failed", reason: "busy" };
  if (status === 502 && error === "prepn_review") return { kind: "failed", reason: "review" };
  if (status === 401 && error === "login_required") return { kind: "failed", reason: "login" };
  return { kind: "failed", reason: "generic" };
}

/**
 * Asks the SurelyPlaced server to set up the paid Prepn test. The browser never calls Prepn.
 * The server answers with Prepn's test page once the test exists. accountProof (from signup or
 * login) makes the server grant the test to, and sign in, the account email.
 */
export async function openPrepnTest(input: { token: string; orderId?: string; accountProof?: string }): Promise<PrepnHandoffResult> {
  const payload: { token: string; orderId?: string; accountProof?: string } = { token: input.token.trim() };
  if (input.orderId) payload.orderId = input.orderId;
  if (input.accountProof) payload.accountProof = input.accountProof;
  let response: Response;
  try {
    response = await fetch(`${apiBase()}/api/scholarship/prepn-handoff`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return { kind: "failed", reason: "generic" };
  }
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  return readHandoff(response.status, body);
}

/** Prepn's test list. A redirect is accepted only when it is exactly this URL. */
export const PREPN_TESTS_URL = "https://prepn.ai/tests";

export function prepnTestsRedirect(body: unknown): string {
  if (!body || typeof body !== "object" || !("redirectUrl" in body)) return "";
  return (body as { redirectUrl?: unknown }).redirectUrl === PREPN_TESTS_URL ? PREPN_TESTS_URL : "";
}

export type PrepnHandoffResult =
  | { kind: "redirect"; url: string }
  | { kind: "skipped" }
  | { kind: "failed"; reason: "payment_pending" | "busy" | "review" | "generic" };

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
  return { kind: "failed", reason: "generic" };
}

/**
 * Asks the SurelyPlaced server to set up the paid Prepn test. The browser never calls Prepn.
 * The server answers with Prepn's test page once the test exists.
 */
export async function openPrepnTest(input: { token: string; orderId?: string }): Promise<PrepnHandoffResult> {
  const payload: { token: string; orderId?: string } = { token: input.token.trim() };
  if (input.orderId) payload.orderId = input.orderId;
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

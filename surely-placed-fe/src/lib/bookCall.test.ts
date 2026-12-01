import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BookCallError, buildBookCallPayload, normalizeWhatsApp, submitBookCall, validateBookCall, type BookCallRequest } from "./bookCall.ts";

const request: BookCallRequest = {
  name: "  Asha Rao ",
  email: " asha@example.com ",
  mobile: "+971 50 123 4567",
  timezone: "Asia/Dubai",
  preferredCallWindow: "evening",
  message: " Visa questions ",
  source: "/",
  smsConsent: false,
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("normalizeWhatsApp", () => {
  it("keeps the country code and strips formatting", () => {
    assert.equal(normalizeWhatsApp("+1 (332) 234-0367"), "+13322340367");
    assert.equal(normalizeWhatsApp("0044 7700 900123"), "+447700900123");
  });

  it("applies a separately chosen country code and drops a trunk zero", () => {
    assert.equal(normalizeWhatsApp("07700 900123", "+44"), "+447700900123");
    assert.equal(normalizeWhatsApp("98765 43210", "+91"), "+919876543210");
  });

  it("rejects numbers without a country code or with an invalid length", () => {
    assert.equal(normalizeWhatsApp("9876543210"), null);
    assert.equal(normalizeWhatsApp("+12345"), null);
    assert.equal(normalizeWhatsApp("+1234567890123456"), null);
    assert.equal(normalizeWhatsApp(""), null);
  });
});

describe("validateBookCall", () => {
  it("accepts a complete request", () => {
    assert.deepEqual(validateBookCall(request), {});
  });

  it("flags every missing or invalid field", () => {
    const errors = validateBookCall({ name: "A", email: "nope", mobile: "12345", timezone: "", smsConsent: false, source: "/" });
    assert.deepEqual(Object.keys(errors).sort(), ["email", "mobile", "name", "preferred_call_window", "timezone"]);
  });
});

describe("buildBookCallPayload", () => {
  it("maps the form to the /book-call callback contract without any meeting fields", () => {
    const payload = buildBookCallPayload(request);
    assert.deepEqual(payload, {
      request_type: "callback",
      name: "Asha Rao",
      email: "asha@example.com",
      mobile: "+971501234567",
      timezone: "Asia/Dubai",
      preferred_call_window: "evening",
      query: "Visa questions",
      source: "/",
      details: {},
      sms_consent: false,
      sms_consent_source: "/",
      sms_consent_disclosure_version: "sms_v1",
    });
    assert.ok(!("preferred_datetime" in payload));
  });

  it("only records SMS consent when it was explicitly ticked", () => {
    assert.equal(buildBookCallPayload({ ...request, smsConsent: true }).sms_consent, true);
  });
});

describe("submitBookCall", () => {
  it("posts JSON with the idempotency key and returns the backend status", async () => {
    let seen: { url: string; init: RequestInit } | undefined;
    const fetchImpl = (async (url: string, init: RequestInit) => {
      seen = { url, init };
      return jsonResponse(201, { id: 7, status: "received", acknowledgement_email: "sent", sheet_sync: "synced", replayed: false });
    }) as unknown as typeof fetch;

    const result = await submitBookCall(request, { idempotencyKey: "key-1", fetchImpl });

    assert.ok(seen);
    assert.match(seen.url, /\/book-call$/);
    assert.equal(seen.init.method, "POST");
    const headers = seen.init.headers as Record<string, string>;
    assert.equal(headers["Idempotency-Key"], "key-1");
    assert.equal(headers["Content-Type"], "application/json");
    assert.equal(JSON.parse(String(seen.init.body)).preferred_call_window, "evening");
    assert.deepEqual(result, { id: 7, status: "received", acknowledgementEmail: "sent", sheetSync: "synced", replayed: false });
  });

  it("sends multipart with the resume when a file is attached", async () => {
    let body: unknown;
    const fetchImpl = (async (_url: string, init: RequestInit) => {
      body = init.body;
      return jsonResponse(201, { id: 8, status: "received", acknowledgement_email: "sent", sheet_sync: "synced" });
    }) as unknown as typeof fetch;
    const resume = new File(["%PDF-1.4"], "cv.pdf", { type: "application/pdf" });

    await submitBookCall({ ...request, details: { City: "Pune" } }, { idempotencyKey: "key-2", resume, fetchImpl });

    assert.ok(body instanceof FormData);
    assert.equal(body.get("details"), JSON.stringify({ City: "Pune" }));
    assert.equal((body.get("resume") as File).name, "cv.pdf");
  });

  it("surfaces field errors from a 400 response", async () => {
    const fetchImpl = (async () =>
      jsonResponse(400, { detail: "Please enter a valid email address", errors: { email: "Please enter a valid email address" } })) as unknown as typeof fetch;

    await assert.rejects(submitBookCall(request, { idempotencyKey: "k", fetchImpl }), (err: unknown) => {
      assert.ok(err instanceof BookCallError);
      assert.equal(err.status, 400);
      assert.equal(err.retryable, false);
      assert.equal(err.fieldErrors.email, "Please enter a valid email address");
      return true;
    });
  });

  it("reports server and network failures as retryable without claiming success", async () => {
    const serverError = (async () => jsonResponse(500, { error: "boom" })) as unknown as typeof fetch;
    await assert.rejects(submitBookCall(request, { idempotencyKey: "k", fetchImpl: serverError }), (err: unknown) => {
      assert.ok(err instanceof BookCallError && err.retryable && err.status === 500);
      assert.match(err.message, /not saved/);
      return true;
    });

    const offline = (async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    await assert.rejects(submitBookCall(request, { idempotencyKey: "k", fetchImpl: offline }), (err: unknown) => {
      assert.ok(err instanceof BookCallError && err.retryable);
      assert.match(err.message, /couldn't reach/);
      return true;
    });
  });
});

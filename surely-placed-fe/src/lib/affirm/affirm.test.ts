import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, it } from "node:test";
import {
  AFFIRM_SDK_URLS,
  AffirmRequestError,
  affirmApi,
  createRequestKey,
  formatUsd,
  guestPayload,
  isOfficialSdkUrl,
  isSessionRef,
  statusCopy,
  validateGuest,
  type GuestDetails,
  type PaymentStatus,
} from "./api.ts";

const guest: GuestDetails = { first_name: " Asha ", last_name: " Rao ", email: " asha@example.com ", phone: "", terms_accepted: true };
const realFetch = globalThis.fetch;

type Call = { url: string; init: RequestInit };
function stubFetch(status: number, body: unknown): Call[] {
  const calls: Call[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  return calls;
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("guest checkout payload", () => {
  it("trims fields and never carries an amount, price or currency", () => {
    const body = guestPayload({ ...guest, amount: 1, price: 1, currency: "EUR" } as unknown as GuestDetails);
    assert.deepEqual(body, { first_name: "Asha", last_name: "Rao", email: "asha@example.com", terms_accepted: true });
  });

  it("includes the phone only when provided", () => {
    assert.equal(guestPayload({ ...guest, phone: " (415) 555-2671 " }).phone, "(415) 555-2671");
  });

  it("validates required fields, email, US phone and terms", () => {
    assert.deepEqual(validateGuest(guest), {});
    const errors = validateGuest({ first_name: "", last_name: " ", email: "nope", phone: "12", terms_accepted: false });
    assert.deepEqual(Object.keys(errors).sort(), ["email", "first_name", "last_name", "phone", "terms_accepted"]);
    assert.deepEqual(validateGuest({ ...guest, phone: "+1 415 555 2671" }), {});
    assert.ok(validateGuest({ ...guest, phone: "+44 20 7946 0958" }).phone);
  });
});

describe("helpers", () => {
  it("formats cents as USD", () => {
    assert.equal(formatUsd(125000), "$1,250.00");
    assert.equal(formatUsd(5), "$0.05");
  });

  it("creates unique, well-formed request keys", () => {
    const a = createRequestKey();
    const b = createRequestKey();
    assert.notEqual(a, b);
    assert.match(a, /^affirm-[A-Za-z0-9-]{16,}$/);
  });

  it("only accepts the official Affirm SDK URLs", () => {
    for (const url of AFFIRM_SDK_URLS) assert.equal(isOfficialSdkUrl(url), true);
    assert.equal(isOfficialSdkUrl("https://cdn1.affirm.com.evil.test/js/v2/affirm.js"), false);
    assert.equal(isOfficialSdkUrl("http://cdn1.affirm.com/js/v2/affirm.js"), false);
  });

  it("recognises session references", () => {
    assert.equal(isSessionRef("a".repeat(43)), true);
    assert.equal(isSessionRef("short"), false);
    assert.equal(isSessionRef("a".repeat(40) + "<x>"), false);
    assert.equal(isSessionRef(null), false);
  });

  it("has customer copy for every payment status", () => {
    const statuses: PaymentStatus[] = ["PAID", "REFUNDED", "CANCELLED", "EXPIRED", "VERIFICATION_REQUIRED", "AWAITING_CAPTURE", "PROCESSING", "CHECKOUT_CANCELLED", "FAILED", "UNPAID"];
    for (const s of statuses) assert.ok(statusCopy[s]?.title && statusCopy[s]?.body, s);
    assert.match(statusCopy.FAILED.body, /no payment was taken/i);
  });
});

describe("affirmApi", () => {
  it("starts a product checkout with an Idempotency-Key and no credentials or amount", async () => {
    const calls = stubFetch(201, { session_ref: "r".repeat(43) });
    await affirmApi.startProductCheckout("career-coaching", guest, "affirm-key-1234567890");
    const [{ url, init }] = calls;
    assert.match(url, /\/api\/affirm\/products\/career-coaching\/checkout$/);
    assert.equal(init.method, "POST");
    assert.equal(init.credentials, "omit");
    assert.equal((init.headers as Record<string, string>)["Idempotency-Key"], "affirm-key-1234567890");
    const body = JSON.parse(String(init.body));
    assert.equal("amount" in body || "amount_cents" in body || "total" in body, false);
  });

  it("confirms with only the session reference and checkout token", async () => {
    const calls = stubFetch(200, { payment_status: "PAID" });
    const result = await affirmApi.confirm("s".repeat(43), "tok_123");
    assert.deepEqual(JSON.parse(String(calls[0].init.body)), { session_ref: "s".repeat(43), checkout_token: "tok_123" });
    assert.equal(result._status, 200);
  });

  it("surfaces 202 while the outcome is still being confirmed", async () => {
    stubFetch(202, { payment_status: "PROCESSING" });
    const result = await affirmApi.confirm("s".repeat(43), "tok_123");
    assert.equal(result._status, 202);
    assert.equal(result.payment_status, "PROCESSING");
  });

  it("maps API errors to AffirmRequestError with details", async () => {
    stubFetch(400, { error: "Check the highlighted fields.", code: "validation_failed", details: { email: "Enter a valid email address" } });
    await assert.rejects(affirmApi.startProductCheckout("x", guest, "affirm-key-1234567890"), (err: unknown) => {
      assert.ok(err instanceof AffirmRequestError);
      assert.equal(err.status, 400);
      assert.equal(err.code, "validation_failed");
      assert.equal(err.details?.email, "Enter a valid email address");
      assert.equal(err.retryable, false);
      return true;
    });
  });

  it("treats network failures and 5xx as retryable", async () => {
    globalThis.fetch = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    await assert.rejects(affirmApi.status("s".repeat(43)), (err: unknown) => err instanceof AffirmRequestError && err.retryable && err.code === "network_error");
    stubFetch(503, { error: "down" });
    await assert.rejects(affirmApi.products(), (err: unknown) => err instanceof AffirmRequestError && err.retryable);
  });

  it("encodes path parameters", async () => {
    const calls = stubFetch(200, { invoice: {} });
    await affirmApi.invoice("abc/../def");
    assert.match(calls[0].url, /\/invoices\/abc%2F..%2Fdef$/);
  });
});

describe("frontend bundle hygiene", () => {
  function files(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const p = join(dir, name);
      return statSync(p).isDirectory() ? files(p) : /\.(t|j)sx?$/.test(name) ? [p] : [];
    });
  }

  it("never references a private Affirm key or a public env var for it", () => {
    const offenders = files(join(import.meta.dirname, "..", ".."))
      .filter((f) => !f.endsWith("affirm.test.ts"))
      .filter((f) => /AFFIRM_PRIVATE|NEXT_PUBLIC_AFFIRM|private_api_key/i.test(readFileSync(f, "utf8")));
    assert.deepEqual(offenders, []);
  });
});

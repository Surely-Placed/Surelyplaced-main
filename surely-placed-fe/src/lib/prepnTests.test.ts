import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PREPN_TESTS_URL, prepnTestsRedirect, readHandoff } from "./prepnTests.ts";

describe("Prepn tests redirect", () => {
  it("accepts the tests page with a session id or the signed prefill", () => {
    const id = "A".repeat(43);
    const withSession = `${PREPN_TESTS_URL}?session_id=${id}`;
    assert.equal(prepnTestsRedirect({ redirectUrl: withSession }), withSession);
    const prefill = `${PREPN_TESTS_URL}?ref=surelyplaced&login_hint=a%40b.co&sp_ts=1&sp_sig=ab`;
    assert.equal(prepnTestsRedirect({ redirectUrl: prefill }), prefill);
    assert.equal(prepnTestsRedirect({ redirectUrl: `${PREPN_TESTS_URL}?session_id=short` }), "");
    assert.equal(prepnTestsRedirect({ redirectUrl: `${PREPN_TESTS_URL}?session_id=${id}&session_id=${id}` }), "");
    assert.equal(prepnTestsRedirect({ redirectUrl: `${PREPN_TESTS_URL}?session_id=${id}#x` }), "");
    assert.equal(prepnTestsRedirect({ redirectUrl: `https://evil.example/tests?session_id=${id}` }), "");
    assert.equal(prepnTestsRedirect({ redirectUrl: `https://prepn.ai/app?session_id=${id}` }), "");
  });

  it("accepts only the tests page with no other query or token", () => {
    assert.equal(prepnTestsRedirect({ redirectUrl: PREPN_TESTS_URL }), "https://prepn.ai/tests");
    assert.equal(prepnTestsRedirect({ redirectUrl: "https://prepn.ai/tests?token=secret" }), "");
    assert.equal(prepnTestsRedirect({ redirectUrl: "https://prepn.ai/tests#access" }), "");
    assert.equal(prepnTestsRedirect({ redirectUrl: "https://api.prepn.ai/admin/" }), "");
    assert.equal(prepnTestsRedirect({ redirectUrl: "https://example.com" }), "");
    assert.equal(prepnTestsRedirect({ message: "ok" }), "");
  });

  it("maps handoff responses", () => {
    assert.deepEqual(readHandoff(200, { redirectUrl: PREPN_TESTS_URL }), { kind: "redirect", url: PREPN_TESTS_URL });
    assert.deepEqual(readHandoff(200, { redirectUrl: null, skipped: true }), { kind: "skipped" });
    assert.deepEqual(readHandoff(200, { redirectUrl: "https://api.prepn.ai/admin/" }), { kind: "failed", reason: "generic" });
    assert.deepEqual(readHandoff(409, { error: "payment_pending" }), { kind: "failed", reason: "payment_pending" });
    assert.deepEqual(readHandoff(503, { error: "prepn_busy" }), { kind: "failed", reason: "busy" });
    assert.deepEqual(readHandoff(502, { error: "prepn_review" }), { kind: "failed", reason: "review" });
    assert.deepEqual(readHandoff(401, { error: "login_required" }), { kind: "failed", reason: "login" });
    assert.deepEqual(readHandoff(500, null), { kind: "failed", reason: "generic" });
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PREPN_TESTS_URL, prepnTestsRedirect, readHandoff } from "./prepnTests.ts";

describe("Prepn tests redirect", () => {
  it("accepts only the tests page with no query or token", () => {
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
    assert.deepEqual(readHandoff(500, null), { kind: "failed", reason: "generic" });
  });
});

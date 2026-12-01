import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCoachFormData, COACH_COHORTS, CoachSubmitError, newIdempotencyKey, submitCoachApplication, type CoachApplication } from "./coachForm.ts";

const app: CoachApplication = {
  name: " Asha Rao ",
  personalEmail: " asha@example.com ",
  mobile: "+15550000000",
  isCurrentlyWorking: true,
  currentRole: "Staff Engineer",
  company: "Acme",
  yearsExperience: 12,
  workEmail: "asha@acme.com",
  linkedinUrl: "https://linkedin.com/in/asha",
  domainExpertise: " Backend systems ",
  preferredCohort: "swe",
  cv: new File(["%PDF-1.4"], "asha-cv.pdf", { type: "application/pdf" }),
};

const KEY = "0f8b2c4e-1111-4222-8333-944445555666";

function respond(status: number, body: unknown): typeof fetch {
  return (async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })) as typeof fetch;
}

describe("buildCoachFormData", () => {
  it("sends every form field, free-text domain expertise and the selected cohort value", () => {
    const form = buildCoachFormData(app);
    assert.deepEqual(
      [...form.keys()],
      ["name", "personal_email", "mobile", "is_currently_working", "current_role", "company", "years_experience", "work_email", "linkedin_url", "domain_expertise", "preferred_cohort", "cv"],
    );
    assert.equal(form.get("name"), "Asha Rao");
    assert.equal(form.get("domain_expertise"), "Backend systems");
    assert.equal(form.get("preferred_cohort"), "swe");
    assert.equal(form.get("is_currently_working"), "true");
    assert.equal(form.get("years_experience"), "12");
    assert.equal((form.get("cv") as File).name, "asha-cv.pdf");
  });

  it("omits the cohort when none is selected", () => {
    assert.equal(buildCoachFormData({ ...app, preferredCohort: "" }).has("preferred_cohort"), false);
  });

  it("keeps the six original cohort options, labels and values", () => {
    assert.deepEqual(COACH_COHORTS, [
      { label: "Software Engineering", value: "swe" },
      { label: "Data & AI/ML", value: "data" },
      { label: "Cloud & DevOps", value: "cloud" },
      { label: "Product & Program Management", value: "pm" },
      { label: "Design", value: "design" },
      { label: "Aptitude & Communication", value: "comm" },
    ]);
  });
});

describe("newIdempotencyKey", () => {
  it("returns distinct keys the server accepts", () => {
    const a = newIdempotencyKey();
    assert.match(a, /^[A-Za-z0-9_-]{16,128}$/);
    assert.notEqual(a, newIdempotencyKey());
  });
});

describe("submitCoachApplication", () => {
  it("posts multipart data with the Idempotency-Key header and lets the browser set the boundary", async () => {
    let url = "";
    let init: RequestInit | undefined;
    const fetchImpl = (async (input: RequestInfo | URL, options?: RequestInit) => {
      url = String(input);
      init = options;
      return new Response(JSON.stringify({ id: "abc", status: "received" }), { status: 201 });
    }) as typeof fetch;
    const result = await submitCoachApplication(app, { idempotencyKey: KEY, fetchImpl });
    assert.deepEqual(result, { id: "abc" });
    assert.match(url, /\/api\/mentor-applications$/);
    assert.equal((init?.headers as Record<string, string>)["Idempotency-Key"], KEY);
    assert.equal((init?.headers as Record<string, string>)["Content-Type"], undefined);
    assert.ok(init?.body instanceof FormData);
  });

  it("treats a replayed (already sent) submission as success", async () => {
    assert.deepEqual(await submitCoachApplication(app, { idempotencyKey: KEY, fetchImpl: respond(200, { id: "abc", replayed: true }) }), { id: "abc" });
  });

  it("surfaces the server's validation message", async () => {
    await assert.rejects(
      submitCoachApplication(app, { idempotencyKey: KEY, fetchImpl: respond(400, { detail: "Domain expertise is required", code: "validation_failed" }) }),
      (e) => e instanceof CoachSubmitError && e.message === "Domain expertise is required" && !e.keyRejected,
    );
  });

  it("shows the retryable email failure message and keeps the key for the retry", async () => {
    await assert.rejects(
      submitCoachApplication(app, { idempotencyKey: KEY, fetchImpl: respond(503, { detail: "We couldn't send your application right now.", code: "email_failed" }) }),
      (e) => e instanceof CoachSubmitError && /couldn't send/.test(e.message) && e.status === 503 && !e.keyRejected,
    );
  });

  it("asks for a new key when the server saw different data under the same key", async () => {
    await assert.rejects(
      submitCoachApplication(app, { idempotencyKey: KEY, fetchImpl: respond(409, { detail: "Please press Submit again.", code: "idempotency_mismatch" }) }),
      (e) => e instanceof CoachSubmitError && e.keyRejected,
    );
  });

  it("reports in-progress, rate limits, server errors and network failures", async () => {
    await assert.rejects(submitCoachApplication(app, { idempotencyKey: KEY, fetchImpl: respond(409, { detail: "still being sent", code: "in_progress" }) }), /still being sent/);
    await assert.rejects(submitCoachApplication(app, { idempotencyKey: KEY, fetchImpl: respond(429, {}) }), /Too many attempts/);
    await assert.rejects(submitCoachApplication(app, { idempotencyKey: KEY, fetchImpl: respond(500, { detail: "x" }) }), /was not sent/);
    await assert.rejects(submitCoachApplication(app, { idempotencyKey: KEY, fetchImpl: respond(404, "<html>") }), /was not sent/);
    const offline = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    await assert.rejects(submitCoachApplication(app, { idempotencyKey: KEY, fetchImpl: offline }), /couldn't reach our servers/);
  });
});

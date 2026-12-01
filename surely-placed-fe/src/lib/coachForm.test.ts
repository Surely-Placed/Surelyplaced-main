import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCoachFormData, COACH_COHORTS, submitCoachApplication, type CoachApplication } from "./coachForm.ts";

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

describe("buildCoachFormData", () => {
  it("sends free-text domain expertise and the selected cohort value", () => {
    const form = buildCoachFormData(app);
    assert.equal(form.get("name"), "Asha Rao");
    assert.equal(form.get("domain_expertise"), "Backend systems");
    assert.equal(form.get("preferred_cohort"), "swe");
    assert.equal(form.get("mobile"), "+15550000000");
    assert.equal((form.get("cv") as File).name, "asha-cv.pdf");
  });

  it("omits the cohort when none is selected", () => {
    assert.equal(buildCoachFormData({ ...app, preferredCohort: "" }).has("preferred_cohort"), false);
  });

  it("keeps the six original cohort options", () => {
    assert.deepEqual(
      COACH_COHORTS.map((o) => o.value),
      ["swe", "data", "cloud", "pm", "design", "comm"],
    );
  });
});

describe("submitCoachApplication", () => {
  it("posts to /api/mentor-applications", async () => {
    let url = "";
    await submitCoachApplication(app, (async (input: RequestInfo | URL) => {
      url = String(input);
      return new Response(JSON.stringify({ id: "x", status: "received" }), { status: 201 });
    }) as typeof fetch);
    assert.match(url, /\/api\/mentor-applications$/);
  });

  it("surfaces the server's validation message", async () => {
    const fetchImpl = (async () => new Response(JSON.stringify({ detail: "Domain expertise is required" }), { status: 400 })) as typeof fetch;
    await assert.rejects(submitCoachApplication(app, fetchImpl), /Domain expertise is required/);
  });

  it("reports network failures", async () => {
    const fetchImpl = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    await assert.rejects(submitCoachApplication(app, fetchImpl), /couldn't reach our servers/);
  });
});

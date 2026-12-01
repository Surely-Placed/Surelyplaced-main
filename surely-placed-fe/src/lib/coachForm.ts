/** Mentor application client for the Surely Placed API (`NEXT_PUBLIC_PAYMENTS_API_URL`): `POST /api/mentor-applications`. */

export type Option = { label: string; value: string };

/** "Preferred Cohorts to Coach" options; the server validates against the same values. */
export const COACH_COHORTS: Option[] = [
  { label: "Software Engineering", value: "swe" },
  { label: "Data & AI/ML", value: "data" },
  { label: "Cloud & DevOps", value: "cloud" },
  { label: "Product & Program Management", value: "pm" },
  { label: "Design", value: "design" },
  { label: "Aptitude & Communication", value: "comm" },
];

export type CoachApplication = {
  name: string;
  personalEmail: string;
  mobile: string;
  isCurrentlyWorking: boolean;
  currentRole: string;
  company: string;
  yearsExperience: number;
  workEmail: string;
  linkedinUrl: string;
  domainExpertise: string;
  preferredCohort: string;
  cv: File;
};

export class CoachSubmitError extends Error {
  readonly status?: number;
  readonly code?: string;
  /** The server saw different data under the same idempotency key; the caller should use a new key. */
  readonly keyRejected: boolean;

  constructor(message: string, { status, code }: { status?: number; code?: string } = {}) {
    super(message);
    this.name = "CoachSubmitError";
    this.status = status;
    this.code = code;
    this.keyRejected = code === "idempotency_mismatch" || code === "invalid_idempotency_key";
  }
}

const REQUEST_TIMEOUT_MS = 90_000;

function apiBase(): string {
  return (process.env.NEXT_PUBLIC_PAYMENTS_API_URL || "http://localhost:8080").replace(/\/$/, "");
}

/** Key that identifies one submission; reuse it for retries of the same data so the server never saves it twice. */
export function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

/** Builds the multipart body with the field names the server expects. */
export function buildCoachFormData(app: CoachApplication): FormData {
  const form = new FormData();
  form.append("name", app.name.trim());
  form.append("personal_email", app.personalEmail.trim());
  form.append("mobile", app.mobile);
  form.append("is_currently_working", String(app.isCurrentlyWorking));
  form.append("current_role", app.currentRole.trim());
  form.append("company", app.company.trim());
  form.append("years_experience", String(app.yearsExperience));
  form.append("work_email", app.workEmail.trim());
  form.append("linkedin_url", app.linkedinUrl.trim());
  form.append("domain_expertise", app.domainExpertise.trim());
  if (app.preferredCohort) form.append("preferred_cohort", app.preferredCohort);
  form.append("cv", app.cv);
  return form;
}

export async function submitCoachApplication(
  app: CoachApplication,
  { idempotencyKey, fetchImpl = fetch }: { idempotencyKey: string; fetchImpl?: typeof fetch },
): Promise<{ id: string }> {
  let res: Response;
  try {
    res = await fetchImpl(`${apiBase()}/api/mentor-applications`, {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: buildCoachFormData(app),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    const timedOut = err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError");
    throw new CoachSubmitError(
      timedOut
        ? "This is taking longer than expected. Please press Submit again; your application won't be sent twice."
        : "We couldn't reach our servers. Check your connection and press Submit again.",
    );
  }

  const body = (await res.json().catch(() => null)) as { id?: string; detail?: string; code?: string } | null;
  if (res.ok && body?.id) return { id: body.id };

  const code = body?.code;
  if (res.status === 429) {
    throw new CoachSubmitError("Too many attempts. Please wait a minute and try again.", { status: 429, code });
  }
  if (res.status >= 400 && res.status < 500 && body?.detail) {
    throw new CoachSubmitError(body.detail, { status: res.status, code });
  }
  if (res.status === 503 && body?.detail) {
    throw new CoachSubmitError(body.detail, { status: res.status, code });
  }
  throw new CoachSubmitError("Something went wrong and your application was not sent. Please try again.", { status: res.status, code });
}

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

const REQUEST_TIMEOUT_MS = 60_000;

function apiBase(): string {
  return (process.env.NEXT_PUBLIC_PAYMENTS_API_URL || "http://localhost:8080").replace(/\/$/, "");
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

export async function submitCoachApplication(app: CoachApplication, fetchImpl: typeof fetch = fetch): Promise<void> {
  let res: Response;
  try {
    res = await fetchImpl(`${apiBase()}/api/mentor-applications`, {
      method: "POST",
      body: buildCoachFormData(app),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new Error("We couldn't reach our servers. Check your connection and try again.");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { detail?: string } | null;
    if (res.status === 400 && body?.detail) throw new Error(body.detail);
    if (res.status === 429) throw new Error("Too many attempts. Please wait a minute and try again.");
    throw new Error("Something went wrong and your application was not sent. Please try again.");
  }
}

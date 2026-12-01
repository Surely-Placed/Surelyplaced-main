/**
 * Mentor application client for the main API (`NEXT_PUBLIC_API_BASE_URL`): the same
 * `/become-coach/`, `/users/interests/` and `/cohorts/` endpoints the previous form used.
 */

export type Option = { label: string; value: string };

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
  interests: string[];
  preferredCohorts: string[];
  cv: File;
};

function apiBase(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/$/, "");
}

async function getOptions(path: string): Promise<Option[]> {
  const res = await fetch(`${apiBase()}${path}`, { headers: { Accept: "application/json" } });
  const body = (await res.json().catch(() => null)) as { data?: { id: number | string; name: string }[] } | null;
  if (!res.ok || !Array.isArray(body?.data)) throw new Error("Could not load options");
  return body.data.map((item) => ({ label: item.name, value: String(item.id) }));
}

export const fetchCoachDomains = () => getOptions("/users/interests/");
export const fetchCoachCohorts = () => getOptions("/cohorts/");

/** Builds the multipart body with the field names the backend expects. */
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
  app.interests.forEach((id) => form.append("interests", id));
  app.preferredCohorts.forEach((id) => form.append("preferred_cohorts", id));
  form.append("cv", app.cv);
  return form;
}

export async function submitCoachApplication(app: CoachApplication): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${apiBase()}/become-coach/`, { method: "POST", body: buildCoachFormData(app) });
  } catch {
    throw new Error("We couldn't reach our servers. Check your connection and try again.");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(body?.message || "Something went wrong and your application was not sent. Please try again.");
  }
}

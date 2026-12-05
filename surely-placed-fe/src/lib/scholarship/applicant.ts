export type ScholarshipApplicant = { firstName: string; email: string };

function apiBase(): string {
  return (process.env.NEXT_PUBLIC_PAYMENTS_API_URL || "http://localhost:8080").replace(/\/$/, "");
}

function readApplicant(body: unknown): ScholarshipApplicant | null {
  if (!body || typeof body !== "object") return null;
  const firstName = "firstName" in body && typeof body.firstName === "string" ? body.firstName.trim() : "";
  const email = "email" in body && typeof body.email === "string" ? body.email.trim() : "";
  if (!firstName || !email) return null;
  return { firstName, email };
}

export type ScholarshipApplicantLookup = {
  applicant: ScholarshipApplicant | null;
  /** True only when a token was sent and the payments API rejected it. */
  tokenInvalid: boolean;
};

/** Server-side lookup. The token is checked by the payments API, not in the browser. */
export async function loadScholarshipApplicant(token: string | undefined): Promise<ScholarshipApplicantLookup> {
  const value = token?.trim();
  if (!value) return { applicant: null, tokenInvalid: false };
  let response: Response;
  try {
    response = await fetch(`${apiBase()}/api/scholarship/applicant?token=${encodeURIComponent(value)}`, { cache: "no-store" });
  } catch {
    console.error("Scholarship applicant lookup failed");
    return { applicant: null, tokenInvalid: false };
  }
  if (response.status === 401) return { applicant: null, tokenInvalid: true };
  if (!response.ok) {
    console.error(`Scholarship applicant lookup failed with status ${response.status}`);
    return { applicant: null, tokenInvalid: false };
  }
  try {
    return { applicant: readApplicant(await response.json()), tokenInvalid: false };
  } catch {
    console.error("Scholarship applicant lookup returned invalid JSON");
    return { applicant: null, tokenInvalid: false };
  }
}

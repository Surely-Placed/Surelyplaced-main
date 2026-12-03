export type CreateAccountResult = "created" | "exists" | "invalid" | "error";

function apiBase(): string {
  return (process.env.NEXT_PUBLIC_PAYMENTS_API_URL || "http://localhost:8080").replace(/\/$/, "");
}

export async function createScholarshipAccount(input: { token: string; email: string; password: string }): Promise<CreateAccountResult> {
  let response: Response;
  try {
    response = await fetch(`${apiBase()}/api/scholarship/create-account`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: input.token, email: input.email, password: input.password }),
    });
  } catch {
    return "error";
  }
  if (response.status === 201) return "created";
  if (response.status === 409) return "exists";
  if (response.status === 401) return "invalid";
  return "error";
}

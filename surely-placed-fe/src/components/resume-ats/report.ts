/** Shape of the ATS report returned by the payments API (`/api/ats/scan` and `/api/ats/lead`). */
export type AtsCat = { k: string; label: string; v: number; note: string };
export type AtsKeyword = { term: string; w: number; type: string; jd: number; has: boolean };
export type AtsFix = { s: "critical" | "warn" | "good"; t: string; d: string };
export type AtsBullet = { text: string; num: boolean; verb: boolean; weak: string };

export type AtsReport = {
  reportId: string;
  scanId?: string;
  score: number;
  band: string;
  message: string;
  cats: AtsCat[];
  kw: AtsKeyword[];
  kwTotal?: number;
  matchedCount?: number;
  missingCount?: number;
  matched?: string[];
  missing?: string[];
  fixes: AtsFix[];
  parsed: Record<string, string>;
  bullets: AtsBullet[];
  bulletsTotal?: number;
  words?: number;
  unlocked: boolean;
  locked?: { keywords: number; bullets: number; planSteps: number };
  mode: "match" | "general";
  company?: string;
  role?: string;
  fileName?: string;
};

export type LeadPick = "review" | "revamp" | null;

const NETWORK_ERROR = "We couldn't reach our servers. Check your connection and try again.";

/** Turns fetch/API failures into a message that is safe to show. */
export function atsErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof TypeError) return NETWORK_ERROR;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

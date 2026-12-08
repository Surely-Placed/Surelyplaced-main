/**
 * Scholarship Assessment flow (Surely Placed x Prepn.ai): every business value in one place.
 *
 * Anything Akhilesh has not confirmed yet is `null`. A `null` renders as a visible dashed
 * "to confirm" tag (see <Tbc>), never as an invented number. To fill one in, replace the
 * `null` with the confirmed value; no screen code needs to change.
 */

export const schRoutes = {
  landing: "/scholarship",
  paymentSuccess: "/scholarship/payment-success",
  /** Existing Surely Placed login. The scholarship mock login is not part of this flow. */
  login: "/login",
  dashboard: "/scholarship/dashboard",
  check: (step: "assessment" | "coding" | "design" | "behavioural") => `/scholarship/dashboard/check/${step}`,
  room: (round: "assessment" | "coding" | "design" | "behavioural") => `/scholarship/dashboard/room/${round}`,
  report: "/scholarship/dashboard/report",
  mentor: "/scholarship/dashboard/mentor",
  result: "/scholarship/dashboard/result",
} as const;

/** Programme amounts from the hand-off. The assessment fee on /scholarship comes from the payments API. */
export const fees = {
  assessment: 6000,
  gstRate: 0.18,
  get gst() {
    return Math.round(this.assessment * this.gstRate);
  },
  get total() {
    return this.assessment + this.gst;
  },
  programmeUpfront: 700000,
  programmePostPlacement: 2000000,
} as const;

/** ₹ in the Indian grouping format: ₹6,000 · ₹7,00,000 · ₹20,00,000. */
export function inr(n: number): string {
  return "₹" + new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(n);
}

/** Keeps paise when the backend price is not a whole rupee (₹1.18) and drops them for ₹6,000. */
export function inrExact(n: number): string {
  const fraction = Math.round(Math.abs(n) * 100) % 100 !== 0;
  return (
    "₹" +
    new Intl.NumberFormat("en-IN", {
      minimumFractionDigits: fraction ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(n)
  );
}

export const schConfig = {
  /**
   * OPEN DECISION (hand-off, screen A): whether the landing keeps scholarship content.
   * `true` shows the scholarship calculator, its nav link and the "How is my scholarship
   * decided?" FAQ as designed. `false` hides those three. The hero promise, step 8 and the
   * "Merit sets the scholarship" tile need replacement copy before they can change.
   */
  showScholarshipContent: true,

  /** 1. Payment gateway URL for every "Start Now". Until set, Start Now opens the local payment-success screen. */
  paymentUrl: null as string | null,

  /** 2-3. Durations and formats, as display text (e.g. "45 min"). */
  assessment: { duration: null as string | null, format: null as string | null },
  rounds: {
    coding: { duration: null as string | null },
    design: { duration: null as string | null },
    behavioural: { duration: null as string | null },
  },

  /** 4. Scholarship % off the upfront fee for the 80–89 and 70–79 bands (90–100 is "up to 100%"). */
  bandPercent: { b80: null as number | null, b70: null as number | null },

  /** 5. Whether any scholarship applies to the post-placement fee: one sentence of answer copy. */
  postPlacementAnswer: null as string | null,

  /** 6. Refund terms for the assessment fee: one sentence of answer copy. */
  refundTerms: null as string | null,

  /** 7. GSTIN printed on the receipt. */
  gstin: null as string | null,

  /** 8. Whether a verification email is required after creating a login. `null` = not decided. */
  emailVerificationRequired: null as boolean | null,

  /** 9. Supported browsers, as display text. */
  supportedBrowsers: null as string | null,

  /** 11. Pause allowance for "Need a moment?", as display text (e.g. "5 minutes"). */
  pauseAllowance: null as string | null,

  /** 13. Mentor session length (e.g. "45 min"). */
  mentorSessionLength: null as string | null,
  /** 13. Mentors: wordmark initials, name, focus area. `null` names/areas show as "to confirm". */
  mentors: [
    { id: "m1", mark: "M1", name: null as string | null, focus: null as string | null },
    { id: "m2", mark: "M2", name: null as string | null, focus: null as string | null },
    { id: "m3", mark: "M3", name: null as string | null, focus: null as string | null },
  ],
  /** 13. Reschedule window, as display text (e.g. "24 hours"). */
  rescheduleWindow: null as string | null,

  /** 15. Support hours, as display text. */
  supportHours: null as string | null,

  /** 14. Batch 1 date, seats and sponsored-seat inclusions. The design's suggestions show inside the tag. */
  batch1Date: null as string | null,
  seats: null as number | null,
  sponsoredInclusions: null as string | null,
};

/** Suggested values that appear inside a "to confirm" tag until confirmed. */
export const tbcHints = {
  batch1Date: "21 January 2027",
  seats: "25",
} as const;

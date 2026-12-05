import Link from "next/link";
import type { ReactNode } from "react";
import { routes, contact } from "@/lib/site";
import { fees, inr, inrExact, schConfig } from "@/lib/scholarship/config";
import { Tbc } from "../ui";

export type Faq = {
  q: string;
  a: ReactNode;
  /** Plain-text answer for FAQPage JSON-LD. `null` while the answer still has a "to confirm" gap. */
  text: string | null;
  /** Hidden when the landing drops scholarship content (open decision). */
  scholarship?: boolean;
};

const upfront = inr(fees.programmeUpfront);
const post = inr(fees.programmePostPlacement);

export const faqs: Faq[] = [
  {
    q: "Is this a job offer?",
    a: "No. It's a paid assessment that decides your scholarship for a coaching and upskilling programme. Employers make hiring decisions.",
    text: "No. It's a paid assessment that decides your scholarship for a coaching and upskilling programme. Employers make hiring decisions.",
  },
  {
    q: "What does the assessment fee cover?",
    a: "The assessment fee plus 18% GST. It covers the assessment, three interview rounds, your detailed report and a mentor mock interview. A GST invoice is emailed to you after payment.",
    text: "The assessment fee plus 18% GST. It covers the assessment, three interview rounds, your detailed report and a mentor mock interview. A GST invoice is emailed to you after payment.",
  },
  {
    q: "How is my scholarship decided?",
    a: "By your final score, after all three rounds and your mentor mock interview. Scores of 90 to 100 can unlock up to 100% off the programme’s upfront fee. The calculator on this page is indicative only. Your scholarship is confirmed in writing after your full evaluation.",
    text: "By your final score, after all three rounds and your mentor mock interview. Scores of 90 to 100 can unlock up to 100% off the programme’s upfront fee. The calculator on this page is indicative only. Your scholarship is confirmed in writing after your full evaluation.",
    scholarship: true,
  },
  {
    q: "Does the scholarship apply to the post-placement fee?",
    a: (
      <>
        Scholarships apply to the {upfront} upfront fee.{" "}
        <Tbc value={schConfig.postPlacementAnswer} label={`Confirm whether any scholarship applies to the ${post} post-placement fee`} />
      </>
    ),
    text: schConfig.postPlacementAnswer ? `Scholarships apply to the ${upfront} upfront fee. ${schConfig.postPlacementAnswer}` : null,
  },
  {
    q: "Is the assessment fee refundable?",
    a: (
      <>
        <Tbc value={schConfig.refundTerms} label="Refund terms to confirm" /> Read our{" "}
        <Link className="tlink" style={{ minHeight: 0, display: "inline" }} href={routes.refund}>
          Refund Policy
        </Link>{" "}
        for how refunds work at Surely Placed.
      </>
    ),
    text: schConfig.refundTerms,
  },
  {
    q: "What do I need to take the assessment?",
    a: "A laptop or desktop, a stable internet connection, a working microphone and a quiet room. Your camera is optional. You log in with the email you registered with.",
    text: "A laptop or desktop, a stable internet connection, a working microphone and a quiet room. Your camera is optional. You log in with the email you registered with.",
  },
];

export const visibleFaqs = faqs.filter((f) => schConfig.showScholarshipContent || !f.scholarship);

export type AssessmentPrice = { base: number; gst: number; total: number; gstRate: number };

/** Fills the assessment-fee FAQ from the price the payments API returned. */
export function applyAssessmentPrice(items: Faq[], price: AssessmentPrice | null): Faq[] {
  if (!price) return items;
  const base = inrExact(price.base);
  const gst = inrExact(price.gst);
  const total = inrExact(price.total);
  const percent = Math.round(price.gstRate * 100);
  const text = `The ${base} assessment fee plus ${percent}% GST (${gst}). It covers the assessment, three interview rounds, your detailed report and a mentor mock interview. A GST invoice is emailed to you after payment.`;
  return items.map((item) => (item.q === "What does the assessment fee cover?" ? { ...item, q: `What does the ${total} cover?`, a: text, text } : item));
}

export const supportEmail = contact.email;

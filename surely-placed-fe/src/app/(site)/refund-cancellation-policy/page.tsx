import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { Bullets, LegalLayout, LegalSection, LP } from "@/components/site/legal";
import { contact } from "@/lib/site";

export const metadata: Metadata = {
  title: "Refund and Cancellation Policy",
  description: "How Surely Placed reviews refund and cancellation requests for cohorts, services and programmes, and how to contact support.",
  alternates: { canonical: "/refund-cancellation-policy" },
};

const toc = [
  { id: "1-general-policy", label: "1. General Policy" },
  { id: "2-refund-requests", label: "2. Refund Requests" },
  { id: "3-non-guarantee-of-refunds", label: "3. Non-Guarantee of Refunds" },
  { id: "4-partial-refunds", label: "4. Partial Refunds" },
  { id: "5-cancellations", label: "5. Cancellations" },
  { id: "6-processing-time", label: "6. Processing Time" },
  { id: "7-contact-for-refunds", label: "7. Contact for Refunds" },
];

export default function RefundPage() {
  return (
    <SiteShell>
      <LegalLayout title="Refund & Cancellation Policy" crumb="Refund & Cancellation Policy" updated="February 19, 2026" toc={toc}>
        <LegalSection id={toc[0].id} title={toc[0].label} first>
          <LP>
            Surely Placed does not guarantee refunds or cancellations. Any refund or cancellation request is reviewed on a case-by-case basis and may be
            approved solely at the discretion of Surely Placed.
          </LP>
          <LP>By enrolling in any cohort, service, or program, you acknowledge and agree to this policy.</LP>
        </LegalSection>
        <LegalSection id={toc[1].id} title={toc[1].label}>
          <LP>Refund requests may be submitted by contacting our support team. Submission of a request does not guarantee approval.</LP>
          <LP>Refunds, if approved, are evaluated based on factors including (but not limited to):</LP>
          <Bullets items={["Timing of the request", "Nature and extent of services already delivered", "Program or cohort status", "Internal review outcomes"]} />
        </LegalSection>
        <LegalSection id={toc[2].id} title={toc[2].label}>
          <LP>Surely Placed is not obligated to provide refunds in any circumstance, including but not limited to:</LP>
          <Bullets
            items={[
              "Participation or non-participation in sessions",
              "Changes in personal availability or priorities",
              "Dissatisfaction with outcomes or expectations",
              "Progress, performance, or placement results",
            ]}
          />
        </LegalSection>
        <LegalSection id={toc[3].id} title={toc[3].label}>
          <LP>If a refund is approved, Surely Placed may, at its sole discretion, issue a partial refund based on service usage and delivery status.</LP>
        </LegalSection>
        <LegalSection id={toc[4].id} title={toc[4].label}>
          <LP>You may request cancellation of your enrollment by notifying our support team.</LP>
          <Bullets items={["Access to services may be restricted or terminated upon cancellation", "Cancellation does not automatically entitle you to a refund"]} />
        </LegalSection>
        <LegalSection id={toc[5].id} title={toc[5].label}>
          <LP>Any refund approved by Surely Placed will be processed within 7–14 business days to the original payment method, unless otherwise stated.</LP>
        </LegalSection>
        <LegalSection id={toc[6].id} title={toc[6].label}>
          <LP>All refund or cancellation requests must be submitted in writing to:</LP>
          <LP>
            Email: <a href={`mailto:${contact.support}`}>{contact.support}</a>
          </LP>
          <LP>
            Phone: <a href={contact.phoneUsTel}>{contact.phoneUs}</a>, <a href={contact.phoneInTel}>{contact.phoneIn}</a>
          </LP>
        </LegalSection>
      </LegalLayout>
    </SiteShell>
  );
}

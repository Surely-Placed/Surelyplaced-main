import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/site/SiteShell";
import { Bullets, LegalLayout, LegalSection, LP } from "@/components/site/legal";
import { contact, routes } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description: "The terms that apply when you use the Surely Placed website and services, including payments, intellectual property and the SMS program.",
  alternates: { canonical: "/terms-and-conditions" },
};

const toc = [
  { id: "1-acceptance-of-terms", label: "1. Acceptance of Terms" },
  { id: "2-services-overview", label: "2. Services Overview" },
  { id: "3-user-responsibilities", label: "3. User Responsibilities" },
  { id: "4-no-guarantee-of-employment", label: "4. No Guarantee of Employment" },
  { id: "5-payments-access", label: "5. Payments & Access" },
  { id: "6-intellectual-property", label: "6. Intellectual Property" },
  { id: "7-termination", label: "7. Termination" },
  { id: "8-limitation-of-liability", label: "8. Limitation of Liability" },
  { id: "9-governing-law", label: "9. Governing Law" },
  { id: "sms", label: "SMS Program" },
  { id: "10-contact", label: "10. Contact" },
];

export default function TermsPage() {
  return (
    <SiteShell>
      <LegalLayout title="Terms And Conditions" crumb="Terms and Conditions" updated="November 14, 2026" toc={toc}>
        <LegalSection id={toc[0].id} title={toc[0].label} first>
          <LP>
            By accessing and using the Surely Placed website and services, you agree to be bound by these Terms and Conditions. If you do not agree to these
            terms, please do not use our services.
          </LP>
        </LegalSection>
        <LegalSection id={toc[1].id} title={toc[1].label}>
          <LP>Surely Placed provides:</LP>
          <Bullets
            items={[
              "Career coaching cohorts",
              "Mentorship and buddy systems",
              "Resume and application support",
              "Interview preparation and analytics",
              "Post-placement guidance",
            ]}
          />
          <LP>We provide guidance and support, not guaranteed employment.</LP>
        </LegalSection>
        <LegalSection id={toc[2].id} title={toc[2].label}>
          <LP>You agree to:</LP>
          <Bullets
            items={[
              "Provide accurate and truthful information",
              "Participate respectfully in cohorts and communities",
              "Not misuse content, recordings, or materials",
              "Not share proprietary materials externally",
            ]}
          />
          <LP>Violation may result in suspension or termination without refund.</LP>
        </LegalSection>
        <LegalSection id={toc[3].id} title={toc[3].label}>
          <LP>Surely Placed does not guarantee:</LP>
          <Bullets items={["Job Placement", "Interview calls", "Salary levels", "Employment timelines"]} />
          <LP>Outcomes depend on individual effort, market conditions, and participation.</LP>
        </LegalSection>
        <LegalSection id={toc[4].id} title={toc[4].label}>
          <Bullets
            items={[
              "Fees must be paid in advance unless stated otherwise.",
              "Access to cohorts/services begins after payment confirmation.",
              "Prices may change for future programs.",
            ]}
          />
        </LegalSection>
        <LegalSection id={toc[5].id} title={toc[5].label}>
          <LP>
            All content, frameworks, materials, recordings, and methodologies belong to Surely Placed and may not be copied, redistributed, or resold without
            written permission.
          </LP>
        </LegalSection>
        <LegalSection id={toc[6].id} title={toc[6].label}>
          <LP>We may suspend or terminate access if:</LP>
          <Bullets items={["Terms are violated", "Misconduct occurs", "Fraud or misuse is detected"]} />
        </LegalSection>
        <LegalSection id={toc[7].id} title={toc[7].label}>
          <LP>Surely Placed is not liable for:</LP>
          <Bullets items={["Employment outcomes", "Indirect or consequential damages", "Third-party platform issues"]} />
          <LP>Our liability is limited to the amount paid for Services.</LP>
        </LegalSection>
        <LegalSection id={toc[8].id} title={toc[8].label}>
          <LP>These Terms are governed by applicable laws in the jurisdictions where Surely Placed operates.</LP>
        </LegalSection>
        <LegalSection id={toc[9].id} title={toc[9].label}>
          <LP>
            After you provide SMS consent and confirm permission during a call, Surely Placed may text you about requested program information, related
            follow-ups and payment options.
          </LP>
          <LP>
            Message frequency varies: up to one proactive follow-up daily, with additional messages during active conversations. Message and data rates may
            apply.
          </LP>
          <LP>
            Reply STOP to unsubscribe or HELP for assistance. For support, contact <a href={`mailto:${contact.support}`}>{contact.support}</a> or{" "}
            <a href={contact.phoneUsTel}>{contact.phoneUs}</a>.
          </LP>
          <LP>SMS consent is optional and is not a condition of purchase. You may request services through other channels.</LP>
          <LP>Delivery depends on network availability. Carriers are not responsible for delayed or undelivered messages.</LP>
          <LP>
            SMS consent does not authorize a credit application or enroll you in a financing provider&apos;s messaging program. Payment and credit agreements
            require separate acceptance.
          </LP>
          <LP>
            Please see our <Link href={routes.privacy}>Privacy Policy</Link> for information about personal information handling.
          </LP>
        </LegalSection>
        <LegalSection id={toc[10].id} title={toc[10].label}>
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

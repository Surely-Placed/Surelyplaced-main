import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteShell } from "@/components/site/SiteShell";
import { Bullets, LegalLayout, LegalSection, LP } from "@/components/site/legal";
import { contact } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Surely Placed collects, uses, stores, discloses and protects your information across its website, cohorts, mentoring and community platforms.",
  alternates: { canonical: "/privacy-policy" },
};

const toc = [
  { id: "1-introduction", label: "1. Introduction" },
  { id: "2-scope-of-this-policy", label: "2. Scope of This Policy" },
  { id: "3-information-we-collect", label: "3. Information We Collect" },
  { id: "4-how-we-use-your-information", label: "4. How We Use Your Information" },
  { id: "5-community-platforms-whatsapp-groups-etc", label: "5. Community Platforms (WhatsApp, Groups, etc.)" },
  { id: "6-cookies-tracking", label: "6. Cookies & Tracking" },
  { id: "7-data-sharing-disclosure", label: "7. Data Sharing & Disclosure" },
  { id: "8-data-retention", label: "8. Data Retention" },
  { id: "9-data-security", label: "9. Data Security" },
  { id: "10-children-s-privacy", label: "10. Children's Privacy" },
  { id: "11-third-party-links", label: "11. Third-Party Links" },
  { id: "12-changes-to-this-policy", label: "12. Changes to This Policy" },
  { id: "13-contact-us", label: "13. Contact Us" },
];

function H3({ children }: { children: ReactNode }) {
  return <h3 style={{ margin: "12px 0 0", font: "600 19px/1.35 var(--font-display)", color: "#0E1B3D" }}>{children}</h3>;
}

export default function PrivacyPage() {
  return (
    <SiteShell>
      <LegalLayout title="Privacy Policy" crumb="Privacy Policy" updated="November 14, 2026" toc={toc}>
        <LegalSection id={toc[0].id} title={toc[0].label} first>
          <LP>{'Welcome to Surely Placed ("Surely Placed," "we," "our," or "us").'}</LP>
          <LP>We are committed to protecting your privacy and handling your personal information in a transparent, secure, and responsible manner.</LP>
          <LP>
            This Privacy Policy explains how we collect, use, store, disclose, and protect your information when you access or use our website, services,
            cohorts, mentoring programs, application support, interview analytics, or community platforms (collectively, the “Services”).
          </LP>
          <LP>By using Surely Placed, you agree to the practices described in this Privacy Policy.</LP>
        </LegalSection>
        <LegalSection id={toc[1].id} title={toc[1].label}>
          <LP>This Privacy Policy applies to:</LP>
          <Bullets
            items={[
              "The Surely Placed website and landing pages",
              "User accounts, login and onboarding flows",
              "Cohort programs and mentorship sessions",
              "Application support and interview analytics services",
              "Community groups (including WhatsApp, Slack, or similar platforms)",
              "Calls, forms, and communications with the Surely Placed team",
            ]}
          />
          <LP>It does not apply to third-party websites or platforms linked from our website.</LP>
        </LegalSection>
        <LegalSection id={toc[2].id} title={toc[2].label}>
          <H3>a. Information You Provide Directly</H3>
          <LP>We may collect personal information when you:</LP>
          <Bullets
            items={[
              "Fill out forms (sign-up, book a call, mentor application, contact forms)",
              "Join a cohort or service",
              "Communicate with our team",
              "Participate in mentorship sessions or interviews",
            ]}
          />
          <LP>This may include:</LP>
          <Bullets
            items={[
              "Name",
              "Email address",
              "Phone number",
              "Location (city/country)",
              "Educational and professional background",
              "Resume, portfolio, or work samples",
              "Career goals and preferences",
            ]}
          />
          <H3>b. Automatically Collected Information</H3>
          <LP>When you use our website, we may automatically collect:</LP>
          <Bullets
            items={["IP address", "Browser type and device information", "Pages visited and time spent", "Referring URLs", "Cookies and similar tracking technologies"]}
          />
          <LP>This data helps us improve performance, usability, and security.</LP>
          <H3>c. Interview Recordings &amp; Analytics (With Consent)</H3>
          <LP>With your explicit consent, we may record:</LP>
          <Bullets items={["Mock interviews", "Real interview practice sessions", "Screening calls (audio/video/screenshare)"]} />
          <LP>These recordings are used only for:</LP>
          <Bullets items={["Interview analysis", "Personalized feedback", "Skill improvement and coaching"]} />
          <LP>You may withdraw consent at any time.</LP>
        </LegalSection>
        <LegalSection id={toc[3].id} title={toc[3].label}>
          <LP>We use your information to:</LP>
          <Bullets
            items={[
              "Deliver and manage our Services and cohorts",
              "Match you with appropriate mentors or cohorts",
              "Provide application and interview support",
              "Analyze interview performance (with consent)",
              "Communicate updates, reminders, and guidance",
              "Improve our platform, programs, and outcomes",
              "Process payments and maintain records",
              "Ensure platform security and prevent misuse",
            ]}
          />
          <LP>We do not sell your personal data.</LP>
          <H3>SMS Communications</H3>
          <LP>
            Surely Placed uses your mobile number and SMS permission record to send the program information, related follow-ups and payment-option
            information you agree to receive.
          </LP>
          <LP>
            We do not sell or rent your mobile number or SMS permission record, or share them with other businesses or affiliates for their marketing or
            promotional purposes. SMS opt-in records and consent are excluded from the other sharing permissions in this policy and are not disclosed to
            third parties.
          </LP>
          <LP>
            Messaging providers may process your mobile number and message content solely to deliver and support our messages on our behalf. They may not
            use this information for their own marketing.
          </LP>
          <LP>
            You can withdraw SMS permission by replying STOP or contacting <a href={`mailto:${contact.support}`}>{contact.support}</a>.
          </LP>
        </LegalSection>
        <LegalSection id={toc[4].id} title={toc[4].label}>
          <LP>As part of program delivery:</LP>
          <Bullets
            items={[
              "You may be added to cohort or buddy groups on third-party platforms (e.g., WhatsApp)",
              "These platforms operate under their own privacy policies",
              "Participation is optional and limited to program delivery",
              "You may request removal at any time",
            ]}
          />
        </LegalSection>
        <LegalSection id={toc[5].id} title={toc[5].label}>
          <LP>We use cookies and similar technologies to:</LP>
          <Bullets items={["Improve site performance", "Understand usage patterns", "Enhance user experience"]} />
          <LP>You can manage or disable cookies through your browser settings. Some features may not function properly if cookies are disabled.</LP>
        </LegalSection>
        <LegalSection id={toc[6].id} title={toc[6].label}>
          <LP>We may share your information only:</LP>
          <Bullets
            items={[
              "With mentors or internal team members involved in your services",
              "With service providers who support operations (e.g., hosting, payments, analytics)",
              "When required by law or legal process",
              "To protect the rights, safety, or property of Surely Placed or users",
              "SMS opt-in records and mobile numbers collected for SMS permission are excluded from this section; see SMS Communications above",
            ]}
          />
          <LP>All partners are required to maintain confidentiality and data security.</LP>
        </LegalSection>
        <LegalSection id={toc[7].id} title={toc[7].label}>
          <LP>We retain personal data only as long as necessary:</LP>
          <Bullets
            items={[
              "Account Data: while your account is active and as required by law",
              "Interview Recordings: for coaching purposes or until consent is withdrawn",
              "Payment Records: as required for legal and accounting compliance",
            ]}
          />
        </LegalSection>
        <LegalSection id={toc[8].id} title={toc[8].label}>
          <LP>
            We implement reasonable technical, administrative, and organizational safeguards to protect your information from unauthorized access, loss, or
            misuse.
          </LP>
          <LP>However, no system is completely secure. You are responsible for maintaining the confidentiality of your login credentials.</LP>
        </LegalSection>
        <LegalSection id={toc[9].id} title={toc[9].label}>
          <LP>Surely Placed is not intended for users under the age of 18.</LP>
          <LP>If you are under 18, you may use our Services only with parental or legal guardian consent.</LP>
        </LegalSection>
        <LegalSection id={toc[10].id} title={toc[10].label}>
          <LP>Our website may contain links to third-party websites. We are not responsible for their privacy practices. Please review their policies separately.</LP>
        </LegalSection>
        <LegalSection id={toc[11].id} title={toc[11].label}>
          <LP>
            {
              'We may update this Privacy Policy from time to time. Updates will be reflected by the "Last Updated" date. Continued use of our Services constitutes acceptance of the updated policy.'
            }
          </LP>
        </LegalSection>
        <LegalSection id={toc[12].id} title={toc[12].label}>
          <LP>If you have questions or concerns about this Privacy Policy, contact us at:</LP>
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

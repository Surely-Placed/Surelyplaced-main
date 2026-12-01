import type { Metadata } from "next";
import { BecomeMentor } from "@/components/mentor/BecomeMentor";
import { mentorFaqs } from "@/components/mentor/data";
import { SiteShell } from "@/components/site/SiteShell";
import { routes } from "@/lib/site";

export const metadata: Metadata = {
  title: "Become a Mentor | Coach Global Talent",
  description: "Share your expertise, coach ambitious talent, and join our global network of world-class coaches transforming careers.",
  alternates: { canonical: routes.becomeMentor },
};

const faqLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: mentorFaqs.map((x) => ({
    "@type": "Question",
    name: x.q,
    acceptedAnswer: { "@type": "Answer", text: x.a },
  })),
};

export default function BecomeMentorPage() {
  return (
    <SiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <BecomeMentor />
    </SiteShell>
  );
}

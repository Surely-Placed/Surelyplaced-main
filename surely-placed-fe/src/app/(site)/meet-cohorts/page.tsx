import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { MeetCohorts } from "@/components/meet-cohorts/MeetCohorts";
import { mcFaqs } from "@/components/meet-cohorts/data";

export const metadata: Metadata = {
  title: "Mentor-Led Career Cohorts Using DROPS",
  description: "Build job-ready skills with mentor-led cohorts: learn with mentors, buddies, and career analytics that turn rejections into repeatable interview success.",
  alternates: { canonical: "/meet-cohorts" },
};

const faqLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: mcFaqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

export default function MeetCohortsPage() {
  return (
    <SiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <MeetCohorts />
    </SiteShell>
  );
}

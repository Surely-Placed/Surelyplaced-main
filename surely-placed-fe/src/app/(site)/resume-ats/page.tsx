import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { ResumeAtsPage } from "@/components/resume-ats/ResumeAtsPage";
import { atsFaq } from "@/components/resume-ats/data";

export const metadata: Metadata = {
  title: "Free ATS Resume Checker | Score Your Resume",
  description:
    "Upload your resume, add the job you want, and get an instant ATS score weighted the way recruiter keyword search works. Free, no sign-up.",
  alternates: { canonical: "/resume-ats" },
};

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Free ATS Resume Checker",
    url: "/resume-ats",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Any",
    description:
      "Most rejections happen before a human opens your resume. Upload it, add the job you want, and get an instant ATS score weighted the way recruiter keyword search works.",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    provider: { "@type": "Organization", name: "Surely Placed" },
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: atsFaq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  },
];

export default function ResumeAts() {
  return (
    <SiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ResumeAtsPage />
    </SiteShell>
  );
}

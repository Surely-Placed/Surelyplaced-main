import type { Metadata } from "next";
import { Landing } from "@/components/scholarship/landing/Landing";
import { visibleFaqs } from "@/components/scholarship/landing/data";
import { loadScholarshipApplicant } from "@/lib/scholarship/applicant";

export const metadata: Metadata = {
  title: { absolute: "Scholarship Assessment | Surely Placed × Prepn.ai" },
  description:
    "One assessment, three interview rounds, a detailed report and a mentor mock interview for the Dubai Residency Job Migration Programme. ₹6,000 + GST.",
  alternates: { canonical: "/scholarship" },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: visibleFaqs
    .filter((f) => f.text)
    .map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.text } })),
};

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  const applicant = await loadScholarshipApplicant(token);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }} />
      <Landing token={token} applicant={applicant} />
    </>
  );
}

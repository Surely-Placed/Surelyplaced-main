import type { Metadata } from "next";
import { DubaiPage } from "@/components/dubai/DubaiPage";
import { faqs } from "@/components/dubai/data";

export const metadata: Metadata = {
  title: "Super 20 · Dubai Job Migration Programme",
  description:
    "Super 20: a 3-month Dubai residency for 20 tech professionals, with flight, work visa, stay and food covered. ₹7 lakh + GST upfront with up to 100% scholarship, ₹20 lakh + GST only after placement.",
  alternates: { canonical: "/dubai" },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((q) => ({
    "@type": "Question",
    name: q.q,
    acceptedAnswer: { "@type": "Answer", text: q.a },
  })),
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }} />
      <DubaiPage />
    </>
  );
}

import type { Metadata } from "next";
import { HomePage } from "@/components/home/HomePage";
import { faqs } from "@/components/home/data";

export const metadata: Metadata = {
  title: { absolute: "Home | Surely Placed" },
  description: "Resume optimization, high-volume applications and expert interview prep for candidates in the US, UK, Canada, Australia and the UAE.",
  alternates: { canonical: "/" },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }} />
      <HomePage />
    </>
  );
}

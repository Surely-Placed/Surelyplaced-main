import type { Metadata } from "next";
import { Landing } from "@/components/scholarship/landing/Landing";
import { applyAssessmentPrice, visibleFaqs } from "@/components/scholarship/landing/data";
import { loadAccountPrefill } from "@/lib/customerAccounts";
import { inrExact } from "@/lib/scholarship/config";
import { loadScholarshipApplicant } from "@/lib/scholarship/applicant";
import { loadRazorpayQuote, mergeLeadPrefill } from "@/lib/scholarship/razorpay";

type ScholarshipSearch = { token?: string | string[] };

async function tokenFrom(searchParams: Promise<ScholarshipSearch>) {
  const params = await searchParams;
  return typeof params.token === "string" ? params.token : "";
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<ScholarshipSearch> }): Promise<Metadata> {
  const token = await tokenFrom(searchParams);
  const quote = await loadRazorpayQuote(token);
  const fee = quote ? `${inrExact(quote.price.base)} + GST` : "the assessment fee + GST";
  return {
    title: { absolute: "Scholarship Assessment | Surely Placed × Prepn.ai" },
    description: `One assessment, three interview rounds, a detailed report and a mentor mock interview for the Dubai Residency Job Migration Programme. ${fee}.`,
    alternates: { canonical: "/scholarship" },
  };
}

export default async function Page({ searchParams }: { searchParams: Promise<ScholarshipSearch> }) {
  const token = await tokenFrom(searchParams);
  const [quote, applicantLookup, accountPrefill] = await Promise.all([
    loadRazorpayQuote(token),
    loadScholarshipApplicant(token),
    loadAccountPrefill(token),
  ]);
  const faqs = applyAssessmentPrice(visibleFaqs, quote?.price ?? null);
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs
      .filter((f) => f.text)
      .map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.text } })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }} />
      <Landing token={token} applicant={applicantLookup.applicant} tokenInvalid={applicantLookup.tokenInvalid} quote={quote} prefill={mergeLeadPrefill(quote?.lead ?? null, accountPrefill)} />
    </>
  );
}

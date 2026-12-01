import type { Metadata } from "next";
import { BookACall } from "@/components/book-a-call/BookACall";
import { SiteShell } from "@/components/site/SiteShell";
import { SITE_URL } from "@/config/site";
import { contact, routes } from "@/lib/site";

export const metadata: Metadata = {
  title: "Book a Career Guidance Call",
  description:
    "Book a free call with our team to explore how our programs, analytics, and application support can help you move from rejections to results.",
  alternates: { canonical: routes.bookACall },
};

const url = `${SITE_URL}${routes.bookACall}`;
const contactLd = {
  "@context": "https://schema.org",
  "@type": "ContactPage",
  name: "Book A Call",
  url,
  mainEntity: {
    "@type": "Organization",
    name: "Surely Placed",
    url: SITE_URL,
    email: [contact.email, contact.support],
    telephone: [contact.phoneUsTel.replace("tel:", ""), contact.phoneInTel.replace("tel:", "")],
    address: { "@type": "PostalAddress", streetAddress: "Capital Icon, Sargasan", addressLocality: "Gandhinagar", addressRegion: "Gujarat", postalCode: "382421", addressCountry: "IN" },
  },
  potentialAction: {
    "@type": "ReserveAction",
    name: "Book A Call",
    target: { "@type": "EntryPoint", urlTemplate: url },
  },
};

export default function BookACallPage() {
  return (
    <SiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(contactLd) }} />
      <BookACall />
    </SiteShell>
  );
}

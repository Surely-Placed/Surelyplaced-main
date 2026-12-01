import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { OurStoryPage } from "@/components/our-story/OurStoryPage";
import { storyFaq } from "@/components/our-story/data";
import { contact } from "@/lib/site";

export const metadata: Metadata = {
  // The artboard title has no "| Surely Placed" suffix, so skip the layout template.
  title: { absolute: "The Surely Placed Story | Career Transformation Platform" },
  description:
    "Surely Placed was born to bridge the gap between ambition and opportunity, replacing guesswork with guidance and rejections with repeatable interview success.",
  alternates: { canonical: "/our-story" },
};

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: "The Surely Placed Story: From Idea to Impact",
    url: "/our-story",
    about: {
      "@type": "Organization",
      name: "Surely Placed",
      description: "A career transformation platform combining mentorship, applications, and analytics for measurable outcomes.",
      email: contact.email,
      telephone: [contact.phoneUs, contact.phoneIn],
      sameAs: [contact.linkedin, contact.instagram],
      address: [
        { "@type": "PostalAddress", streetAddress: "Capital Icon, Sargasan", addressLocality: "Gandhinagar", addressRegion: "Gujarat", postalCode: "382421", addressCountry: "IN" },
        { "@type": "PostalAddress", addressLocality: "Salt Lake City", addressRegion: "Utah", addressCountry: "US" },
        { "@type": "PostalAddress", streetAddress: "IFZA Business Park", addressLocality: "Dubai", addressCountry: "AE" },
      ],
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: storyFaq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  },
];

export default function OurStory() {
  return (
    <SiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <OurStoryPage />
    </SiteShell>
  );
}

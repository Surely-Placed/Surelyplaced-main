import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { Webinar } from "@/components/webinar/Webinar";
import { previewVideo, wbFaqs } from "@/components/webinar/data";

export const metadata: Metadata = {
  title: "Live Webinar | Stop Mass-Applying, Start Getting Interviews",
  description:
    "In one live session, learn the exact system engineers now at Amazon, Google, and Microsoft used to get shortlisted, crack interviews, and stay ahead of AI-driven hiring.",
  alternates: { canonical: "/webinar" },
};

// Notify-me mode: no Event schema (no date yet). FAQPage + VideoObject for the preview.
const faqLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: wbFaqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

const videoLd = {
  "@context": "https://schema.org",
  "@type": "VideoObject",
  name: "Stop mass-applying. Start getting interviews.",
  description: "Quick roadmap from the webinar.",
  thumbnailUrl: `https://i.ytimg.com/vi/${previewVideo.id}/hqdefault.jpg`,
  contentUrl: previewVideo.url,
  embedUrl: `https://www.youtube.com/embed/${previewVideo.id}`,
  duration: "PT2M",
};

export default function WebinarPage() {
  return (
    <SiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(videoLd) }} />
      <Webinar />
    </SiteShell>
  );
}

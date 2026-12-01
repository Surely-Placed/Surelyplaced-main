import type { Metadata } from "next";
import { CoachForm } from "@/components/mentor/CoachForm";
import { SiteShell } from "@/components/site/SiteShell";
import { routes } from "@/lib/site";

export const metadata: Metadata = {
  title: "Mentor Application Form | Join Our Coaches",
  description:
    "We’re looking for experienced leaders for career mentorship. Share your details, experience, and interests to join our elite community of career coaches.",
  alternates: { canonical: routes.coachForm },
};

export default function CoachFormPage() {
  return (
    <SiteShell>
      <CoachForm />
    </SiteShell>
  );
}

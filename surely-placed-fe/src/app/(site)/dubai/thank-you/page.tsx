import type { Metadata } from "next";
import { DubaiThanks } from "@/components/dubai/DubaiThanks";

export const metadata: Metadata = {
  title: "You're in",
  description: "You’re in. Here’s what happens next: a WhatsApp message from us, your eligibility test link, then your results and offer.",
  alternates: { canonical: "/dubai/thank-you" },
  robots: { index: false, follow: true },
};

export default function Page() {
  return <DubaiThanks />;
}

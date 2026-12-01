import type { Metadata } from "next";
import Link from "next/link";
import { SmsConsentForm } from "@/components/legal/SmsConsentForm";
import { SiteShell } from "@/components/site/SiteShell";
import { Breadcrumb } from "@/components/site/legal";
import { routes } from "@/lib/site";

export const metadata: Metadata = {
  title: "SMS Consent",
  description: "Update how Surely Placed may text you about program information, follow-ups, and payment options.",
  alternates: { canonical: "/sms-consent" },
};

function Arrow() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export default function SmsConsentPage() {
  return (
    <SiteShell>
      <section style={{ padding: "clamp(48px, 6vw, 96px) 0 clamp(72px, 8vw, 120px)" }}>
        <div
          className="wrap"
          style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 440px), 1fr))", gap: "clamp(32px, 5vw, 72px)", alignItems: "start" }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <Breadcrumb items={[{ href: routes.home, label: "Home" }]} current="SMS Consent" />
            <h1 className="h1">SMS Consent</h1>
            <p className="lead">Update how Surely Placed may text you about program information, follow-ups, and payment options.</p>
            <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
              <Link className="tlink" href={routes.privacy}>
                Privacy Policy <Arrow />
              </Link>
              <Link className="tlink" href={routes.smsTerms}>
                SMS Terms <Arrow />
              </Link>
            </div>
          </div>
          <div className="card" style={{ padding: "clamp(24px, 3vw, 40px)" }}>
            <SmsConsentForm />
          </div>
        </div>
      </section>
    </SiteShell>
  );
}

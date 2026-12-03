"use client";

import Link from "next/link";
import { useAccordion } from "@/components/site/hooks";
import { useRegion } from "@/components/site/region";
import { Button } from "@/components/ds";
import { contact, mainNav, media, regions, routes, type RegionId } from "@/lib/site";
import { faqs } from "./data";

const arrow = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
const waIcon = (size: number, stroke: string) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill={stroke}
      d="M20.52 3.48A11.8 11.8 0 0 0 12.04 0C5.5 0 .2 5.3.2 11.84c0 2.09.55 4.12 1.59 5.92L0 24l6.4-1.67a11.8 11.8 0 0 0 5.63 1.43h.01c6.54 0 11.84-5.3 11.84-11.84 0-3.16-1.23-6.13-3.36-8.44zM12.04 21.3h-.01a9.8 9.8 0 0 1-5-1.37l-.36-.21-3.8 1 1.01-3.7-.23-.38a9.8 9.8 0 0 1-1.5-5.2c0-5.4 4.4-9.8 9.82-9.8 2.62 0 5.08 1.02 6.93 2.88a9.74 9.74 0 0 1 2.87 6.93c0 5.4-4.4 9.85-9.73 9.85zm5.38-7.35c-.29-.15-1.74-.86-2.01-.96-.27-.1-.47-.15-.66.15-.2.29-.76.95-.93 1.15-.17.2-.34.22-.63.07-.29-.14-1.22-.45-2.33-1.43-.86-.77-1.44-1.71-1.61-2-.17-.29-.02-.45.13-.6.13-.13.29-.34.44-.51.14-.17.19-.29.29-.48.1-.2.05-.37-.02-.51-.07-.15-.66-1.6-.9-2.18-.24-.57-.48-.49-.66-.5h-.56c-.2 0-.51.07-.78.37-.27.29-1.02 1-1.02 2.44 0 1.44 1.05 2.83 1.2 3.03.14.2 2.06 3.15 5 4.42.7.3 1.24.48 1.67.62.7.22 1.34.19 1.84.12.56-.08 1.74-.71 1.99-1.4.24-.69.24-1.28.17-1.4-.07-.13-.27-.2-.56-.34z"
    />
  </svg>
);

/** FAQ accordion (first item open). FAQPage JSON-LD is emitted by the server page. */
export function Faq() {
  const acc = useAccordion(0);
  return (
    <section id="faq" className="rv hm-sec">
      <div className="wrap hm-fin">
        <div className="hm-ftitle">
          <h2 className="hm-h2">
            Frequently Asked <br />
            Questions
          </h2>
          <a className="tlink hm-dk" href="#contact">
            Book A Call {arrow}
          </a>
        </div>
        <div style={{ flex: "2 1 560px", minWidth: 0, borderTop: "1px solid #DDE2EC" }}>
          {faqs.map((f, i) => (
            <div key={i} className={`acc ${acc.isOpen(i) ? "open" : ""}`} style={{ borderBottom: "1px solid #DDE2EC" }}>
              <h3 style={{ margin: 0 }}>
                <button type="button" className="hm-fq" aria-expanded={acc.isOpen(i)} aria-controls={`faq-${i}`} onClick={() => acc.toggle(i)}>
                  <span>{f.q}</span>
                  <span className="pl">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </span>
                </button>
              </h3>
              <div className="ab" id={`faq-${i}`} role="region">
                <div>
                  <p className="hm-fa">{f.a}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Bookend CTA. */
export function Bookend({ onBook }: { onBook: () => void }) {
  const { region } = useRegion();
  return (
    <section id="contact" className="rv hm-csec">
      <div className="wrap">
        <div className="hm-ccard">
          <div
            aria-hidden="true"
            className="glow hm-dk"
            style={{
              position: "absolute",
              width: 560,
              height: 560,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(56,189,177,.28), rgba(56,189,177,0) 65%)",
              left: -160,
              top: -200,
            }}
          />
          <div
            aria-hidden="true"
            className="glow hm-dk"
            style={{
              position: "absolute",
              width: 620,
              height: 620,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(40,87,196,.20), rgba(40,87,196,0) 65%)",
              right: -200,
              bottom: -280,
              animationDelay: "-7s",
            }}
          />
          <div className="hm-cin">
            <h2 className="hm-ch2">
              Your Career: <span style={{ color: "#2857C4" }}>Coached, Tracked,</span> and Transformed
            </h2>
            <p className="hm-cp">Join a network of world-class coaches, share your expertise, and earn while guiding learners’ growth.</p>
            <div className="hm-mb hm-ccta-m">
              <Button variant="primary" size="lg" onClick={onBook} style={{ width: "100%" }}>
                Book A Call
              </Button>
              <a
                href={contact.whatsapp}
                target="_blank"
                rel="noopener"
                className="chip"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                  width: "100%",
                  minHeight: 52,
                  padding: "0 22px",
                  border: "1px solid #DDE2EC",
                  borderRadius: 10,
                  background: "#FFFFFF",
                  color: "#0E1B3D",
                  font: "600 18px var(--font-body)",
                  textDecoration: "none",
                  boxSizing: "border-box",
                }}
              >
                {waIcon(20, "#17766E")}
                WhatsApp
              </a>
            </div>
            <div className="hm-dk" style={{ display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center", marginTop: 8 }}>
              <Button variant="primary" size="lg" onClick={onBook}>
                Book A Call
              </Button>
              <a
                href={contact.whatsapp}
                target="_blank"
                rel="noopener"
                className="chip"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 10,
                  minHeight: 52,
                  padding: "0 22px",
                  border: "1px solid #DDE2EC",
                  borderRadius: 10,
                  background: "#FFFFFF",
                  color: "#0E1B3D",
                  font: "600 18px var(--font-body)",
                  textDecoration: "none",
                }}
              >
                {waIcon(20, "#17766E")}
                WhatsApp us
              </a>
            </div>
            <p className="hm-dk" style={{ margin: 0, fontSize: 14, color: "#4A5675" }}>
              {region.name} · {region.phone}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

const legal = [
  { href: routes.privacy, label: "Privacy Policy" },
  { href: routes.terms, label: "Terms of Service" },
  { href: routes.smsTerms, label: "SMS Terms" },
  { href: routes.smsConsent, label: "SMS Consent" },
  { href: routes.refund, label: "Refund & Cancellation Policy" },
];
const offices = ["Gandhinagar, Gujarat, India", "Salt Lake City, Utah, USA", "IFZA Business Park, Dubai, UAE"];

/** Home's own footer (the shared SiteFooter is not used on Home). */
export function HomeFooter({ onRegion }: { onRegion: (id: RegionId) => void }) {
  const { region } = useRegion();
  return (
    <footer className="hm-ftr">
      <div className="wrap hm-ftr-in">
        <div className="hm-ftr-top">
          <div className="hm-fbrand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={media.logo} alt="Surely Placed" width={158} height={40} loading="lazy" />
            <p>A career transformation platform combining mentorship, applications, and analytics for measurable outcomes.</p>
            <span className="hm-mb" style={{ fontSize: 14, color: "#0E1B3D" }}>
              {region.name} · {region.phone}
            </span>
            <span className="hm-mb" style={{ fontSize: 14, color: "#4A5675", lineHeight: 1.6 }}>
              {offices[0]}
              <br />
              {offices[1]}
              <br />
              {offices[2]}
            </span>
            <div className="hm-dk" style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 15, color: "#0E1B3D" }}>
              <span>
                <a href={contact.phoneUsTel} style={{ color: "inherit", textDecoration: "none" }}>
                  {contact.phoneUs}
                </a>{" "}
                <span style={{ color: "#DDE2EC" }}>|</span>{" "}
                <a href={contact.phoneInTel} style={{ color: "inherit", textDecoration: "none" }}>
                  {contact.phoneIn}
                </a>
              </span>
              <span>
                <a href={`mailto:${contact.email}`} style={{ color: "#2857C4", textDecoration: "none" }}>
                  {contact.email}
                </a>{" "}
                <span style={{ color: "#DDE2EC" }}>|</span>{" "}
                <a href={`mailto:${contact.support}`} style={{ color: "#2857C4", textDecoration: "none" }}>
                  {contact.support}
                </a>
              </span>
            </div>
            <div className="hm-dk" style={{ display: "flex", gap: 18 }}>
              <a className="navl" href={contact.linkedin} target="_blank" rel="me noopener">
                LinkedIn
              </a>
              <a className="navl" href={contact.instagram} target="_blank" rel="me noopener">
                Instagram
              </a>
            </div>
          </div>
          <nav aria-label="Footer" className="hm-dk" style={{ flex: "1 1 200px", display: "flex", flexDirection: "column", gap: 2 }}>
            <span className="hm-flabel">Explore</span>
            {mainNav.map((n) => (
              <Link key={n.href} className="navl" href={n.href}>
                {n.label}
              </Link>
            ))}
            <Link className="navl" href={routes.dubai}>
              Dubai Programme
            </Link>
          </nav>
          <div className="hm-dk" style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 10 }}>
            <span className="hm-flabel">Offices</span>
            {offices.map((o) => (
              <span key={o} style={{ fontSize: 15, color: "#0E1B3D" }}>
                {o}
              </span>
            ))}
          </div>
          <div className="hm-dk" style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 12 }}>
            <span className="hm-flabel">Your region</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {regions.map((g) => {
                const sel = g.id === region.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={sel}
                    aria-label={g.name}
                    onClick={() => onRegion(g.id)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      minWidth: 44,
                      height: 44,
                      padding: "0 10px",
                      borderRadius: 12,
                      border: `1px solid ${sel ? "#2857C4" : "#DDE2EC"}`,
                      background: sel ? "#EEF3FC" : "#FFFFFF",
                      cursor: "pointer",
                      font: "600 13px var(--font-body)",
                      color: "#0E1B3D",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={g.flag} alt="" style={{ width: 22, height: 15, borderRadius: 2, objectFit: "cover", boxShadow: "0 0 0 1px rgba(14,27,61,.12)" }} />
                    {g.short}
                  </button>
                );
              })}
            </div>
            <span style={{ fontSize: 14, lineHeight: 1.5, color: "#4A5675" }}>
              {region.phone}
              <br />
              {region.office}
            </span>
          </div>
        </div>
        <div className="hm-fbot">
          <span>© 2026 Surely Placed. All rights reserved.</span>
          <div className="hm-flegal">
            {legal.map((l) => (
              <Link key={l.href} className="navl" href={l.href}>
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

/** Phone-only sticky Book A Call / WhatsApp bar. */
export function MobileBar({ onBook }: { onBook: () => void }) {
  return (
    <div
      className="hm-mbar sp-mbar"
      style={{
        position: "fixed",
        left: 12,
        right: 12,
        bottom: 12,
        zIndex: 60,
        gap: 8,
        padding: 8,
        background: "#FFFFFF",
        borderRadius: 20,
        boxShadow: "0 20px 60px rgba(14,27,61,.18)",
        alignItems: "center",
      }}
    >
      <span style={{ flex: 1, display: "flex" }}>
        <Button variant="primary" size="lg" onClick={onBook} style={{ width: "100%", justifyContent: "center" }}>
          Book A Call
        </Button>
      </span>
      <a
        href={contact.whatsapp}
        target="_blank"
        rel="noopener"
        aria-label="WhatsApp"
        style={{
          flex: "none",
          minWidth: 52,
          height: 52,
          padding: "0 14px",
          gap: 8,
          borderRadius: 14,
          background: "#E6F6F4",
          color: "#17766E",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          textDecoration: "none",
          font: "600 14px var(--font-body)",
        }}
      >
        {waIcon(22, "currentColor")}
        WhatsApp
      </a>
    </div>
  );
}

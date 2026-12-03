"use client";

import Link from "next/link";
import { contact, mainNav, media, regions, routes, type RegionId } from "@/lib/site";
import { useRegion } from "./region";

const label = { font: "600 12px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#4A5675", marginBottom: 6 } as const;

/** Shared footer: contacts, explore links, offices, region picker and legal links. */
export function SiteFooter({ onRegion }: { onRegion?: (id: RegionId) => void } = {}) {
  const { region, setRegion } = useRegion();
  const pick = (id: RegionId) => (onRegion ? onRegion(id) : setRegion(id));
  return (
    <footer style={{ background: "#FFFFFF", borderTop: "1px solid #DDE2EC", padding: "72px 0 96px" }}>
      <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 48 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 48, justifyContent: "space-between" }}>
          <div style={{ flex: "1 1 300px", maxWidth: 380, display: "flex", flexDirection: "column", gap: 18 }}>
            <Link href={routes.home} aria-label="Surely Placed home" style={{ alignSelf: "flex-start" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={media.logo} alt="Surely Placed" width={158} height={40} style={{ height: 40, width: "auto", display: "block" }} />
            </Link>
            <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6, color: "#4A5675" }}>
              A career transformation platform combining mentorship, applications, and analytics for measurable outcomes.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 15, color: "#0E1B3D" }}>
              <span>
                <a href={contact.phoneUsTel} style={{ color: "inherit", textDecoration: "none" }}>
                  {contact.phoneUs}
                </a>{" "}
                <span style={{ color: "#DDE2EC" }}>|</span>{" "}
                <a href={contact.phoneInTel} style={{ color: "inherit", textDecoration: "none" }}>
                  {contact.phoneIn}
                </a>
              </span>
              <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <a href={`mailto:${contact.email}`} style={{ textDecoration: "none" }}>
                  {contact.email}
                </a>
                <a href={`mailto:${contact.support}`} style={{ textDecoration: "none" }}>
                  {contact.support}
                </a>
              </span>
            </div>
            <div style={{ display: "flex", gap: 18 }}>
              <a className="navl" href={contact.linkedin} target="_blank" rel="me noopener">
                LinkedIn
              </a>
              <a className="navl" href={contact.instagram} target="_blank" rel="me noopener">
                Instagram
              </a>
              <a className="navl" href={contact.whatsapp} target="_blank" rel="noopener">
                WhatsApp
              </a>
            </div>
          </div>
          <nav aria-label="Footer" style={{ flex: "1 1 200px", display: "flex", flexDirection: "column", gap: 2 }}>
            <span style={label}>Explore</span>
            {mainNav.map((n) => (
              <Link key={n.href} className="navl" href={n.href}>
                {n.label}
              </Link>
            ))}
            <Link className="navl" href={routes.dubai}>
              Dubai Programme
            </Link>
            <Link className="navl" href={routes.bookACall}>
              Book A Call
            </Link>
          </nav>
          <div style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 10 }}>
            <span style={label}>Offices</span>
            <span style={{ fontSize: 15, color: "#0E1B3D" }}>Gandhinagar, Gujarat, India</span>
            <span style={{ fontSize: 15, color: "#0E1B3D" }}>Salt Lake City, Utah, USA</span>
            <span style={{ fontSize: 15, color: "#0E1B3D" }}>IFZA Business Park, Dubai, UAE</span>
          </div>
          <div style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 12 }}>
            <span style={label}>Your region</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {regions.map((g) => {
                const sel = g.id === region.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={sel}
                    aria-label={`${g.short} – change region (${g.name})`}
                    onClick={() => pick(g.id)}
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
              {region.phone} <br />
              {region.office}
            </span>
          </div>
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "16px 28px",
            justifyContent: "space-between",
            alignItems: "center",
            paddingTop: 28,
            borderTop: "1px solid #DDE2EC",
            fontSize: 14,
            color: "#4A5675",
          }}
        >
          <span>© 2026 Surely Placed. All rights reserved.</span>
          <nav aria-label="Legal" style={{ display: "flex", flexWrap: "wrap", gap: "4px 22px" }}>
            <Link className="navl" href={routes.privacy} style={{ fontSize: 14 }}>
              Privacy Policy
            </Link>
            <Link className="navl" href={routes.terms} style={{ fontSize: 14 }}>
              Terms of Service
            </Link>
            <Link className="navl" href={routes.smsTerms} style={{ fontSize: 14 }}>
              SMS Terms
            </Link>
            <Link className="navl" href={routes.smsConsent} style={{ fontSize: 14 }}>
              SMS Consent
            </Link>
            <Link className="navl" href={routes.refund} style={{ fontSize: 14 }}>
              Refund &amp; Cancellation Policy
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}

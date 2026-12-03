import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { contact, media } from "@/lib/site";
import { AFFIRM_DISCLOSURE } from "@/lib/affirm/api";

/**
 * Frame for /pay/affirm pages: brand header and support footer only. It deliberately has no site
 * analytics, marketing pixels or third-party scripts besides Affirm.js.
 */
export function PayShell({ children, sandbox = false }: { children: ReactNode; sandbox?: boolean }) {
  return (
    <div style={{ minHeight: "100dvh", background: "#F2F2F2", color: "#0E1B3D", fontFamily: "var(--font-body)", display: "flex", flexDirection: "column" }}>
      <header style={{ background: "#fff", borderBottom: "1px solid var(--border-subtle, #E5E7EB)" }}>
        <div style={{ ...container, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "14px 20px" }}>
          <Link href="/" aria-label="Surely Placed home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={media.logo} alt="Surely Placed" width={140} height={36} style={{ height: 34, width: "auto", display: "block" }} />
          </Link>
          <span style={{ fontSize: "var(--text-sm)", color: "var(--text-secondary)", display: "inline-flex", alignItems: "center", gap: 6 }}>
            <LockIcon /> Secure checkout
          </span>
        </div>
      </header>
      {sandbox && (
        <div role="status" style={{ background: "oklch(96% 0.04 75)", color: "oklch(40% 0.13 75)", textAlign: "center", padding: "8px 16px", fontSize: "var(--text-sm)", fontWeight: 600 }}>
          Test mode: Affirm sandbox. No real payment will be made.
        </div>
      )}
      <main id="main" style={{ ...container, flex: 1, width: "100%", padding: "32px 20px 48px", boxSizing: "border-box" }}>
        {children}
      </main>
      <footer style={{ borderTop: "1px solid var(--border-subtle, #E5E7EB)", background: "#fff" }}>
        <div style={{ ...container, padding: "18px 20px", fontSize: "var(--text-xs)", color: "var(--text-tertiary)", lineHeight: 1.6 }}>
          <p style={{ margin: "0 0 6px" }}>{AFFIRM_DISCLOSURE}</p>
          <p style={{ margin: 0 }}>
            Questions? <a href={`mailto:${contact.email}`} style={{ color: "var(--brand-primary)" }}>{contact.email}</a> ·{" "}
            <Link href="/terms-and-conditions" style={{ color: "inherit" }}>Terms</Link> ·{" "}
            <Link href="/privacy-policy" style={{ color: "inherit" }}>Privacy</Link> ·{" "}
            <Link href="/refund-cancellation-policy" style={{ color: "inherit" }}>Refunds</Link>
          </p>
        </div>
      </footer>
    </div>
  );
}

const container: CSSProperties = { maxWidth: 720, margin: "0 auto" };

function LockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" stroke="currentColor" strokeWidth="2" />
      <path d="M8 11V7a4 4 0 1 1 8 0v4" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function PayCard({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <section
      style={{
        background: "var(--surface-card)",
        borderRadius: "var(--radius-lg, 16px)",
        border: "1px solid var(--border-subtle, #E5E7EB)",
        padding: "clamp(20px, 4vw, 32px)",
        boxShadow: "var(--shadow-sm, none)",
        ...style,
      }}
    >
      {children}
    </section>
  );
}

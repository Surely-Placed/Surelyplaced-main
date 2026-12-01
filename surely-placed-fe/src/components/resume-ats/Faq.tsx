"use client";

import { useAccordion } from "@/components/site/hooks";

/** One-open-at-a-time FAQ accordion (first item open), as in the ResumeAts artboard. */
export function AtsFaqList({ items }: { items: { q: string; a: string }[] }) {
  const acc = useAccordion(0);
  return (
    <div style={{ flex: "2 1 520px", display: "flex", flexDirection: "column", borderTop: "1px solid #DDE2EC" }}>
      {items.map((it, i) => (
        <div key={i} className={`acc ${acc.isOpen(i) ? "open" : ""}`} style={{ borderBottom: "1px solid #DDE2EC" }}>
          <h3 style={{ margin: 0 }}>
            <button
              type="button"
              id={`faq-q${i}`}
              aria-expanded={acc.isOpen(i)}
              aria-controls={`faq-a${i}`}
              onClick={() => acc.toggle(i)}
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 20,
                minHeight: 76,
                padding: "18px 0",
                border: 0,
                background: "none",
                textAlign: "left",
                cursor: "pointer",
                font: "600 19px/1.35 var(--font-display)",
                color: "#0E1B3D",
              }}
            >
              {it.q}
              <span
                className="pl"
                aria-hidden="true"
                style={{ flex: "none", width: 40, height: 40, borderRadius: "50%", background: "#EEF3FC", color: "#2857C4", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </span>
            </button>
          </h3>
          <div className="ab" id={`faq-a${i}`} role="region" aria-labelledby={`faq-q${i}`}>
            <div>
              <p style={{ margin: 0, padding: "0 64px 24px 0", fontSize: 17, lineHeight: 1.65, color: "#4A5675" }}>{it.a}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

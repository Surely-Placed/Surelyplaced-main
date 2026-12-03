"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { contact, routes } from "@/lib/site";
import { useScrollFrame } from "./hooks";
import "@/app/styles/legal.css";

export type TocItem = { id: string; label: string };

/** Legal page frame: breadcrumb hero, sticky scroll-spy table of contents, contact card and article card. */
export function LegalLayout({
  title,
  crumb,
  updated,
  toc,
  children,
  titleSize = "clamp(40px, 4.2vw, 60px)",
}: {
  title: ReactNode;
  crumb: string;
  updated: string;
  toc: TocItem[];
  children: ReactNode;
  titleSize?: string;
}) {
  const [sec, setSec] = useState(0);
  useScrollFrame((_y, vh) => {
    let cur = 0;
    toc.forEach((t, i) => {
      const el = document.getElementById(t.id);
      if (el && el.getBoundingClientRect().top < vh * 0.35) cur = i;
    });
    setSec(cur);
  });

  return (
    <>
      <section style={{ padding: "clamp(48px, 6vw, 88px) 0 24px" }}>
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <Breadcrumb items={[{ href: routes.home, label: "Home" }]} current={crumb} />
          <h1 className="h1" style={{ fontSize: titleSize }}>
            {title}
          </h1>
          <p style={{ margin: 0, display: "inline-flex", alignItems: "center", gap: 10, fontSize: 15, color: "#4A5675" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#17766E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
            Last updated: {updated}
          </p>
        </div>
      </section>
      <section style={{ padding: "24px 0 clamp(72px, 8vw, 120px)" }}>
        <div className="wrap lgrid">
          <aside className="tocwrap" style={{ position: "sticky", top: 104, display: "flex", flexDirection: "column", gap: 16 }}>
            <details className="toc-disclosure">
              <summary>On this page ▾</summary>
              <nav aria-label="On this page" className="toc" style={{ display: "flex", flexDirection: "column", gap: 2, paddingBottom: 10 }}>
                {toc.map((t, i) => (
                  <a key={t.id} href={`#${t.id}`} className={sec === i ? "cur" : ""} aria-current={sec === i ? "location" : undefined}>
                    <span className="dot" aria-hidden="true" />
                    {t.label}
                  </a>
                ))}
              </nav>
            </details>
            <nav aria-label="On this page" className="toc" style={{ background: "#EEF1F6", borderRadius: 24, padding: 14, display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ padding: "6px 12px 10px", font: "600 12px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#4A5675" }}>
                On this page
              </span>
              {toc.map((t, i) => (
                <a key={t.id} href={`#${t.id}`} className={sec === i ? "cur" : ""} aria-current={sec === i ? "location" : undefined}>
                  <span className="dot" aria-hidden="true" />
                  {t.label}
                </a>
              ))}
            </nav>
            <div className="toc-q" style={{ background: "#0E1B3D", color: "#FFFFFF", borderRadius: 24, padding: 22, display: "flex", flexDirection: "column", gap: 10 }}>
              <span style={{ font: "600 18px var(--font-display)" }}>Questions?</span>
              <a href={`mailto:${contact.support}`} style={{ color: "#9FE3DC", textDecoration: "none", display: "inline-flex", gap: 8, alignItems: "center" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M3 7l9 6 9-6" />
                </svg>
                {contact.support}
              </a>
              <a href={contact.phoneUsTel} style={{ color: "#FFFFFF", textDecoration: "none", display: "inline-flex", gap: 8, alignItems: "center" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
                </svg>
                {contact.phoneUs}
              </a>
            </div>
          </aside>
          <article className="card" style={{ padding: "8px clamp(24px, 4vw, 56px)" }}>
            {children}
          </article>
        </div>
      </section>
    </>
  );
}

/** One numbered section of a legal article. The first one has no top rule. */
export function LegalSection({ id, title, first = false, children }: { id: string; title: ReactNode; first?: boolean; children: ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-h`}
      style={{
        borderTop: first ? undefined : "1px solid #E8ECF3",
        padding: "36px 0",
        scrollMarginTop: 110,
        display: "flex",
        flexDirection: "column",
        gap: 14,
      }}
    >
      <h2 id={`${id}-h`} style={{ margin: 0, font: "600 clamp(22px, 2vw, 26px)/1.25 var(--font-display)", color: "#0E1B3D" }}>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function LP({ children, style }: { children: ReactNode; style?: React.CSSProperties }) {
  return <p style={{ margin: 0, fontSize: 17, lineHeight: 1.7, color: "#2B3756", ...style }}>{children}</p>;
}

/** Teal-dot bullet list used throughout the legal pages. */
export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 10, fontSize: 17, lineHeight: 1.6, color: "#2B3756" }}>
      {items.map((it, i) => (
        <li key={i} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          <span aria-hidden="true" style={{ flex: "none", width: 7, height: 7, marginTop: 11, borderRadius: "50%", background: "#38BDB1" }} />
          <span>{it}</span>
        </li>
      ))}
    </ul>
  );
}

/** Breadcrumb trail used under every page hero. */
export function Breadcrumb({ items, current }: { items: { href: string; label: string }[]; current: string }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexWrap: "wrap", gap: 8, fontSize: 14, color: "#4A5675" }}>
        {items.map((it) => (
          <li key={it.href} style={{ display: "contents" }}>
            <span>
              <Link href={it.href} style={{ color: "#4A5675" }}>
                {it.label}
              </Link>
            </span>
            <span aria-hidden="true">/</span>
          </li>
        ))}
        <li aria-current="page" style={{ color: "#0E1B3D" }}>
          {current}
        </li>
      </ol>
    </nav>
  );
}

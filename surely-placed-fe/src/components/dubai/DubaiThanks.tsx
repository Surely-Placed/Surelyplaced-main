"use client";

import "@/app/styles/dubai.css";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, type BadgeTone } from "@/components/ds";
import { BookDialog, type BookDialogPrefill } from "@/components/home/BookDialog";
import { contact, media, routes } from "@/lib/site";
import { APPLICANT_KEY } from "./useApplication";

const steps: { title: string; body: string; status: string; tone: BadgeTone }[] = [
  { title: "A WhatsApp message from us", body: "Our team messages you within 24 hours to confirm your details.", status: "Next up", tone: "teal" },
  { title: "Your eligibility test link", body: "Take the test online via prepn.ai. The test fee is ₹6,000, and your score sets your scholarship.", status: "Then", tone: "neutral" },
  {
    title: "Your score and scholarship",
    body: "You see your score and your scholarship (up to 100% off the ₹7,00,000 + GST upfront fee) in writing before you pay anything.",
    status: "Then",
    tone: "neutral",
  },
];

/** /dubai/thank-you (DubaiThanks.dc.html): confirmation, next steps and the Book A Call request dialog. */
export function DubaiThanks() {
  const [sel, setSel] = useState(0);
  const [cal, setCal] = useState(false);
  const [prefill, setPrefill] = useState<BookDialogPrefill | undefined>();
  const closeCal = useCallback(() => setCal(false), []);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(APPLICANT_KEY);
      if (saved) setPrefill(JSON.parse(saved) as BookDialogPrefill);
    } catch {}
  }, []);

  return (
    <div
      className="db-root"
      style={{
        minHeight: "100vh",
        backgroundColor: "#F2F2F2",
        backgroundImage:
          "radial-gradient(circle, rgba(14,27,61,.11) 1px, transparent 1.4px), linear-gradient(rgba(14,27,61,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(14,27,61,.04) 1px, transparent 1px)",
        backgroundSize: "24px 24px, 120px 120px, 120px 120px",
        color: "#0E1B3D",
        fontFamily: "var(--font-body)",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        aria-hidden="true"
        className="glow"
        style={{
          position: "absolute",
          width: 640,
          height: 640,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(56,189,177,.28), rgba(56,189,177,0) 65%)",
          top: -240,
          right: -160,
        }}
      />
      <div
        aria-hidden="true"
        className="glow"
        style={{
          position: "absolute",
          width: 700,
          height: 700,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(40,87,196,.18), rgba(40,87,196,0) 65%)",
          bottom: -360,
          left: -220,
          animationDelay: "-8s",
        }}
      />

      <header
        style={{
          position: "relative",
          maxWidth: 1280,
          margin: "0 auto",
          padding: "20px clamp(20px, 4vw, 48px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
        }}
      >
        <Link href={routes.home} aria-label="Surely Placed home" style={{ display: "inline-flex", minHeight: 44, alignItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={media.logo} alt="Surely Placed" style={{ height: 38, width: "auto" }} />
        </Link>
        <Link className="tlink" href={routes.dubai}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5M11 18l-6-6 6-6" />
          </svg>
          Back to the programme
        </Link>
      </header>

      <main
        id="main"
        style={{
          position: "relative",
          maxWidth: 1080,
          margin: "0 auto",
          padding: "clamp(40px, 6vw, 88px) clamp(20px, 4vw, 48px) 120px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 28,
          textAlign: "center",
        }}
      >
        <div className="db-pop" style={{ position: "relative", width: 96, height: 96 }}>
          <span className="pulse" style={{ position: "absolute", inset: 22, borderRadius: "50%", background: "#38BDB1" }} />
          <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" style={{ position: "relative" }}>
            <circle cx="48" cy="48" r="44" fill="#FFFFFF" />
            <circle cx="48" cy="48" r="44" fill="none" stroke="#38BDB1" strokeWidth="4" className="db-draw" pathLength={1} />
            <path
              d="M30 49l12 12 24-26"
              fill="none"
              stroke="#2857C4"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="db-draw"
              pathLength={1}
              style={{ animationDelay: ".7s" }}
            />
          </svg>
        </div>
        <p
          className="db-tvin"
          style={{
            margin: 0,
            font: "600 12px var(--font-body)",
            letterSpacing: ".08em",
            textTransform: "uppercase",
            color: "#2857C4",
            animationDelay: ".2s",
          }}
        >
          Dubai Residency Job Migration Programme · Batch 1
        </p>
        <h1
          className="db-tvin"
          style={{
            margin: 0,
            fontFamily: "var(--font-display)",
            fontWeight: 600,
            fontSize: "clamp(40px, 5.4vw, 72px)",
            lineHeight: 1.04,
            letterSpacing: "-0.02em",
            color: "#0E1B3D",
            animationDelay: ".3s",
          }}
        >
          You’re in. <span style={{ color: "#2857C4" }}>Here’s what happens next.</span>
        </h1>

        <ol
          style={{
            listStyle: "none",
            margin: "20px 0 0",
            padding: 0,
            width: "100%",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))",
            gap: 20,
            textAlign: "left",
          }}
        >
          {steps.map((s, i) => (
            <li key={s.title} className="db-tvin" style={{ animationDelay: 0.45 + i * 0.12 + "s" }}>
              <button
                type="button"
                className="db-stepc"
                onClick={() => setSel(i)}
                aria-pressed={sel === i}
                style={{
                  width: "100%",
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  gap: 18,
                  padding: 28,
                  borderRadius: 28,
                  border: `2px solid ${sel === i ? "#2857C4" : "transparent"}`,
                  background: "#FFFFFF",
                  boxShadow: "0 20px 60px rgba(14,27,61,.08)",
                  textAlign: "left",
                  cursor: "pointer",
                  font: "inherit",
                  color: "#0E1B3D",
                }}
              >
                <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
                  <span
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: "50%",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      font: "600 18px var(--font-display)",
                      background: i === 0 ? "#2857C4" : "#EEF3FC",
                      color: i === 0 ? "#FFFFFF" : "#2857C4",
                    }}
                  >
                    {i + 1}
                  </span>
                  <Badge tone={s.tone}>{s.status}</Badge>
                </span>
                <span style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 22, lineHeight: 1.25, letterSpacing: "-0.01em" }}>{s.title}</span>
                <span style={{ fontSize: 16, lineHeight: 1.55, color: "#4A5675" }}>{s.body}</span>
              </button>
            </li>
          ))}
        </ol>

        <div
          className="db-tvin"
          style={{
            width: "100%",
            boxSizing: "border-box",
            marginTop: 12,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 20,
            padding: "24px 28px",
            borderRadius: 28,
            background: "#FFFFFF",
            boxShadow: "0 20px 60px rgba(14,27,61,.08)",
            textAlign: "left",
            animationDelay: ".9s",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                background: "#EEF3FC",
                color: "#2857C4",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
            </span>
            <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span style={{ font: "600 18px var(--font-body)", color: "#0E1B3D" }}>Want to talk it through?</span>
              <span style={{ fontSize: 15, color: "#4A5675" }}>Tell us when suits you and our Dubai team will reach out.</span>
            </span>
          </div>
          <Button
            variant="primary"
            size="lg"
            onClick={() => setCal(true)}
          >
            Book A Call
          </Button>
        </div>

        <p className="db-tvin" style={{ margin: "8px 0 0", fontSize: 15, lineHeight: 1.6, color: "#4A5675", animationDelay: "1s" }}>
          No message yet? WhatsApp{" "}
          <a href={contact.whatsapp} target="_blank" rel="noopener">
            {contact.phoneUs}
          </a>{" "}
          or email <a href={`mailto:${contact.email}`}>{contact.email}</a>.
        </p>
      </main>

      <BookDialog open={cal} onClose={closeCal} source={routes.dubaiThanks} prefill={prefill} details={{ "Request type": "Dubai programme call" }} />
    </div>
  );
}

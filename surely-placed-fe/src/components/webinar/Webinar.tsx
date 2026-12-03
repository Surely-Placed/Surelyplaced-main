"use client";

import Link from "next/link";
import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import "@/app/styles/webinar.css";
import { useAccordion } from "@/components/site/hooks";
import { routes } from "@/lib/site";
import { previewVideo, wbFaqs } from "./data";
import { RegisterForm, WaitlistForm, WebinarStatusProvider, useWebinarStatus } from "./Signup";

/* ---------------- Icons ---------------- */
function Bell({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
      <path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
    </svg>
  );
}
function Check({ size, sw = 2.4 }: { size: number; sw?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}
function Bolt() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2857C4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
    </svg>
  );
}
function NotifyLink({ size = "lg", variant = "p" }: { size?: "lg" | "md"; variant?: "p" | "t" }) {
  const { active } = useWebinarStatus();
  return (
    <a className={`btn btn-${variant} btn-${size}`} href="#notify">
      <Bell size={size === "lg" ? 20 : 18} /> {active ? "Reserve my seat" : "Notify me"}
    </a>
  );
}

/* ---------------- Hero notify card ---------------- */
function NotifyCard() {
  const { active, datetimeLabel, seatsLeft } = useWebinarStatus();
  const [done, setDone] = useState<{ message: string; email: string; registered: boolean } | null>(null);

  return (
    <div
      id="notify"
      style={{
        position: "relative",
        overflow: "hidden",
        scrollMarginTop: 110,
        borderRadius: 34,
        background: "#0E1B3D",
        color: "#FFFFFF",
        padding: "clamp(28px, 3.4vw, 48px)",
        display: "flex",
        flexDirection: "column",
        gap: 22,
        boxShadow: "0 30px 80px rgba(14,27,61,.22)",
      }}
    >
      <div
        aria-hidden="true"
        className="glow"
        style={{ position: "absolute", width: 420, height: 420, right: -160, top: -180, borderRadius: "50%", background: "radial-gradient(circle, rgba(56,189,177,.4), rgba(56,189,177,0) 70%)" }}
      />
      <span
        style={{
          position: "relative",
          width: 60,
          height: 60,
          borderRadius: 20,
          background: "rgba(255,255,255,.1)",
          color: "#9FE3DC",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Bell size={28} />
      </span>
      <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 10 }}>
        {active ? (
          <>
            <h2 style={{ margin: 0, font: "600 clamp(26px, 2.4vw, 34px)/1.15 var(--font-display)", color: "#FFFFFF" }}>
              {datetimeLabel ? `Next live webinar: ${datetimeLabel}` : "Registration for the next live webinar is open."}
            </h2>
            <p style={{ margin: 0, fontSize: 17, lineHeight: 1.6, color: "#D6DDEB" }}>
              Reserve your seat and we’ll email your confirmation.{seatsLeft != null ? ` ${seatsLeft} seat${seatsLeft === 1 ? "" : "s"} left.` : ""}
            </p>
          </>
        ) : (
          <>
            <h2 style={{ margin: 0, font: "600 clamp(26px, 2.4vw, 34px)/1.15 var(--font-display)", color: "#FFFFFF" }}>The next live webinar is being lined up.</h2>
            <p style={{ margin: 0, fontSize: 17, lineHeight: 1.6, color: "#D6DDEB" }}>Drop your email and we’ll notify you as soon as the next webinar is scheduled.</p>
          </>
        )}
      </div>
      <div style={{ position: "relative" }}>
        {!done && (active ? <RegisterForm onDone={(message, email) => setDone({ message, email, registered: true })} /> : <WaitlistForm onDone={(message, email) => setDone({ message, email, registered: false })} />)}
        {done && (
          <div className="vin" role="status" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <span style={{ width: 56, height: 56, borderRadius: "50%", background: "#38BDB1", color: "#FFFFFF", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
              <Check size={28} sw={2.6} />
            </span>
            <span style={{ font: "600 22px var(--font-display)", color: "#FFFFFF" }}>{done.registered ? "You’re registered." : "You’re on the list."}</span>
            <span style={{ fontSize: 16, lineHeight: 1.55, color: "#D6DDEB" }}>
              {done.message || (done.registered ? `We’ve emailed your confirmation to ${done.email}.` : `We’ll email ${done.email} as soon as the next webinar is lined up.`)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Modules (tabs) ---------------- */
const MODS: [string, string, string[]][] = [
  [
    "Understand How Companies Actually Hire for Tech Roles Today",
    "The tech job market has changed dramatically, and applying the same way you did a year ago simply does not work anymore. During this webinar, you will discover:",
    [
      "What recruiters and hiring managers actually look for",
      "Why qualified candidates are not getting interview calls",
      "How AI is reshaping hiring across tech roles",
      "The biggest hiring trends that will define the next few years",
    ],
  ],
  [
    "Learn How to Stand Out and Get More Interview Calls",
    "Getting interviews is not about sending more applications. It is about presenting yourself the right way. We will show you how to:",
    [
      "Build a resume that gets shortlisted",
      "Optimize your LinkedIn and GitHub profile",
      "Navigate ATS systems with confidence",
      "Apply strategically instead of blindly sending hundreds of applications",
      "Position yourself as a stronger candidate for today’s competitive tech job market",
    ],
  ],
  [
    "Master the Interview Process with Confidence",
    "Whether you are interviewing for Software Development, Data, Cloud, AI, QA, Cybersecurity, DevOps, or other tech roles, you will understand what companies expect at every stage of the hiring journey. You will gain insights into:",
    [
      "Online coding assessments and technical evaluations",
      "Technical interview strategies and problem-solving approaches",
      "HR and behavioral interviews",
      "The most common mistakes candidates make, and how to avoid them",
      "Practical techniques to improve your interview performance and confidence",
    ],
  ],
  [
    "Leave with a Clear Roadmap to Land Your Next Tech Role",
    "Stop jumping between random YouTube videos, blogs, and conflicting advice. You will leave with a structured action plan that tells you exactly what to focus on and what to ignore. Plus, you will receive:",
    [
      "Surely Placed Career Playbook",
      "30-60-90 Day Career Roadmap",
      "Resume and LinkedIn Optimization Checklists",
      "AI Learning Resources",
      "Job Application Tracker",
      "Curated Interview Preparation and Practice Resources",
    ],
  ],
];

function Modules() {
  const [mod, setMod] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const cur = MODS[mod];

  // Arrow-key navigation between tabs (WAI-ARIA tabs pattern).
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = MODS.length;
    let next = -1;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") next = (i + 1) % n;
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = (i - 1 + n) % n;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    if (next < 0) return;
    e.preventDefault();
    setMod(next);
    tabs.current[next]?.focus();
  };

  return (
    <section className="sec rv" style={{ background: "#FFFFFF" }}>
      <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 44 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 760 }}>
          <p className="eyb">What You’ll Walk Away With</p>
          <h2 className="h2">A complete system for today’s tech hiring market</h2>
          <p className="lead">
            One live session covering how companies hire, how to stand out, how to interview with confidence, and the exact roadmap and resources to land your next tech role.
          </p>
        </div>
        <div className="wb-modgrid">
          <div role="tablist" aria-label="Webinar modules" aria-orientation="vertical" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {MODS.map((m, i) => {
              const sel = mod === i;
              return (
                <button
                  key={m[0]}
                  ref={(el) => {
                    tabs.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`modtab${i}`}
                  aria-selected={sel}
                  aria-controls="modpanel"
                  tabIndex={sel ? 0 : -1}
                  onClick={() => setMod(i)}
                  onKeyDown={(e) => onKey(e, i)}
                  style={{
                    display: "flex",
                    gap: 16,
                    alignItems: "center",
                    textAlign: "left",
                    padding: "20px 22px",
                    borderRadius: 22,
                    border: `1px solid ${sel ? "#2857C4" : "#DDE2EC"}`,
                    background: sel ? "#FFFFFF" : "transparent",
                    cursor: "pointer",
                    transition: "background .25s, border-color .25s, box-shadow .25s",
                    boxShadow: sel ? "0 20px 50px rgba(14,27,61,.08)" : "none",
                  }}
                >
                  <span className="wb-num" style={{ font: "600 22px var(--font-display)", color: sel ? "#2857C4" : "#8A94A8" }}>0{i + 1}</span>
                  <span style={{ font: "600 18px/1.3 var(--font-display)", color: "#0E1B3D" }}>{m[0]}</span>
                </button>
              );
            })}
          </div>
          <div
            id="modpanel"
            role="tabpanel"
            aria-labelledby={`modtab${mod}`}
            className="vin"
            style={{ borderRadius: 30, background: "#F6F8FB", padding: "clamp(28px, 3.4vw, 48px)", display: "flex", flexDirection: "column", gap: 20 }}
          >
            <span style={{ font: "600 64px/1 var(--font-display)", color: "#DDE2EC" }}>0{mod + 1}</span>
            <h3 className="h3" style={{ fontSize: 26 }}>
              {cur[0]}
            </h3>
            <p className="p">{cur[1]}</p>
            <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12 }}>
              {cur[2].map((t) => (
                <li key={t} style={{ display: "flex", gap: 12, alignItems: "flex-start", fontSize: 17, lineHeight: 1.5 }}>
                  <span
                    style={{
                      flex: "none",
                      width: 26,
                      height: 26,
                      borderRadius: 8,
                      background: "#E6F6F4",
                      color: "#17766E",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Check size={18} />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
            <div>
              <NotifyLink size="md" />
            </div>
          </div>
        </div>
        <div className="wb-acc">
          {MODS.map((m, i) => (
            <div key={m[0]} className={`acc${mod === i ? " open" : ""}`}>
              <h3 style={{ margin: 0 }}>
                <button type="button" className="wb-accbtn" aria-expanded={mod === i} onClick={() => setMod(i)}>
                  <span className="wb-num" style={{ font: "600 18px var(--font-display)", color: mod === i ? "#2857C4" : "#8A94A8" }}>
                    0{i + 1}
                  </span>
                  <span>{m[0]}</span>
                </button>
              </h3>
              <div className="ab">
                <div style={{ padding: "4px 18px 18px 68px", display: "flex", flexDirection: "column", gap: 12 }}>
                  <p className="p" style={{ margin: 0 }}>{m[1]}</p>
                  <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 }}>
                    {m[2].map((t) => (
                      <li key={t} style={{ fontSize: 15, lineHeight: 1.5, color: "#4A5675" }}>{t}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- FAQ ---------------- */
function Faq() {
  const acc = useAccordion(0);
  return (
    <section id="faq" className="sec rv" style={{ scrollMarginTop: 88 }}>
      <div className="wrap" style={{ display: "flex", flexWrap: "wrap", gap: 56 }}>
        <div className="sp-stickytitle" style={{ flex: "1 1 320px", maxWidth: 420, display: "flex", flexDirection: "column", gap: 16, alignSelf: "flex-start" }}>
          <p className="eyb">FAQ</p>
          <h2 className="h2">
            Frequently asked <br />
            questions
          </h2>
        </div>
        <div style={{ flex: "2 1 520px", display: "flex", flexDirection: "column", borderTop: "1px solid #DDE2EC" }}>
          {wbFaqs.map((f, i) => (
            <div key={f.q} className={`acc ${acc.isOpen(i) ? "open" : ""}`} style={{ borderBottom: "1px solid #DDE2EC" }}>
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
                  {f.q}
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
                  <p style={{ margin: 0, padding: "0 64px 24px 0", fontSize: 17, lineHeight: 1.65, color: "#4A5675" }}>{f.a}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Static data ---------------- */
const chips = ["Live, instructor-led", "Career Playbook included", "Recording included", "Live Q&A"];
const audience = [
  "Final-year & master’s students",
  "Fresh graduates",
  "Engineers, 0–5 years",
  "Career switchers & bootcamp grads",
  "F\u20111 · OPT · STEM OPT · H\u20111B",
  "US citizens & green card holders",
];
const valueStack: [string, string][] = [
  ["Live webinar + recording + Q&A", "$99"],
  ["Software Career Playbook: resume, ATS template, LinkedIn & GitHub", "$39"],
  ["30/60/90-day roadmap + application tracker", "$29"],
  ["Curated resource library: DSA, system design, AI", "$49"],
];

const glow = (s: CSSProperties): CSSProperties => ({ position: "absolute", borderRadius: "50%", ...s });

/* ---------------- Page ---------------- */
function HeroEyebrow() {
  const { active, datetimeLabel } = useWebinarStatus();
  const rest = active && datetimeLabel ? datetimeLabel : "Next date coming soon";
  return (
    <span className="wb-eyb">
      <span>Live Webinar</span>
      <span aria-hidden="true">·</span>
      <span>{rest}</span>
    </span>
  );
}

export function Webinar() {
  return (
    <WebinarStatusProvider>
      <WebinarContent />
    </WebinarStatusProvider>
  );
}

function WebinarContent() {
  return (
    <>
      {/* ============ HERO ============ */}
      <section style={{ position: "relative", overflow: "hidden", padding: "clamp(56px, 7vw, 104px) 0" }}>
        <div
          aria-hidden="true"
          className="glow"
          style={glow({ width: 760, height: 760, left: -280, top: -320, background: "radial-gradient(circle, rgba(40,87,196,.14), rgba(40,87,196,0) 70%)" })}
        />
        <div
          className="wrap"
          style={{
            position: "relative",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 480px), 1fr))",
            gap: "clamp(40px, 5vw, 72px)",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <p className="eyb" style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
              <span aria-hidden="true" style={{ position: "relative", width: 10, height: 10 }}>
                <span className="pulse" style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "#38BDB1" }} />
                <span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "#38BDB1" }} />
              </span>
              <HeroEyebrow />
            </p>
            <h1 className="h1" style={{ fontSize: "clamp(38px, 3.9vw, 54px)" }}>
              Stop <span style={{ whiteSpace: "nowrap" }}>mass-applying.</span> <br />
              <span style={{ color: "#2857C4" }}>Start getting interviews.</span>
            </h1>
            <p className="lead">
              200 applications and silence isn’t a work-ethic problem. It’s a system problem. In one live session, learn the exact system engineers now at Amazon, Google, and
              Microsoft used to get shortlisted, crack interviews, and stay ahead of AI-driven hiring.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {chips.map((c) => (
                <span key={c} className="chip">
                  <Bolt />
                  {c}
                </span>
              ))}
            </div>
          </div>
          <NotifyCard />
        </div>
      </section>

      {/* ============ WHY ============ */}
      <section className="sec rv" style={{ background: "#FFFFFF" }}>
        <div
          className="wrap"
          style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 440px), 1fr))", gap: "clamp(32px, 5vw, 72px)", alignItems: "center" }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <p className="eyb">Why You’re Not Hearing Back</p>
            <h2 className="h2">Knowing Java or Python isn’t enough anymore.</h2>
            <p className="lead">
              Companies now screen for ATS-ready resumes, GitHub portfolios, LinkedIn branding, system design, and AI-assisted development. Most candidates never learn this. So
              they apply hundreds of times and hear nothing back. This webinar teaches all of it, in one evening.
            </p>
            <div>
              <NotifyLink />
            </div>
          </div>
          <ul
            style={{
              margin: 0,
              padding: "clamp(24px, 3vw, 36px)",
              listStyle: "none",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
              gap: 10,
              borderRadius: 30,
              background: "#F6F8FB",
            }}
          >
            {audience.map((a) => (
              <li key={a} style={{ display: "flex", gap: 12, alignItems: "center", padding: 16, borderRadius: 18, background: "#FFFFFF", font: "500 16px var(--font-body)" }}>
                <span
                  style={{
                    flex: "none",
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    background: "#E6F6F4",
                    color: "#17766E",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Check size={18} />
                </span>
                {a}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ============ PREVIEW ============ */}
      <section className="sec rv">
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 32, alignItems: "center", textAlign: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 720, alignItems: "center" }}>
            <p className="eyb">2-Minute Preview</p>
            <h2 className="h2">Watch this before your next application</h2>
            <p className="lead">Quick roadmap from the webinar. It plays right here on the page.</p>
          </div>
          <a
            href={previewVideo.url}
            target="_blank"
            rel="noopener"
            aria-label="Play the 2-minute webinar preview on YouTube"
            className="lift"
            style={{
              position: "relative",
              display: "block",
              width: "100%",
              maxWidth: 980,
              aspectRatio: "16 / 9",
              borderRadius: 30,
              overflow: "hidden",
              background: "radial-gradient(120% 120% at 20% 10%, #2857C4 0%, #0E1B3D 60%)",
              boxShadow: "0 30px 80px rgba(14,27,61,.2)",
              textDecoration: "none",
            }}
          >
            <span
              aria-hidden="true"
              className="glow"
              style={glow({ width: 520, height: 520, right: -120, bottom: -220, background: "radial-gradient(circle, rgba(56,189,177,.45), rgba(56,189,177,0) 70%)" })}
            />
            <span
              className="wb-pvtitle"
              style={{ position: "absolute", left: 36, top: 32, right: 36, display: "flex", flexDirection: "column", gap: 8, textAlign: "left", color: "#FFFFFF" }}
            >
              <span style={{ font: "600 12px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#9FE3DC" }}>Surely Placed · Webinar preview</span>
              <span style={{ font: "600 clamp(24px, 3vw, 40px)/1.1 var(--font-display)", maxWidth: 560 }}>Stop mass-applying. Start getting interviews.</span>
            </span>
            <span
              aria-hidden="true"
              className="wb-pvplay"
              style={{
                position: "absolute",
                left: "50%",
                top: "56%",
                width: 96,
                height: 96,
                margin: "-48px 0 0 -48px",
                borderRadius: "50%",
                background: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 18px 44px rgba(0,0,0,.3)",
              }}
            >
              <svg width="32" height="32" viewBox="0 0 24 24" fill="#2857C4">
                <path d="M8 5l12 7-12 7z" />
              </svg>
            </span>
            <span style={{ position: "absolute", right: 28, bottom: 24, display: "inline-flex", alignItems: "center", gap: 8, color: "#D6DDEB", fontSize: 14 }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>{" "}
              2:00 · YouTube{" "}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14 4h6v6M20 4l-9 9" />
                <path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
              </svg>
            </span>
          </a>
        </div>
      </section>

      {/* ============ MODULES ============ */}
      <Modules />

      {/* ============ VALUE STACK ============ */}
      <section className="sec rv">
        <div className="wrap">
          <div
            style={{
              position: "relative",
              overflow: "hidden",
              borderRadius: 34,
              background: "#0E1B3D",
              padding: "clamp(32px, 5vw, 72px)",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 380px), 1fr))",
              gap: "clamp(28px, 4vw, 64px)",
              alignItems: "center",
            }}
          >
            <div
              aria-hidden="true"
              className="glow"
              style={glow({ width: 560, height: 560, left: -200, bottom: -280, background: "radial-gradient(circle, rgba(40,87,196,.55), rgba(40,87,196,0) 70%)" })}
            />
            <h2 className="h2" style={{ position: "relative", color: "#FFFFFF" }}>
              Everything you need to land more interviews.
            </h2>
            <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 18 }}>
              <ul style={{ margin: 0, padding: 0, listStyle: "none", fontSize: 16 }}>
                {valueStack.map(([label, price]) => (
                  <li key={label} style={{ display: "flex", justifyContent: "space-between", gap: 16, padding: "16px 0", borderBottom: "1px solid rgba(255,255,255,.12)" }}>
                    <span style={{ display: "flex", gap: 12, color: "#FFFFFF" }}>
                      <span style={{ color: "#9FE3DC", flex: "none" }}>
                        <Check size={18} />
                      </span>
                      {label}
                    </span>
                    <span style={{ color: "#9FB0CF", textDecoration: "line-through" }}>{price}</span>
                  </li>
                ))}
              </ul>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", color: "#FFFFFF" }}>
                <span style={{ fontSize: 16, color: "#D6DDEB" }}>
                  Total value <span style={{ textDecoration: "line-through" }}>$216</span>
                </span>
                <span style={{ font: "600 40px var(--font-display)", color: "#9FE3DC" }}>Free</span>
              </div>
              <NotifyLink />
            </div>
          </div>
        </div>
      </section>

      {/* ============ INSTRUCTOR ============ */}
      <section className="sec rv" style={{ paddingTop: 0 }}>
        <div className="wrap wb-insgrid">
          <div className="card" style={{ padding: 36, display: "flex", flexDirection: "column", alignItems: "center", gap: 18, textAlign: "center" }}>
            <span
              aria-hidden="true"
              style={{
                width: 132,
                height: 132,
                borderRadius: "50%",
                background: "linear-gradient(135deg, #2857C4, #38BDB1)",
                color: "#FFFFFF",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                font: "600 44px var(--font-display)",
                boxShadow: "0 20px 50px rgba(40,87,196,.3)",
              }}
            >
              DJ
            </span>
            <span style={{ font: "600 22px var(--font-display)" }}>Dhiraj Kumar Jain</span>
            <span style={{ fontSize: 15, lineHeight: 1.5, color: "#4A5675" }}>Software Engineer, AWS · Distributed storage &amp; search systems · OpenSearch contributor</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <p className="eyb">Meet Your Instructor</p>
            <h2 className="h2" style={{ fontSize: "clamp(30px, 3vw, 42px)" }}>
              Dhiraj Kumar Jain
            </h2>
            <p className="lead">
              Dhiraj builds large-scale distributed systems at AWS and contributes to open source. He teaches the hiring process the way it works inside big tech: what gets a resume
              shortlisted, what interviewers actually score you on, and how AI is reshaping both.
            </p>
            <blockquote style={{ margin: 0, paddingLeft: 18, borderLeft: "3px solid #38BDB1", font: "600 20px/1.4 var(--font-display)" }}>
              His approach: replace guesswork with a system. System beats luck. Every time.
            </blockquote>
            <div>
              <NotifyLink size="md" />
            </div>
          </div>
        </div>
      </section>

      {/* ============ FAQ ============ */}
      <Faq />

      {/* ============ BOOKEND ============ */}
      <section className="sec rv" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div
            style={{
              position: "relative",
              overflow: "hidden",
              borderRadius: 34,
              background: "#FFFFFF",
              padding: "clamp(48px, 6vw, 88px) clamp(28px, 5vw, 72px)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              gap: 22,
              boxShadow: "0 30px 80px rgba(14,27,61,.08)",
            }}
          >
            <div
              aria-hidden="true"
              className="glow"
              style={glow({ width: 520, height: 520, left: -160, top: -260, background: "radial-gradient(circle, rgba(56,189,177,.22), rgba(56,189,177,0) 70%)" })}
            />
            <div
              aria-hidden="true"
              className="glow"
              style={glow({
                width: 560,
                height: 560,
                right: -200,
                bottom: -300,
                background: "radial-gradient(circle, rgba(40,87,196,.18), rgba(40,87,196,0) 70%)",
                animationDelay: "-9s",
              })}
            />
            <h2 className="h2" style={{ position: "relative", maxWidth: 860, fontSize: "clamp(36px, 4.4vw, 60px)", lineHeight: 1.06 }}>
              Your next offer starts with <span style={{ color: "#2857C4" }}>better preparation.</span>
            </h2>
            <p className="lead" style={{ position: "relative", maxWidth: 640 }}>
              Don’t spend another six months guessing. Drop your email to hear when the next live webinar is lined up, or book a call for personalized career guidance.
            </p>
            <div style={{ position: "relative", display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
              <NotifyLink />
              <Link className="btn btn-o btn-lg" href={routes.bookACall}>
                Book A Call
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

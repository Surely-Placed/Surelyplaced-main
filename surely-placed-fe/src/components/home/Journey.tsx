"use client";

import { useRef, type MutableRefObject } from "react";
import { Badge } from "@/components/ds";
import { useScrollFrame } from "@/components/site/hooks";
import { MOBILE_QUERY } from "./hooks";

const steps = [
  {
    t: "Join The Right Cohort",
    d: "Choose a cohort aligned to your DROPS level and goals, and start learning with mentors who’ve already walked your path.",
  },
  {
    t: "Build Your Resume & Portfolio",
    d: "Create ATS-friendly resumes and mentor-reviewed portfolios that highlight real projects and match global hiring expectations.",
  },
  {
    t: "Application Engine Kicks In",
    d: "Our team applies on your behalf, tracks shortlists, and builds your interview funnel while you focus fully on preparation.",
  },
  {
    t: "Prepare, Interview & Improve",
    d: "Take mock interviews, get analytics-backed fix plans, secure offers, and receive guidance through your first 90 days.",
  },
];

const card = {
  position: "absolute",
  left: "50%",
  top: "50%",
  transform: "translate(-50%, -50%)",
  padding: 24,
  background: "#FFFFFF",
  borderRadius: 26,
  boxShadow: "0 20px 60px rgba(14,27,61,.10)",
  display: "flex",
  flexDirection: "column",
} as const;
const avatar = (txt: string, bg: string, fg: string, first = false, size = 14) => (
  <span
    style={{
      width: 44,
      height: 44,
      borderRadius: "50%",
      background: bg,
      color: fg,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      font: `600 ${size}px var(--font-body)`,
      boxShadow: "0 0 0 3px #FFFFFF",
      marginLeft: first ? 0 : -10,
    }}
  >
    {txt}
  </span>
);
const row = (a: string, b: string) => (
  <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 14px", borderRadius: 14, background: "#F6F8FB", font: "400 14px var(--font-body)", color: "#4A5675" }}>
    <span>{a}</span>
    <span style={{ fontWeight: 600, color: "#0E1B3D" }}>{b}</span>
  </div>
);
const line = (w: string, bg: string) => <span style={{ width: w, height: 6, borderRadius: 3, background: bg }} />;
const bar = (h: string, bg: string) => <span style={{ flex: 1, height: h, borderRadius: "8px 8px 4px 4px", background: bg }} />;
const stage = (label: string, bg: string, w: string) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    <div style={{ display: "flex", justifyContent: "space-between", font: "400 13px var(--font-body)", color: "#4A5675" }}>
      <span>{label}</span>
    </div>
    <span style={{ height: 10, borderRadius: 5, background: bg, width: w }} />
  </div>
);
const check = (stroke: string, w: number) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 6L9 17l-5-5" />
  </svg>
);

/**
 * Start Your Journey: on desktop the active step follows the scroll (the teal path fills) and the sticky
 * visual swaps; on phones the steps are tapped through.
 */
export function Journey({ step, setStep, onPick, lock }: { step: number; setStep: (i: number) => void; onPick: (i: number) => void; lock: MutableRefObject<number> }) {
  const sec = useRef<HTMLElement>(null);

  useScrollFrame((_y, vh) => {
    const j = sec.current;
    if (!j || Date.now() < lock.current || window.matchMedia(MOBILE_QUERY).matches) return;
    const se = document.scrollingElement || document.documentElement;
    if (se.scrollHeight - vh <= 0) return;
    const jr = j.getBoundingClientRect();
    if (!(jr.top < vh * 0.5 && jr.bottom > vh * 0.5)) return;
    let best = Infinity;
    let next = step;
    for (let i = 0; i < steps.length; i++) {
      const el = document.getElementById("step-" + i);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const d = Math.abs((r.top + r.bottom) / 2 - vh * 0.5);
      if (d < best - 24) {
        best = d;
        next = i;
      }
    }
    if (next !== step) setStep(next);
  });

  const jv = (i: number) => `hm-jv ${step === i ? "on" : "off"}`;

  return (
    <section id="journey" ref={sec} className="rv hm-sec" style={{ background: "#FFFFFF" }}>
      <div className="wrap hm-jin">
        <div className="hm-shead">
          <p className="hm-eyb">Start Your Journey</p>
          <h2 className="hm-h2">Join, Build, Apply, Succeed</h2>
          <p className="hm-lead">Structured career coaching with resume creation, analytics, and buddy-led practice at every step.</p>
        </div>
        <div className="hm-jrow">
          {/* sticky visual */}
          <div className="hm-dk" style={{ flex: "1 1 460px", position: "sticky", top: 120, minWidth: 0 }}>
            <div
              aria-hidden="true"
              style={{
                position: "relative",
                height: 500,
                borderRadius: 34,
                overflow: "hidden",
                backgroundColor: "#F2F2F2",
                backgroundImage:
                  "radial-gradient(circle, rgba(14,27,61,.11) 1px, transparent 1.4px), linear-gradient(rgba(14,27,61,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(14,27,61,.04) 1px, transparent 1px)",
                backgroundSize: "22px 22px, 110px 110px, 110px 110px",
              }}
            >
              <div
                className="glow"
                style={{
                  position: "absolute",
                  width: 380,
                  height: 380,
                  borderRadius: "50%",
                  background: "radial-gradient(circle, rgba(56,189,177,.28), rgba(56,189,177,0) 65%)",
                  right: -80,
                  top: -80,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: 28,
                  top: 24,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  font: "600 12px var(--font-body)",
                  letterSpacing: ".08em",
                  textTransform: "uppercase",
                  color: "#4A5675",
                }}
              >
                Step {step + 1} of 4
              </div>

              <div className={jv(0)} style={{ position: "absolute", inset: 0 }}>
                <div style={{ ...card, width: 340, gap: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ font: "600 20px var(--font-display)", color: "#0E1B3D" }}>Your cohort</span>
                    <Badge tone="success">Matched</Badge>
                  </div>
                  <div style={{ display: "flex", alignItems: "center" }}>
                    {avatar("AK", "#2857C4", "#FFFFFF", true)}
                    {avatar("RS", "#38BDB1", "#0E1B3D")}
                    {avatar("MP", "#0E1B3D", "#FFFFFF")}
                    {avatar("+9", "#E7ECF5", "#0E1B3D", false, 13)}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {row("Mentor", "Assigned")}
                    {row("Buddy", "Assigned")}
                    {row("First session", "Mon · 7:00 PM")}
                  </div>
                </div>
              </div>

              <div className={jv(1)} style={{ position: "absolute", inset: 0 }}>
                <div style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -50%)", width: 380, height: 340 }}>
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      top: 0,
                      width: 210,
                      height: 290,
                      background: "#FFFFFF",
                      borderRadius: 16,
                      boxShadow: "0 20px 60px rgba(14,27,61,.10)",
                      padding: 20,
                      boxSizing: "border-box",
                      display: "flex",
                      flexDirection: "column",
                      gap: 9,
                    }}
                  >
                    <span style={{ width: 90, height: 10, borderRadius: 5, background: "#0E1B3D" }} />
                    {line("120px", "#C9D1E0")}
                    <span style={{ height: 1, background: "#E7ECF5", margin: "6px 0" }} />
                    {line("100%", "#DDE2EC")}
                    {line("86%", "#B8E6E1")}
                    {line("92%", "#DDE2EC")}
                    {line("74%", "#B8E6E1")}
                    {line("100%", "#DDE2EC")}
                    {line("64%", "#DDE2EC")}
                    <span
                      className="hm-scan"
                      style={{
                        position: "absolute",
                        left: 10,
                        right: 10,
                        height: 30,
                        borderRadius: 6,
                        background: "linear-gradient(180deg, rgba(56,189,177,0), rgba(56,189,177,.28), rgba(56,189,177,0))",
                        borderBottom: "2px solid #38BDB1",
                      }}
                    />
                  </div>
                  <div
                    style={{
                      position: "absolute",
                      right: 0,
                      top: 40,
                      width: 170,
                      padding: 18,
                      background: "#FFFFFF",
                      borderRadius: 20,
                      boxShadow: "0 20px 60px rgba(14,27,61,.12)",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <svg width="96" height="96" viewBox="0 0 96 96">
                      <circle cx="48" cy="48" r="40" fill="none" stroke="#E7ECF5" strokeWidth="9" />
                      <circle cx="48" cy="48" r="40" fill="none" stroke="#38BDB1" strokeWidth="9" strokeLinecap="round" pathLength={100} strokeDasharray="92 100" transform="rotate(-90 48 48)" />
                      <text x="48" y="56" textAnchor="middle" fontSize="24" fontWeight="600" fill="#0E1B3D" fontFamily="Poppins, sans-serif">
                        92
                      </text>
                    </svg>
                    <span style={{ font: "600 11px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#4A5675" }}>ATS score</span>
                  </div>
                  <div
                    style={{
                      position: "absolute",
                      right: 20,
                      bottom: 6,
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "10px 14px",
                      background: "#0E1B3D",
                      color: "#FFFFFF",
                      borderRadius: 999,
                      font: "600 13px var(--font-body)",
                    }}
                  >
                    {check("#38BDB1", 2.6)}
                    Mentor-reviewed
                  </div>
                </div>
              </div>

              <div className={jv(2)} style={{ position: "absolute", inset: 0 }}>
                <div style={{ ...card, width: 380, gap: 18 }}>
                  <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <span style={{ font: "600 11px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#4A5675" }}>Applications this week</span>
                      <span style={{ font: "600 40px/1 var(--font-display)", letterSpacing: "-0.02em", color: "#0E1B3D" }}>214</span>
                    </div>
                    <Badge tone="teal">Engine on</Badge>
                  </div>
                  <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 110 }}>
                    {bar("38%", "#DDE2EC")}
                    {bar("52%", "#DDE2EC")}
                    {bar("46%", "#DDE2EC")}
                    {bar("70%", "#9FB6E6")}
                    {bar("64%", "#9FB6E6")}
                    {bar("86%", "#2857C4")}
                    {bar("100%", "#2857C4")}
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", font: "400 13px var(--font-body)", color: "#4A5675" }}>
                    <span>Shortlists tracked</span>
                    <span style={{ fontWeight: 600, color: "#0E1B3D" }}>Funnel building</span>
                  </div>
                </div>
              </div>

              <div className={jv(3)} style={{ position: "absolute", inset: 0 }}>
                <div style={{ ...card, width: 380, gap: 12 }}>
                  <span style={{ font: "600 20px var(--font-display)", color: "#0E1B3D", marginBottom: 4 }}>Interview pipeline</span>
                  {stage("Applied", "#DDE2EC", "100%")}
                  {stage("Shortlisted", "#9FB6E6", "62%")}
                  {stage("Mock interviews", "#2857C4", "40%")}
                  {stage("Final rounds", "#38BDB1", "22%")}
                  <div className="float" style={{ alignSelf: "flex-end", marginTop: 8, display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 16, background: "#0E1B3D", color: "#FFFFFF" }}>
                    <span style={{ width: 28, height: 28, borderRadius: "50%", background: "#38BDB1", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{check("#0E1B3D", 3)}</span>
                    <span style={{ font: "600 14px var(--font-body)" }}>Offer received</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* steps */}
          <div style={{ flex: "1 1 440px", position: "relative", minWidth: 0 }}>
            <div aria-hidden="true" className="hm-jpath">
              <div style={{ width: "100%", height: ((step + 1) / 4) * 100 + "%", borderRadius: 3, background: "#38BDB1", transition: "height .6s cubic-bezier(.7,0,.2,1)" }} />
            </div>
            <ol className="hm-jol">
              {steps.map((s, i) => (
                <li key={i} id={`step-${i}`} className="hm-jli">
                  <button
                    type="button"
                    className="hm-stepbtn"
                    onClick={() => onPick(i)}
                    aria-current={step === i ? "step" : undefined}
                    style={{ opacity: step === i ? 1 : 0.45 }}
                  >
                    <span className="hm-stepno" style={{ background: step >= i ? "#2857C4" : "#FFFFFF", color: step >= i ? "#FFFFFF" : "#0E1B3D" }}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="hm-steptx">
                      <span className="hm-stept">{s.t}</span>
                      <span className="hm-stepd">{s.d}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import "@/app/styles/sch-landing.css";
import { routes } from "@/lib/site";
import { fees, inr, inrExact, schConfig, schRoutes, tbcHints } from "@/lib/scholarship/config";
import { accountEmailOk, accountPhoneOk, type AccountPrefill } from "@/lib/customerAccounts";
import { scrollToId, useAccordion, useReducedMotion, useReveal, useScrollFrame } from "@/components/site/hooks";
import { useRazorpayCheckout } from "@/lib/scholarship/useRazorpayCheckout";
import type { RazorpayQuote } from "@/lib/scholarship/razorpay";
import { ArrowIcon, Icon, Lockup, Tbc, schMedia, type IconName } from "../ui";
import { SchFooter } from "../SchFooter";
import { PaymentSuccess } from "../success/PaymentSuccess";
import { applyAssessmentPrice, visibleFaqs } from "./data";

const showSch = schConfig.showScholarshipContent;

export type ScholarshipApplicant = { firstName: string; email: string };

function PayCta({ className, children, onPay, disabled }: { className: string; children: React.ReactNode; onPay: () => void; disabled: boolean }) {
  return (
    <button type="button" className={className} onClick={onPay} disabled={disabled} aria-busy={disabled || undefined} style={{ opacity: disabled ? 0.6 : 1 }}>
      {children}
    </button>
  );
}

function StartNow({ onPay, disabled, label }: { onPay: () => void; disabled: boolean; label: string }) {
  return (
    <PayCta className="pb pb-bridge" onPay={onPay} disabled={disabled}>
      {label} <ArrowIcon />
    </PayCta>
  );
}

/** Indicative scholarship for a score. Bands 80–89 and 70–79 stay "to confirm" until their % is set. */
function calc(v: number) {
  const up = fees.programmeUpfront;
  const pctBand = (band: number, pct: number | null, range: string) => {
    if (pct === null)
      return { big: null, schol: "To confirm", fee: "To confirm", band, vt: `Score ${v}. Band ${range}: scholarship percentage to be confirmed.` };
    const off = Math.round((up * pct) / 100);
    return { big: `${pct}% off`, schol: inr(off), fee: inr(up - off), band, vt: `Score ${v}. Band ${range}: ${pct}% off the upfront fee.` };
  };
  if (v >= 90) return { big: "Up to 100% off", schol: `Up to ${inr(up)}`, fee: "From ₹0", band: 0, vt: `Score ${v}. Band 90 to 100: up to 100% off the upfront fee.` };
  if (v >= 80) return pctBand(1, schConfig.bandPercent.b80, "80 to 89");
  if (v >= 70) return pctBand(2, schConfig.bandPercent.b70, "70 to 79");
  return { big: "Standard fee", schol: "₹0", fee: inr(up), band: 3, vt: `Score ${v}. Below 70: standard fee applies.` };
}

const steps: { title: React.ReactNode; body: string }[] = [
  { title: "Pay & create login", body: "Pay the assessment fee. Your user ID is the email you registered with, and you set your own password." },
  {
    title: (
      <>
        Assessment{" "}
        <Tbc
          value={schConfig.assessment.duration && schConfig.assessment.format ? `${schConfig.assessment.duration} · ${schConfig.assessment.format}` : null}
          label="duration · format"
        />
      </>
    ),
    body: "Your starting point before the interview rounds.",
  },
  { title: <>Round 1 · Coding <Tbc value={schConfig.rounds.coding.duration} label="duration" /></>, body: "Live problem solving in a code editor with an AI interviewer." },
  { title: <>Round 2 · System design <Tbc value={schConfig.rounds.design.duration} label="duration" /></>, body: "Design a system on a shared canvas and talk through the trade-offs." },
  { title: <>Round 3 · Behavioural <Tbc value={schConfig.rounds.behavioural.duration} label="duration" /></>, body: "A voice conversation about how you work, decide and lead." },
  { title: "Report", body: "A verdict for every round, per-skill scores and what to fix." },
  { title: "Mentor mock interview", body: "A live mock interview with a Surely Placed mentor, booked in your time zone." },
  { title: "Final score → scholarship", body: "Your final score sets your scholarship on the programme’s upfront fee." },
];

const chipStyle = { minHeight: 32, fontSize: 13 };
const allRoundsSet = Object.values(schConfig.rounds).every((r) => r.duration !== null);

export function Landing({
  token,
  applicant,
  tokenInvalid,
  quote,
  prefill,
}: {
  token: string;
  applicant: ScholarshipApplicant | null;
  tokenInvalid: boolean;
  quote: RazorpayQuote | null;
  prefill: AccountPrefill | null;
}) {
  const root = useRef<HTMLDivElement>(null);
  const tl = useRef<HTMLDivElement>(null);
  const tlFill = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const faq = useAccordion(0);
  const [score, setScore] = useState(92);
  const [stepOn, setStepOn] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [payEmail, setPayEmail] = useState("");
  const [payPhone, setPayPhone] = useState("");
  const [attempted, setAttempted] = useState(false);
  const checkout = useRazorpayCheckout({
    token,
    initialPaid: Boolean(quote?.paid),
    initialPrefill: prefill,
    initialOrderId: quote?.gatewayOrderId || "",
  });
  useReveal(root);

  useEffect(() => {
    if (reduced && tlFill.current) tlFill.current.style.transform = "scaleY(1)";
  }, [reduced]);
  const stepsOn = reduced ? steps.length : stepOn;

  useScrollFrame((y, vh) => {
    setScrolled(y > 8);
    const el = tl.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const line = vh * 0.62;
    const p = Math.max(0, Math.min(1, (line - r.top - 24) / Math.max(1, r.height - 48)));
    if (tlFill.current) tlFill.current.style.transform = `scaleY(${p.toFixed(4)})`;
    let on = 0;
    el.querySelectorAll(".tdot").forEach((d) => {
      const b = d.getBoundingClientRect();
      if (b.top + b.height / 2 <= line) on++;
    });
    setStepOn(on);
  });

  const nav = (id: string) => (e: MouseEvent) => {
    e.preventDefault();
    scrollToId(id);
  };

  const c = calc(score);
  const price = quote?.price ?? null;
  const lead = quote?.lead ?? null;
  const baseLabel = price ? inrExact(price.base) : "—";
  const gstLabel = price ? inrExact(price.gst) : "—";
  const totalLabel = price ? inrExact(price.total) : "—";
  const gstPercent = price ? Math.round(price.gstRate * 100) : 18;
  const busy = checkout.busy;
  const startLabel = busy ? "Starting…" : price ? `Start Now · ${baseLabel} + GST` : "Start Now";
  const shortLabel = busy ? "Starting…" : "Start Now";
  const faqs = applyAssessmentPrice(visibleFaqs, price);
  const visitor = lead?.email
    ? { firstName: (lead.name || applicant?.firstName || "").trim().split(/\s+/)[0], email: lead.email }
    : applicant;
  const emailErr = !lead && attempted && !accountEmailOk(payEmail) ? "Enter a valid email address." : "";
  const phoneErr = !lead && attempted && !accountPhoneOk(payPhone) ? "Enter a valid phone number with +91 or your country code." : "";
  const pay = () => {
    if (busy) return;
    if (!lead) {
      setAttempted(true);
      if (!accountEmailOk(payEmail) || !accountPhoneOk(payPhone)) return;
    }
    void checkout.pay(lead ? undefined : { email: payEmail, phone: payPhone });
  };
  const navItems: [string, string][] = [
    ["how", "How it works"],
    ["rounds", "Rounds"],
    ...(showSch ? ([["scholarship", "Scholarship"]] as [string, string][]) : []),
    ["fees", "Fees"],
    ["faq", "FAQ"],
  ];

  if (checkout.paid) {
    return <PaymentSuccess token={token} prefill={checkout.prefill} price={price} orderId={checkout.orderId || undefined} />;
  }

  return (
    <div ref={root} className="sch lw" style={{ minHeight: "100vh", overflowX: "clip", position: "relative" }}>
      <a className="sr" href="#main">Skip to content</a>
      <header className={`hdr ${scrolled ? "sc" : ""}`}>
        <div className="wrap" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24, minHeight: 76 }}>
          <Lockup href={schRoutes.landing} />
          <nav aria-label="Page sections" className="hide-md" style={{ display: "flex", alignItems: "center", gap: 22 }}>
            {navItems.map(([id, label]) => (
              <a key={id} className="navl" href={`#${id}`} onClick={nav(id)}>{label}</a>
            ))}
          </nav>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Link className="navl" href={schRoutes.login}>Log in</Link>
            <PayCta className="pb pb-ink pb-sm hide-sm" onPay={pay} disabled={busy}>{shortLabel}</PayCta>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="hero" aria-labelledby="h1">
          <div className="hero-bg dots" aria-hidden="true" />
          <div aria-hidden="true" style={{ position: "absolute", right: "-10%", top: "-10%", width: "60%", height: "90%", background: "radial-gradient(closest-side, rgba(139,92,246,.12), rgba(139,92,246,0))", pointerEvents: "none" }} />
          <div className="wrap hgrid" style={{ position: "relative" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              {visitor ? (
                <p className="vin" style={{ font: "600 18px var(--font-poppins), sans-serif", color: "#0E1B3D" }}>
                  Welcome, {visitor.firstName}. Continue as {visitor.email}.
                </p>
              ) : tokenInvalid ? (
                <p role="alert" style={{ font: "600 16px var(--font-jost), sans-serif", color: "#8A1C1F", lineHeight: 1.5 }}>
                  This payment link is missing or has expired.{" "}
                  <Link className="tlink" href={routes.dubai} style={{ minHeight: 0, display: "inline" }}>
                    Return to the Dubai programme
                  </Link>
                </p>
              ) : null}
              {!lead && (
                <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 420 }}>
                  <p style={{ fontSize: 15, color: "#4A5675", lineHeight: 1.5 }}>Pay with the email and phone you used on your application.</p>
                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 14, fontWeight: 600 }}>
                    Email
                    <input
                      id="pay-email"
                      type="email"
                      autoComplete="email"
                      value={payEmail}
                      onChange={(e) => setPayEmail(e.target.value)}
                      aria-invalid={emailErr ? true : undefined}
                      aria-describedby={emailErr ? "pay-email-err" : undefined}
                      style={{ minHeight: 48, borderRadius: 12, border: `1px solid ${emailErr ? "#E5484D" : "#D5DCEC"}`, padding: "0 14px", font: "inherit", fontWeight: 400 }}
                    />
                    {emailErr && <p id="pay-email-err" className="ferr" role="alert">{emailErr}</p>}
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 14, fontWeight: 600 }}>
                    Phone
                    <input
                      id="pay-phone"
                      type="tel"
                      autoComplete="tel"
                      inputMode="tel"
                      placeholder="+91 98765 43210"
                      value={payPhone}
                      onChange={(e) => setPayPhone(e.target.value)}
                      aria-invalid={phoneErr ? true : undefined}
                      aria-describedby={phoneErr ? "pay-phone-err" : undefined}
                      style={{ minHeight: 48, borderRadius: 12, border: `1px solid ${phoneErr ? "#E5484D" : "#D5DCEC"}`, padding: "0 14px", font: "inherit", fontWeight: 400 }}
                    />
                    {phoneErr && <p id="pay-phone-err" className="ferr" role="alert">{phoneErr}</p>}
                  </label>
                </div>
              )}
              {checkout.notFound && (
                <p role="alert" style={{ font: "600 15px var(--font-jost), sans-serif", color: "#8A1C1F", lineHeight: 1.5, maxWidth: 560 }}>
                  We couldn&apos;t find an application with this email and phone. Please use the details from your application, or apply on the{" "}
                  <Link className="tlink" href={routes.dubai} style={{ minHeight: 0, display: "inline" }}>Dubai programme page</Link>
                </p>
              )}
              <p className="eyb" style={{ lineHeight: 1.6, maxWidth: 560 }}>Dubai Residency Job Migration Programme · Scholarship Assessment</p>
              <h1 id="h1" className="h1">
                Your score decides your <span className="hl">scholarship</span>.
              </h1>
              <p className="lead" style={{ maxWidth: 560 }}>
                One assessment, three interview rounds, a detailed report and a mentor mock interview. Your final score unlocks scholarships of up to 100% on the programme&apos;s upfront fee.
              </p>
              <div className="hero-ctas" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14, marginTop: 6 }}>
                <StartNow onPay={pay} disabled={busy} label={startLabel} />
                <a className="pb pb-ghost" style={{ minHeight: 58 }} href="#how" onClick={nav("how")}>See how it works</a>
              </div>
              {checkout.error && (
                <p role="alert" style={{ font: "600 15px var(--font-jost), sans-serif", color: "#8A1C1F" }}>{checkout.error}</p>
              )}
              {!price && (
                <p role="alert" style={{ font: "600 15px var(--font-jost), sans-serif", color: "#8A1C1F" }}>The fee is unavailable right now. Refresh the page to try again.</p>
              )}
              <p style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 18px", fontSize: 14, color: "#4A5675" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Icon name="shield" size={18} /> {totalLabel} incl. {gstPercent}% GST</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Icon name="doc" size={18} /> GST invoice by email</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Icon name="lock" size={18} /> Secure payment <Tbc value={schConfig.paymentUrl ? "" : null} label="gateway" />
                </span>
              </p>
            </div>
            <div className="stage" role="img" aria-label="The assessment: coding, system design and behavioural rounds, a mentor mock interview, and a score">
              <div className="ring" style={{ inset: "4%" }} />
              <div className="ring" style={{ inset: "17%", borderStyle: "dashed" }} />
              <div className="ring" style={{ inset: "29%", borderColor: "rgba(139,92,246,.25)" }} />
              <div className="dots" style={{ position: "absolute", inset: "4%", borderRadius: "50%", WebkitMaskImage: "radial-gradient(closest-side, #000 40%, transparent)", maskImage: "radial-gradient(closest-side, #000 40%, transparent)" }} />
              <div className="orb" />
              <span className="fchip fl" style={{ left: "6%", top: "14%" }}><Icon name="code" size={18} /> Coding</span>
              <span className="fchip fl d2" style={{ right: 0, top: "24%" }}><Icon name="grid" size={18} /> System design</span>
              <span className="fchip fl d3" style={{ left: 0, top: "56%" }}><Icon name="chat" size={18} /> Behavioural</span>
              <span className="fchip fl d4" style={{ right: "4%", top: "64%" }}><Icon name="people" size={18} /> Mentor mock</span>
              <span className="fchip score fl d5" style={{ left: "22%", bottom: "2%" }}><span className="dot" />Score: Exceeds bar</span>
            </div>
          </div>
        </section>

        <section aria-label="At a glance" style={{ paddingBottom: 24 }}>
          <div className="wrap">
            <div className="facts">
              <div><b>1</b><span>Assessment</span></div>
              <div><b>3</b><span>Interview rounds</span></div>
              <div><b>1</b><span>Detailed report</span></div>
              <div><b>1</b><span>Mentor mock interview</span></div>
              <div><b>Up to 100%</b><span>Scholarship on the upfront fee</span></div>
            </div>
          </div>
        </section>

        <section id="how" className="sec" aria-labelledby="how-h">
          <div className="wrap hiw">
            <div className="hiw-side rv" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <p className="eyb">How it works</p>
              <h2 id="how-h" className="h2">Eight steps from payment to your scholarship.</h2>
              <p className="lead">Take them in order. Each one unlocks the next, and your final score is only set once the mentor mock interview is done.</p>
            </div>
            <div ref={tl} className="tl">
              <span className="tl-track" aria-hidden="true" />
              <span ref={tlFill} className="tl-fill" aria-hidden="true" />
              <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {steps.map((s, i) => (
                  <li key={i} className={`tstep ${i < stepsOn ? "on" : ""} ${i === steps.length - 1 ? "last" : ""}`}>
                    <span className="tdot" aria-hidden="true">{i + 1}</span>
                    <div className="tcard">
                      <h3>{s.title}</h3>
                      <p className="p" style={{ marginTop: 6, maxWidth: 520 }}>{s.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section id="rounds" className="sec" aria-labelledby="rounds-h" style={{ background: "#FFFFFF" }}>
          <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 40 }}>
            <div className="rv" style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 760 }}>
              <p className="eyb">The three rounds</p>
              <h2 id="rounds-h" className="h2">Three rounds that feel like the real thing.</h2>
              <p className="lead">Each round is a live conversation with an AI interviewer. You talk, it listens, follows up and scores.</p>
            </div>
            <div className="rcards">
              <RoundCard
                n={1}
                name="Coding"
                duration={schConfig.rounds.coding.duration}
                body="Solve problems live in a code editor while you explain your thinking to the interviewer."
                tools={["Code editor", "Language picker", "Run & test"]}
                preview={<CodePreview />}
              />
              <RoundCard
                n={2}
                name="System design"
                duration={schConfig.rounds.design.duration}
                body="Design a system on a shared canvas, then defend your choices on scale, cost and failure."
                tools={["Canvas", "Boxes & arrows", "Notes"]}
                preview={<DesignPreview />}
              />
              <RoundCard
                n={3}
                name="Behavioural"
                duration={schConfig.rounds.behavioural.duration}
                body="A voice-only conversation about ownership, conflict, impact and how you grow."
                tools={["Voice only", "Live transcript"]}
                preview={
                  <div className="mini dotsd" aria-hidden="true" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 26 }}>
                    <div className="orb" style={{ width: 92, height: 92 }} />
                    <div className="wv on" style={{ height: 56 }}>
                      {Array.from({ length: 10 }, (_, i) => <i key={i} />)}
                    </div>
                  </div>
                }
              />
            </div>
            <div className="card rv" style={{ padding: "clamp(22px, 3vw, 36px)", display: "flex", flexDirection: "column", gap: 24, boxShadow: "none", border: "1px solid #E3E7EF" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 16 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <p className="eyb">Verdict scale</p>
                  <h3 className="h3">Every round ends with one of three verdicts.</h3>
                </div>
                <p className="p" style={{ maxWidth: 420 }}>Scored on communication, technical depth, coding and response depth.</p>
              </div>
              <div className="verdicts">
                {[
                  ["v-ex", "Exceeds Bar", "A strong signal across the round."],
                  ["v-meet", "Meets Bar", "A solid performance with room to sharpen."],
                  ["v-ni", "Needs Improvement", "Clear gaps, with your report showing what to fix."],
                ].map(([cls, name, body]) => (
                  <div key={name} className="vcell">
                    <span className={`verd ${cls}`} style={{ alignSelf: "flex-start", background: "#FFFFFF" }}><i />{name}</span>
                    <p className="p" style={{ fontSize: 15 }}>{body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {showSch && (
          <section id="scholarship" className="sec" aria-labelledby="sch-h">
            <div className="wrap">
              <div className="card calc rv">
                <div style={{ padding: "clamp(24px, 4vw, 56px)", display: "flex", flexDirection: "column", gap: 22 }}>
                  <p className="eyb" style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
                    Scholarship calculator <span style={{ padding: "3px 10px", borderRadius: 999, background: "rgba(40,87,196,.08)", letterSpacing: ".06em" }}>Indicative</span>
                  </p>
                  <h2 id="sch-h" className="h2">See what your score could unlock.</h2>
                  <p className="p">
                    Move the slider to a score. Scholarships apply to the programme&apos;s {inr(fees.programmeUpfront)} upfront fee.{" "}
                    <Tbc value={schConfig.postPlacementAnswer ? "" : null} label="Confirm the post-placement fee position" />
                  </p>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 6 }}>
                    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
                      <label htmlFor="score" style={{ font: "600 15px var(--font-jost), sans-serif" }}>Your score</label>
                      <p aria-hidden="true" style={{ font: "600 44px/1 var(--font-poppins), sans-serif", letterSpacing: "-.03em" }}>
                        {score}
                        <span style={{ fontSize: 18, color: "#4A5675", letterSpacing: 0 }}>/100</span>
                      </p>
                    </div>
                    <div className="rng">
                      <div className="rtrack" aria-hidden="true"><span className="rfill" style={{ width: `${score}%` }} /></div>
                      <input id="score" className="range" type="range" min={0} max={100} step={1} value={score} onChange={(e) => setScore(Number(e.target.value))} aria-valuetext={c.vt} />
                    </div>
                    <div aria-hidden="true" style={{ position: "relative", height: 18, fontSize: 12, color: "#4A5675" }}>
                      <span style={{ position: "absolute", left: 0 }}>0</span>
                      {[70, 80, 90].map((t) => (
                        <span key={t} style={{ position: "absolute", left: `${t}%`, transform: "translateX(-50%)" }}>{t}</span>
                      ))}
                      <span style={{ position: "absolute", right: 0 }}>100</span>
                    </div>
                  </div>
                  <ul aria-label="Scholarship bands" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                    <li className={`band ${c.band === 0 ? "act" : ""}`}><b>90–100</b><span style={{ fontSize: 16, color: "#4A5675" }}>Up to 100% off the upfront fee</span></li>
                    <li className={`band ${c.band === 1 ? "act" : ""}`}><b>80–89</b><span style={{ fontSize: 16, color: "#4A5675" }}><Tbc value={schConfig.bandPercent.b80} label="x" />% off the upfront fee</span></li>
                    <li className={`band ${c.band === 2 ? "act" : ""}`}><b>70–79</b><span style={{ fontSize: 16, color: "#4A5675" }}><Tbc value={schConfig.bandPercent.b70} label="x" />% off the upfront fee</span></li>
                    <li className={`band ${c.band === 3 ? "act" : ""}`}><b>Below 70</b><span style={{ fontSize: 16, color: "#4A5675" }}>Standard fee</span></li>
                  </ul>
                </div>
                <div aria-live="polite" style={{ background: "#0E1B3D", color: "#FFFFFF", padding: "clamp(24px, 4vw, 56px)", display: "flex", flexDirection: "column", gap: 22, position: "relative", overflow: "hidden" }}>
                  <div className="dots" aria-hidden="true" style={{ position: "absolute", inset: 0, opacity: 0.5, backgroundImage: "radial-gradient(rgba(255,255,255,.08) 1px, transparent 1.3px)" }} />
                  <div aria-hidden="true" style={{ position: "absolute", right: -80, top: -80, width: 280, height: 280, borderRadius: "50%", background: "radial-gradient(closest-side, rgba(139,92,246,.35), rgba(139,92,246,0))" }} />
                  <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 22 }}>
                    <p className="eyb" style={{ color: "#8FA9E8" }}>Indicative scholarship at {score}</p>
                    <div style={{ minHeight: 72, display: "flex", alignItems: "center" }}>
                      {c.big === null ? (
                        <p style={{ font: "600 clamp(34px, 4vw, 52px)/1.05 var(--font-poppins), sans-serif", letterSpacing: "-.02em", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
                          <Tbc label="x" style={{ fontSize: 26, color: "#E9DDFF", borderColor: "rgba(196,181,253,.7)", background: "rgba(139,92,246,.2)" }} />% off
                        </p>
                      ) : (
                        <p style={{ font: "600 clamp(34px, 4vw, 52px)/1.05 var(--font-poppins), sans-serif", letterSpacing: "-.02em" }}>{c.big}</p>
                      )}
                    </div>
                    <div className="meter" role="img" aria-label={c.vt}>
                      <span className="mf" style={{ width: `${score}%` }} />
                      {[70, 80, 90].map((t) => <span key={t} className="tick" style={{ left: `${t}%` }} />)}
                    </div>
                    <div>
                      <div className="res-row"><span>Programme upfront fee</span><b>{inr(fees.programmeUpfront)}</b></div>
                      <div className="res-row"><span>Scholarship</span><b>{c.schol}</b></div>
                      <div className="res-row"><span>Your upfront fee</span><b>{c.fee}</b></div>
                      <div className="res-row" style={{ flexWrap: "wrap" }}><span>Post-placement fee</span><b>{inr(fees.programmePostPlacement)}</b></div>
                    </div>
                    <p style={{ fontSize: 14, lineHeight: 1.6, color: "#B8C2DA" }}>Indicative only. Final scholarship is confirmed in writing after your full evaluation.</p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        <section className="sec" aria-labelledby="why-h" style={showSch ? { paddingTop: 0 } : undefined}>
          <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 40 }}>
            <div className="rv" style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 760 }}>
              <p className="eyb">Why it&apos;s different</p>
              <h2 id="why-h" className="h2">An assessment that tells you where you stand.</h2>
            </div>
            <div className="why">
              {(
                [
                  ["target", "Real interview rounds, not a quiz", "Three live rounds with an AI interviewer: coding, system design and behavioural."],
                  ["doc", "A report you can act on", "A verdict for every round, per-skill scores and a clear list of what to fix."],
                  ["people", "A human in the loop", "A mock interview with a Surely Placed mentor before your final score is set."],
                  ["star", "Merit sets the scholarship", "Your final score decides your scholarship on the upfront fee, up to 100%."],
                ] as [IconName, string, string][]
              ).map(([icon, title, body]) => (
                <div key={title} className="card rv">
                  <span className="wic"><Icon name={icon} /></span>
                  <h3 className="h3" style={{ fontSize: 20 }}>{title}</h3>
                  <p className="p">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="sec" aria-labelledby="gl-h" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="card glance rv">
              <div style={{ position: "relative", minHeight: 360 }}>
                <img src={schMedia.dubaiCoworking} alt="A modern coworking space in Dubai" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
              </div>
              <div style={{ padding: "clamp(24px, 4vw, 52px)", display: "flex", flexDirection: "column", gap: 16 }}>
                <p className="eyb">Programme at a glance</p>
                <h2 id="gl-h" className="h2" style={{ fontSize: "clamp(28px, 2.8vw, 38px)" }}>Dubai Residency Job Migration Programme</h2>
                <div style={{ marginTop: 6 }}>
                  <div className="grow"><span>Duration</span><b>3 months in Dubai</b></div>
                  <div className="grow"><span>Batch 1 moves</span><b><Tbc value={schConfig.batch1Date} label={tbcHints.batch1Date} /></b></div>
                  <div className="grow"><span>Seats</span><b><Tbc value={schConfig.seats} label={tbcHints.seats} /> seats</b></div>
                  <div className="grow"><span>Top scorers</span><b>May receive a fully sponsored seat <Tbc value={schConfig.sponsoredInclusions} label="inclusions" /></b></div>
                  <div className="grow"><span>Programme fee</span><b>{inr(fees.programmeUpfront)} upfront + {inr(fees.programmePostPlacement)} post-placement</b></div>
                </div>
                <Link className="tlink" href={routes.dubai}>Read about the programme <Icon name="arrow" size={18} stroke={2} /></Link>
              </div>
            </div>
          </div>
        </section>

        <section id="fees" className="sec" aria-labelledby="fees-h" style={{ background: "#FFFFFF" }}>
          <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 40 }}>
            <div className="rv" style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 760 }}>
              <p className="eyb">Fees</p>
              <h2 id="fees-h" className="h2">One payment. Everything you need for your score.</h2>
            </div>
            <div className="card fees rv" style={{ boxShadow: "none", border: "1px solid #E3E7EF" }}>
              <div style={{ padding: "clamp(24px, 4vw, 48px)", display: "flex", flexDirection: "column", gap: 18, background: "#F6F7FA" }}>
                <p className="eyb">Assessment fee</p>
                <p style={{ font: "600 clamp(48px, 5vw, 64px)/1 var(--font-poppins), sans-serif", letterSpacing: "-.03em" }}>{totalLabel}</p>
                <p className="p" style={{ marginTop: -6 }}>including {gstPercent}% GST</p>
                <div style={{ marginTop: 8 }}>
                  <div className="frow"><span>Assessment fee</span><b>{baseLabel}</b></div>
                  <div className="frow"><span>GST at {gstPercent}%</span><b>{gstLabel}</b></div>
                  <div className="frow" style={{ fontWeight: 600 }}><span>Total</span><b style={{ fontFamily: "var(--font-poppins), sans-serif" }}>{totalLabel}</b></div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 4 }}>
                  <StartNow onPay={pay} disabled={busy} label={startLabel} />
                  <p style={{ fontSize: 14, color: "#4A5675" }}>A GST invoice is emailed to you after payment.</p>
                </div>
              </div>
              <div style={{ padding: "clamp(24px, 4vw, 48px)", display: "flex", flexDirection: "column", gap: 18 }}>
                <h3 className="h3">What&apos;s included</h3>
                <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 14, fontSize: 17 }}>
                  {[
                    "The assessment",
                    "Three AI interview rounds: coding, system design and behavioural",
                    "A detailed report with verdicts and per-skill scores",
                    "A mentor mock interview",
                    "Your final score and scholarship decision, in writing",
                  ].map((t) => (
                    <li key={t} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                      <span style={{ color: "#17766E", flex: "none", marginTop: 2 }}><Icon name="checkCircle" size={22} /></span>
                      {t}
                    </li>
                  ))}
                </ul>
                <div style={{ marginTop: "auto", padding: 18, borderRadius: 16, background: "#F6F7FA", display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <span style={{ color: "#2857C4", flex: "none" }}><Icon name="help" size={22} /></span>
                  <p style={{ fontSize: 15, lineHeight: 1.6, color: "#4A5675" }}>
                    Refunds: <Tbc value={schConfig.refundTerms} label="refund terms to confirm" /> See the{" "}
                    <Link className="tlink" style={{ minHeight: 0, display: "inline" }} href={routes.refund}>Refund Policy</Link>.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="sec" aria-labelledby="chk-h">
          <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 40 }}>
            <div className="rv" style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 760 }}>
              <p className="eyb">Before you start</p>
              <h2 id="chk-h" className="h2">Have these ready.</h2>
            </div>
            <div className="chk">
              {(
                [
                  ["laptop", "A laptop or desktop", <>Supported browsers <Tbc value={schConfig.supportedBrowsers} label="to confirm" /></>],
                  ["wifi", "A stable internet connection", "Each round runs in one sitting."],
                  ["mic", "A working microphone", "Your camera is optional."],
                  ["mute", "A quiet room", "Somewhere you can speak freely for each round."],
                  ["clock", "Time blocked for each round", <>Round durations <Tbc value={allRoundsSet ? "" : null} label="to confirm" /></>],
                  ["mail", "Your registered email", "It is your user ID for every login."],
                ] as [IconName, string, React.ReactNode][]
              ).map(([icon, title, body]) => (
                <div key={title} className="rv">
                  <span className="wic" style={{ flex: "none" }}><Icon name={icon} size={22} /></span>
                  <div>
                    <h3 className="disp" style={{ fontSize: 17, lineHeight: 1.35 }}>{title}</h3>
                    <p className="p" style={{ fontSize: 15, marginTop: 4 }}>{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" className="sec" aria-labelledby="faq-h" style={{ paddingTop: 0 }}>
          <div className="wrap faqg">
            <div className="rv" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <p className="eyb">FAQ</p>
              <h2 id="faq-h" className="h2">Questions, answered.</h2>
              <p className="p">
                Still unsure? Write to <a className="tlink" style={{ minHeight: 0, display: "inline" }} href="mailto:contact@surelyplaced.com">contact@surelyplaced.com</a>.
              </p>
            </div>
            <div style={{ borderTop: "1px solid var(--line)" }}>
              {faqs.map((f, i) => (
                <div key={f.q} className={`acc ${faq.isOpen(i) ? "open" : ""}`} style={{ borderBottom: "1px solid var(--line)" }}>
                  <h3 style={{ margin: 0, fontSize: "inherit" }}>
                    <button
                      type="button"
                      id={`faq-q${i}`}
                      aria-expanded={faq.isOpen(i)}
                      aria-controls={`faq-a${i}`}
                      onClick={() => faq.toggle(i)}
                      className="disp"
                      style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20, minHeight: 72, padding: "16px 0", border: 0, background: "none", color: "inherit", textAlign: "left", cursor: "pointer", fontSize: 18, lineHeight: 1.35 }}
                    >
                      {f.q}
                      <span className="pl" aria-hidden="true" style={{ flex: "none", width: 36, height: 36, borderRadius: "50%", border: "1px solid var(--line)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                        <Icon name="plus" size={16} />
                      </span>
                    </button>
                  </h3>
                  <div className="ab" id={`faq-a${i}`} role="region" aria-labelledby={`faq-q${i}`}>
                    <div><p className="p" style={{ padding: "0 56px 22px 0" }}>{f.a}</p></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="sec" aria-labelledby="end-h" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="card rv" style={{ position: "relative", overflow: "hidden", padding: "clamp(36px, 6vw, 80px) clamp(24px, 5vw, 64px)", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
              <div className="dots" aria-hidden="true" style={{ position: "absolute", inset: 0, WebkitMaskImage: "radial-gradient(60% 80% at 50% 0%, #000, transparent)", maskImage: "radial-gradient(60% 80% at 50% 0%, #000, transparent)" }} />
              <div className="orb" aria-hidden="true" style={{ width: 72, height: 72 }} />
              <h2 id="end-h" className="h2" style={{ position: "relative", maxWidth: 720 }}>Ready when you are.</h2>
              <p className="lead" style={{ position: "relative", maxWidth: 620 }}>
                One payment of {totalLabel} covers the assessment, three rounds, your report and a mentor mock interview.
              </p>
              <div style={{ position: "relative" }}><StartNow onPay={pay} disabled={busy} label={startLabel} /></div>
            </div>
          </div>
        </section>
      </main>

      <SchFooter />

      <div className="sbar" role="region" aria-label="Start the assessment">
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <b style={{ font: "600 18px var(--font-poppins), sans-serif" }}>
            {totalLabel} <span style={{ font: "500 13px var(--font-jost), sans-serif", color: "#4A5675" }}>incl. GST</span>
          </b>
          <span style={{ fontSize: 13, color: "#4A5675" }}>Scholarship assessment</span>
        </div>
        <PayCta className="pb pb-ink" onPay={pay} disabled={busy}>{shortLabel}</PayCta>
      </div>
    </div>
  );
}

function RoundCard({ n, name, duration, body, tools, preview }: { n: number; name: string; duration: string | null; body: string; tools: string[]; preview: React.ReactNode }) {
  return (
    <article className="card rcard rv">
      {preview}
      <div style={{ padding: 26, display: "flex", flexDirection: "column", gap: 12 }}>
        <p className="eyb">Round {n}</p>
        <h3 className="h3" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          {name} <Tbc value={duration} label="duration" />
        </h3>
        <p className="p">{body}</p>
        <ul aria-label="Tools" style={{ listStyle: "none", margin: "6px 0 0", padding: 0, display: "flex", flexWrap: "wrap", gap: 8 }}>
          {tools.map((t) => <li key={t} className="chip" style={chipStyle}>{t}</li>)}
        </ul>
      </div>
    </article>
  );
}

function CodePreview() {
  const bar = (w: number, bg: string) => <i style={{ width: w, background: bg }} />;
  return (
    <div className="mini dotsd" aria-hidden="true">
      <div className="mcode">
        <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
          {[0, 1, 2].map((k) => <i key={k} style={{ width: 10, height: 10, borderRadius: "50%", background: "#3A3550" }} />)}
        </div>
        <div style={{ display: "flex", gap: 8 }}>{bar(54, "#8B5CF6")}{bar(90, "#7DD3FC")}</div>
        <div style={{ display: "flex", gap: 8, paddingLeft: 18 }}>{bar(40, "#C4B5FD")}{bar(120, "#4B4662")}</div>
        <div style={{ display: "flex", gap: 8, paddingLeft: 18 }}>{bar(70, "#4B4662")}{bar(46, "#5EEAD4")}</div>
        <div style={{ display: "flex", gap: 8, paddingLeft: 36 }}>{bar(110, "#4B4662")}</div>
        <div style={{ display: "flex", gap: 8, paddingLeft: 18 }}>{bar(60, "#C4B5FD")}{bar(30, "#7DD3FC")}</div>
        <div style={{ marginTop: "auto", display: "inline-flex", alignSelf: "flex-start", alignItems: "center", gap: 6, padding: "6px 10px", borderRadius: 999, background: "rgba(56,189,177,.16)", color: "#5EEAD4", font: "600 12px var(--font-jakarta), sans-serif" }}>
          3 of 3 tests passed
        </div>
      </div>
    </div>
  );
}

function DesignPreview() {
  return (
    <div className="mini dotsd" aria-hidden="true">
      <svg viewBox="0 0 320 200" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style={{ position: "absolute", inset: 0 }}>
        <defs>
          <marker id="ahd" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0L10 5L0 10z" fill="#9D98AD" />
          </marker>
        </defs>
        <g fill="none" stroke="#9D98AD" strokeWidth="1.5" markerEnd="url(#ahd)">
          <path d="M86 100H118" /><path d="M192 100H222" /><path d="M250 82V58" /><path d="M250 118V142" />
        </g>
        <g fontFamily="var(--font-jakarta), sans-serif" fontSize="11" fontWeight="600" fill="#F6F4FB" textAnchor="middle">
          <rect x="20" y="82" width="66" height="36" rx="9" fill="#1B1826" stroke="#3A3550" /><text x="53" y="104">Client</text>
          <rect x="120" y="82" width="72" height="36" rx="9" fill="#1B1826" stroke="#8B5CF6" /><text x="156" y="104">API</text>
          <rect x="224" y="82" width="56" height="36" rx="9" fill="#1B1826" stroke="#3A3550" /><text x="252" y="104">Queue</text>
          <rect x="214" y="22" width="76" height="34" rx="9" fill="#1B1826" stroke="#3A3550" /><text x="252" y="43">Cache</text>
          <rect x="214" y="144" width="76" height="34" rx="9" fill="#1B1826" stroke="#38BDB1" /><text x="252" y="165">Database</text>
          <rect x="40" y="140" width="110" height="40" rx="4" fill="#3B3412" />
          <text x="95" y="164" fill="#FDE68A" fontWeight="500">Read heavy, 10:1</text>
        </g>
      </svg>
    </div>
  );
}

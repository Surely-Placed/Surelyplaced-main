"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Badge, Button, Checkbox, Input, Select } from "@/components/ds";
import { SmsConsentField } from "@/components/site/SmsConsentField";
import { useAccordion, useScrollFrame } from "@/components/site/hooks";
import { SiteHeader } from "@/components/site/SiteHeader";
import { blob, contact, media, routes } from "@/lib/site";
import { ccOpts, cohortSize, expOpts, faqs, fee, heardOpts, included, noticeOpts, roleOpts, selectionSteps, tracks } from "./data";
import { AllIncluded, HeroFacts, Investment, RiskOnUs } from "./Investment";
import { FounderReel } from "./FounderReel";
import { ArrowRight, CheckIcon, CvField, PlusIcon, WhatsAppIcon } from "./parts";
import type { Application } from "./useApplication";

const wrap: CSSProperties = { maxWidth: 1280, margin: "0 auto", padding: "0 clamp(20px, 4vw, 48px)" };
const eyebrow: CSSProperties = { margin: 0, font: "600 12px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#2857C4" };
const h2: CSSProperties = {
  margin: 0,
  fontFamily: "var(--font-display)",
  fontWeight: 600,
  fontSize: "clamp(32px, 3.4vw, 48px)",
  lineHeight: 1.1,
  letterSpacing: "-0.01em",
  color: "#0E1B3D",
};
const center: CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center" };
const card: CSSProperties = { background: "#FFFFFF", borderRadius: 20, boxShadow: "0 20px 60px rgba(14,27,61,.12)" };

const rvIds = ["who", "includes", "selection", "fees", "why", "faq"] as const;
type RvId = (typeof rvIds)[number];

const trackIcons: ReactNode[] = [
  <path key="0" d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />,
  <g key="1">
    <circle cx="12" cy="6" r="3" />
    <circle cx="5" cy="18" r="3" />
    <circle cx="19" cy="18" r="3" />
    <path d="M12 9v3M12 12l-5 3M12 12l5 3" />
  </g>,
  <g key="2">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M7 9h6M7 13h10M7 17h4" />
  </g>,
  <g key="3">
    <path d="M7 18a5 5 0 0 1-.6-9.96A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9H7z" />
    <path d="M12 12v6M9.5 14.5L12 12l2.5 2.5" />
  </g>,
  <g key="4">
    <rect x="5" y="5" width="14" height="14" rx="3" />
    <path d="M9 9h6v6H9zM9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" />
  </g>,
];

/** Desktop / tablet layout of /dubai (Dubai.dc.html), shown above 480px. */
export function DubaiDesktop({ app }: { app: Application }) {
  const { f, on, e1, e2, cvField } = app;
  const bar = useRef<HTMLDivElement>(null);
  const tlRef = useRef<HTMLDivElement>(null);
  const applyRef = useRef<HTMLElement>(null);
  const els = useRef<Partial<Record<RvId, HTMLElement | null>>>({});
  const [scrolled, setScrolled] = useState(false);
  const [tl, setTl] = useState(1);
  const [pre, setPre] = useState<Partial<Record<RvId, boolean>>>({});
  const [cA, setCA] = useState(157);
  const [cB, setCB] = useState(25);
  const craf = useRef(0);
  const faq = useAccordion(0);

  const goTo = (el: HTMLElement | null) => {
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };
  const toApply = () => goTo(applyRef.current);

  const runCounters = (reduced: boolean) => {
    if (reduced) {
      setCA(157);
      setCB(25);
      return;
    }
    cancelAnimationFrame(craf.current);
    const t0 = performance.now();
    const dur = 1600;
    const tick = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / dur));
      const e = 1 - Math.pow(1 - k, 3);
      setCA(157 * e);
      setCB(25 * e);
      if (k < 1) craf.current = requestAnimationFrame(tick);
    };
    craf.current = requestAnimationFrame(tick);
  };

  // Section reveal (and the stat counters once "Why Surely Placed" scrolls in).
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const se = document.scrollingElement || document.documentElement;
    const scrollable = se.scrollHeight > window.innerHeight + 240;
    const next: Partial<Record<RvId, boolean>> = {};
    let whyLater = false;
    let io: IntersectionObserver | undefined;
    if (!reduced && scrollable && "IntersectionObserver" in window) {
      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => {
            if (!en.isIntersecting) return;
            const id = en.target.getAttribute("data-rv") as RvId;
            io?.unobserve(en.target);
            setPre((p) => {
              const c = { ...p };
              delete c[id];
              return c;
            });
            if (id === "why") runCounters(false);
          });
        },
        { threshold: 0.12 },
      );
      rvIds.forEach((id) => {
        const el = els.current[id];
        if (!el) return;
        if (el.getBoundingClientRect().top > window.innerHeight * 0.92) {
          next[id] = true;
          io?.observe(el);
          if (id === "why") whyLater = true;
        }
      });
    }
    setPre(next);
    if (!whyLater) runCounters(reduced);
    return () => {
      io?.disconnect();
      cancelAnimationFrame(craf.current);
    };
  }, []);

  // Header shadow, scroll-progress bar and the selection timeline fill.
  useScrollFrame((y, vh) => {
    const se = document.scrollingElement || document.documentElement;
    const max = se.scrollHeight - vh;
    if (bar.current) bar.current.style.width = (max > 0 ? Math.min(100, (y / max) * 100) : 0) + "%";
    setScrolled(y > 24);
    let t = 1;
    if (max > 0 && tlRef.current) {
      const r = tlRef.current.getBoundingClientRect();
      t = Math.max(0, Math.min(1, (vh * 0.85 - r.top) / (vh * 0.6)));
      t = Math.round(t * 20) / 20;
    }
    setTl(t);
  });

  const rv = (id: RvId) => `rv${pre[id] ? " pre" : ""}`;
  const reg = (id: RvId) => (el: HTMLElement | null) => {
    els.current[id] = el;
  };

  const checkHero = () => {
    if (app.toStep2()) setTimeout(() => goTo(applyRef.current), 30);
  };
  const roleCur = tracks.find((t) => t.id === f.role);
  const lit = Math.ceil(tl * 6);
  const p1 = app.step > 1 || app.done ? { bg: "#E6F6F4", fg: "#17766E", icon: "✓" } : { bg: "#0E1B3D", fg: "#FFFFFF", icon: "1 ·" };
  const p2 = app.step === 2 || app.done ? { bg: "#0E1B3D", fg: "#FFFFFF", line: "#38BDB1" } : { bg: "#F2F2F2", fg: "#4A5675", line: "#DDE2EC" };
  const showStep1 = !app.done && app.step === 1;
  const showStep2 = !app.done && app.step === 2;

  const step1Fields = (
    <>
      <Input label="Full name" autoComplete="name" required placeholder="Your full name" value={f.name} onChange={on.name} error={e1.name} />
      <Input label="Email" type="email" autoComplete="email" required placeholder="you@email.com" value={f.email} onChange={on.email} error={e1.email} />
      <div style={{ display: "grid", gridTemplateColumns: "124px minmax(0, 1fr)", gap: 8, alignItems: "end" }}>
        <Select label="Code" autoComplete="tel-country-code" required value={f.cc} onChange={on.cc} options={ccOpts} />
        <Input label="WhatsApp number" type="tel" inputMode="tel" autoComplete="tel-national" required placeholder="98765 43210" value={f.phone} onChange={on.phone} error={e1.phone} />
      </div>
    </>
  );

  return (
    <div className="db-desk">
      <SiteHeader />
      {/* ============ HEADER ============ */}
      <header
        className="sp-sticky-hdr"
        style={{
          position: "sticky",
          top: 72,
          zIndex: 50,
          background: "rgba(242,242,242,0.96)",
          borderBottom: "1px solid #DDE2EC",
          boxShadow: scrolled ? "0 10px 30px rgba(14,27,61,.06)" : "none",
          transition: "box-shadow .3s",
        }}
      >
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "14px clamp(20px, 4vw, 48px)", display: "flex", alignItems: "center", gap: 28 }}>
          <Link href={routes.home} aria-label="Surely Placed home" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, flex: "none" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={media.logo} alt="Surely Placed" style={{ height: 38, width: "auto", display: "block" }} />
          </Link>
          <nav aria-label="Programme" className="db-navlinks" style={{ alignItems: "center", gap: 24, flex: 1, justifyContent: "center" }}>
            <a className="navl" href="#who">
              Who it’s for
            </a>
            <a className="navl" href="#risk">
              Risk on us
            </a>
            <a className="navl" href="#includes">
              What’s included
            </a>
            <a className="navl" href="#selection">
              How selection works
            </a>
            <a className="navl" href="#fees">
              Fees
            </a>
            <a className="navl" href="#faq">
              FAQ
            </a>
          </nav>
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginLeft: "auto" }}>
            <a className="navl hide-sm" href={contact.whatsapp} target="_blank" rel="noopener" style={{ fontWeight: 600 }}>
              <WhatsAppIcon size={18} stroke="#17766E" />
              {contact.phoneUs}
            </a>
            <Button variant="primary" size="md" onClick={toApply}>
              Check Eligibility Now
            </Button>
          </div>
        </div>
        <div ref={bar} aria-hidden="true" style={{ position: "absolute", left: 0, bottom: -1, height: 2, width: "0%", background: "#38BDB1" }} />
      </header>

      <main id="main">
        {/* ============ HERO ============ */}
        <section id="hero" style={{ position: "relative", overflow: "hidden", padding: "clamp(64px, 8vw, 112px) 0 clamp(72px, 8vw, 120px)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="db-ken"
            src={blob("76ad126b49b442c3169464d1280c6b8c")}
            alt=""
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 62%" }}
          />
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              background: "linear-gradient(180deg, rgba(242,242,242,.93) 0%, rgba(242,242,242,.80) 46%, rgba(242,242,242,.72) 70%, #F2F2F2 100%)",
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage: "radial-gradient(circle, rgba(14,27,61,.10) 1px, transparent 1.4px)",
              backgroundSize: "24px 24px",
              WebkitMaskImage: "linear-gradient(180deg, #000, transparent 75%)",
              maskImage: "linear-gradient(180deg, #000, transparent 75%)",
            }}
          />
          <div style={{ ...wrap, position: "relative", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 26 }}>
            <p
              style={{
                margin: 0,
                display: "inline-flex",
                flexWrap: "wrap",
                justifyContent: "center",
                alignItems: "center",
                gap: 10,
                font: "600 12px/1.4 var(--font-body)",
                letterSpacing: ".08em",
                textTransform: "uppercase",
                color: "#2857C4",
              }}
            >
              <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: "50%", background: "#38BDB1" }} />
              Super {cohortSize} · Dubai Job Migration Programme · Batch 1
            </p>
            <h1
              style={{
                margin: 0,
                maxWidth: 980,
                fontFamily: "var(--font-display)",
                fontWeight: 600,
                fontSize: "clamp(44px, 6.2vw, 88px)",
                lineHeight: 1.02,
                letterSpacing: "-0.02em",
                color: "#0E1B3D",
              }}
            >
              Build your tech career in <span style={{ color: "#2857C4" }}>Dubai.</span>
            </h1>
            <p style={{ margin: 0, maxWidth: 720, fontSize: "clamp(17px, 1.5vw, 21px)", lineHeight: 1.55, color: "#4A5675" }}>
              A 3-month residency in Dubai for {cohortSize} tech professionals. Your flight, work visa, stay and food are covered, mentors live and train
              with you, and we apply to UAE tech roles with you. Most of the fee waits until you’re placed, and if you’re not placed in 3 months you can get up
              to 100% of your upfront fee back.
            </p>
            <HeroFacts />

            <form
              onSubmit={(e) => e.preventDefault()}
              aria-label="Check your eligibility"
              className="db-hform"
              style={{
                width: "100%",
                maxWidth: 1040,
                marginTop: 10,
                background: "#FFFFFF",
                borderRadius: 30,
                boxShadow: "0 30px 80px rgba(14,27,61,.14)",
                padding: 22,
                boxSizing: "border-box",
                textAlign: "left",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))",
                gap: 14,
                alignItems: "end",
              }}
            >
              {step1Fields}
              <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", paddingBottom: app.err1 && !app.valid1 ? "22px" : "0px" }}>
                <Button variant="primary" size="lg" onClick={checkHero}>
                  Check Eligibility Now
                </Button>
              </div>
            </form>
            <p style={{ margin: 0, fontSize: 14, color: "#4A5675" }}>
              Step 1 of 2. Next, we’ll ask about your experience and your resume. See our <Link href={routes.privacy}>Privacy Policy</Link>.
            </p>

            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 12, marginTop: 18 }}>
              <div className="float" style={{ ...card, display: "flex", alignItems: "center", gap: 14, padding: "14px 20px", textAlign: "left" }}>
                <Badge tone="blue">Batch 1</Badge>
                <span style={{ font: "600 16px var(--font-body)", color: "#0E1B3D" }}>Moves 21 Jan 2027 · {cohortSize} seats</span>
              </div>
              <div className="float" style={{ ...card, display: "flex", alignItems: "center", gap: 10, padding: "14px 20px", animationDelay: "-3s" }}>
                <span className="pulse" style={{ width: 8, height: 8, borderRadius: "50%", background: "#D93F3F" }} />
                <span suppressHydrationWarning style={{ font: "600 16px var(--font-body)", color: "#0E1B3D", fontVariantNumeric: "tabular-nums" }}>
                  {app.countdown}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ============ FOUNDER REEL ============ */}
        <section id="founder" style={{ scrollMarginTop: 88, padding: "0 0 clamp(56px, 6vw, 88px)" }}>
          <div style={wrap}>
            <FounderReel onApply={toApply} />
          </div>
        </section>

        {/* ============ RISK ON US ============ */}
        <section id="risk" style={{ scrollMarginTop: 88, padding: "clamp(24px, 3vw, 40px) 0 0" }}>
          <div style={wrap}>
            <RiskOnUs />
          </div>
        </section>

        {/* ============ ALL INCLUDED ============ */}
        <section id="all-included" style={{ scrollMarginTop: 88, padding: "clamp(72px, 8vw, 120px) 0 0" }}>
          <div style={wrap}>
            <AllIncluded />
          </div>
        </section>

        {/* ============ WHO IT'S FOR ============ */}
        <section id="who" ref={reg("who")} data-rv="who" className={rv("who")} style={{ scrollMarginTop: 88, padding: "clamp(80px, 9vw, 140px) 0" }}>
          <div style={{ ...wrap, display: "flex", flexDirection: "column", gap: 48 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 24 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 720 }}>
                <p style={eyebrow}>Who it’s for</p>
                <h2 style={h2}>Built for tech professionals. No minimum experience.</h2>
                <p style={{ margin: 0, fontSize: 18, lineHeight: 1.6, color: "#4A5675" }}>Early in your career or ten years in, if you work in tech you can apply. Pick your track to start your application with it.</p>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 16 }}>
              {tracks.map((t, i) => {
                const sel = f.role === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    className="db-role"
                    aria-pressed={sel}
                    onClick={() => app.setRole(t.id)}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-start",
                      gap: 18,
                      minHeight: 210,
                      padding: 24,
                      borderRadius: 26,
                      border: `2px solid ${sel ? "#2857C4" : "transparent"}`,
                      background: "#FFFFFF",
                      boxShadow: "0 20px 60px rgba(14,27,61,.07)",
                      textAlign: "left",
                      cursor: "pointer",
                      font: "inherit",
                      color: "#0E1B3D",
                    }}
                  >
                    <span
                      style={{
                        ...center,
                        width: 52,
                        height: 52,
                        borderRadius: 16,
                        background: sel ? "#2857C4" : "#EEF3FC",
                        color: sel ? "#FFFFFF" : "#2857C4",
                        transition: "background .3s, color .3s",
                      }}
                    >
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        {trackIcons[i]}
                      </svg>
                    </span>
                    <span style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 21, lineHeight: 1.25, letterSpacing: "-0.01em" }}>{t.label}</span>
                    <span
                      style={{
                        marginTop: "auto",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        font: "600 14px var(--font-body)",
                        color: sel ? "#17766E" : "#2857C4",
                      }}
                    >
                      {sel ? "Selected: continue below" : "Apply with this track"}
                    </span>
                  </button>
                );
              })}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
              <span style={{ font: "600 12px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#4A5675", marginRight: 6 }}>Requirements</span>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  minHeight: 44,
                  padding: "0 18px",
                  borderRadius: 999,
                  border: "1px solid #DDE2EC",
                  background: "#FFFFFF",
                  font: "600 15px var(--font-body)",
                  color: "#0E1B3D",
                }}
              >
                <CheckIcon size={16} stroke="#17766E" width={2.6} />
                No minimum experience
              </span>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  minHeight: 44,
                  padding: "0 18px",
                  borderRadius: 999,
                  background: "#0E1B3D",
                  font: "600 15px var(--font-body)",
                  color: "#FFFFFF",
                }}
              >
                Tech professionals only
              </span>
            </div>
          </div>
        </section>

        {/* ============ WHAT'S INCLUDED ============ */}
        <section
          id="includes"
          ref={reg("includes")}
          data-rv="includes"
          className={rv("includes")}
          style={{ scrollMarginTop: 88, padding: "clamp(80px, 9vw, 140px) 0", background: "#FFFFFF" }}
        >
          <div style={{ ...wrap, display: "flex", flexWrap: "wrap", gap: 56, alignItems: "center" }}>
            <div style={{ flex: "1 1 440px", minWidth: 0, display: "flex", flexDirection: "column", gap: 32 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <p style={eyebrow}>What the programme includes</p>
                <h2 style={h2}>Three months. One focused plan.</h2>
              </div>
              <ul
                style={{
                  listStyle: "none",
                  margin: 0,
                  padding: 0,
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
                  gap: 12,
                }}
              >
                {included.map((item) => (
                  <li key={item} style={{ display: "flex", gap: 14, alignItems: "flex-start", padding: 18, borderRadius: 20, background: "#F6F8FB" }}>
                    <span style={{ ...center, flex: "none", width: 32, height: 32, borderRadius: "50%", background: "#38BDB1", color: "#0E1B3D" }}>
                      <CheckIcon />
                    </span>
                    <span style={{ fontSize: 16, lineHeight: 1.5, color: "#0E1B3D" }}>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div style={{ flex: "1 1 420px", minWidth: 0, position: "relative" }}>
              <div style={{ borderRadius: 34, overflow: "hidden", aspectRatio: "4 / 3.2", boxShadow: "0 20px 60px rgba(14,27,61,.12)" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={blob("798d852e015722d5a1d420c122ffcea2")}
                  alt="A mentor leading a cloud architecture session with two experienced tech professionals"
                  loading="lazy"
                  style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 40%" }}
                />
              </div>
              <div
                className="float"
                style={{
                  position: "absolute",
                  left: -16,
                  bottom: 32,
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "14px 18px",
                  background: "#FFFFFF",
                  borderRadius: 20,
                  boxShadow: "0 20px 60px rgba(14,27,61,.16)",
                }}
              >
                <span style={{ ...center, width: 40, height: 40, borderRadius: 12, background: "#EEF3FC", color: "#2857C4" }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
                  </svg>
                </span>
                <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <span style={{ font: "600 15px var(--font-body)", color: "#0E1B3D" }}>1:1 mentor session</span>
                  <span style={{ font: "400 13px var(--font-body)", color: "#4A5675" }}>Find your best-fit role</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ============ HOW SELECTION WORKS ============ */}
        <section
          id="selection"
          ref={reg("selection")}
          data-rv="selection"
          className={rv("selection")}
          style={{ scrollMarginTop: 88, padding: "clamp(80px, 9vw, 140px) 0" }}
        >
          <div style={{ ...wrap, display: "flex", flexDirection: "column", gap: 56 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 720 }}>
              <p style={eyebrow}>How selection works</p>
              <h2 style={h2}>Six steps from here to Dubai.</h2>
            </div>
            <div ref={tlRef} style={{ position: "relative" }}>
              <div aria-hidden="true" className="hide-sm" style={{ position: "absolute", left: 24, width: "calc(100% * 5 / 6)", top: 23, height: 3, borderRadius: 3, background: "#DDE2EC" }}>
                <div style={{ height: "100%", width: tl * 100 + "%", borderRadius: 3, background: "#38BDB1", transition: "width .5s cubic-bezier(.7,0,.2,1)" }} />
              </div>
              <ol
                style={{
                  position: "relative",
                  listStyle: "none",
                  margin: 0,
                  padding: 0,
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 170px), 1fr))",
                  gap: 24,
                }}
              >
                {selectionSteps.map((t, i) => {
                  const isLit = i < lit;
                  return (
                    <li key={t.title} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                      <span
                        className="db-tlnode"
                        style={{
                          ...center,
                          width: 48,
                          height: 48,
                          borderRadius: "50%",
                          font: "600 16px var(--font-display)",
                          background: isLit ? "#2857C4" : "#FFFFFF",
                          color: isLit ? "#FFFFFF" : "#0E1B3D",
                          boxShadow: `0 0 0 6px #F2F2F2, 0 0 0 7px ${isLit ? "#2857C4" : "#DDE2EC"}`,
                        }}
                      >
                        {i + 1}
                      </span>
                      <span style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 19, lineHeight: 1.3, color: "#0E1B3D" }}>{t.title}</span>
                      {t.note && <span style={{ fontSize: 15, lineHeight: 1.5, color: "#4A5675" }}>{t.note}</span>}
                    </li>
                  );
                })}
              </ol>
            </div>
            <div
              style={{
                display: "flex",
                gap: 16,
                alignItems: "flex-start",
                padding: "24px 28px",
                borderRadius: 24,
                background: "#FFFFFF",
                boxShadow: "0 20px 60px rgba(14,27,61,.06)",
                maxWidth: 860,
              }}
            >
              <span style={{ ...center, flex: "none", width: 40, height: 40, borderRadius: 12, background: "#E6F6F4", color: "#17766E" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8h.01M11 12h1v5h1" />
                </svg>
              </span>
              <p style={{ margin: 0, fontSize: 17, lineHeight: 1.6, color: "#0E1B3D" }}>
                Your test score sets your scholarship: top scorers can get up to 100% off the {fee.upfrontShort} upfront fee. Seats are offered in order of
                results, and only {cohortSize} are available.
              </p>
            </div>
          </div>
        </section>

        {/* ============ FEES ============ */}
        <section id="fees" ref={reg("fees")} data-rv="fees" className={rv("fees")} style={{ scrollMarginTop: 88, padding: "0 0 clamp(80px, 9vw, 140px)" }}>
          <div style={wrap}>
            <Investment />
          </div>
        </section>

        {/* ============ WHY SURELY PLACED ============ */}
        <section
          id="why"
          ref={reg("why")}
          data-rv="why"
          className={rv("why")}
          style={{ scrollMarginTop: 88, padding: "clamp(80px, 9vw, 140px) 0", background: "#FFFFFF" }}
        >
          <div style={{ ...wrap, display: "flex", flexDirection: "column", gap: 48 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 720 }}>
              <p style={eyebrow}>Why Surely Placed</p>
              <h2 style={h2}>A registered team in Dubai, backed by our global track record.</h2>
              <p style={{ margin: 0, fontSize: 18, lineHeight: 1.6, color: "#4A5675" }}>
                These results come from Surely Placed’s global team across all our markets, not from the Dubai programme alone.
              </p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", gap: 20 }}>
              <div style={statCard}>
                <span style={statNum}>
                  {"$" + Math.round(cA)}
                  <span style={{ color: "#2857C4" }}>M+</span>
                  <sup style={{ fontSize: 16, color: "#4A5675", marginLeft: 4 }}>1</sup>
                </span>
                <span style={{ fontSize: 17, color: "#4A5675" }}>Offers Secured · global team</span>
              </div>
              <div style={statCard}>
                <span style={statNum}>
                  {String(Math.round(cB))}
                  <span style={{ color: "#2857C4" }}>K+</span>
                  <sup style={{ fontSize: 16, color: "#4A5675", marginLeft: 4 }}>1</sup>
                </span>
                <span style={{ fontSize: 17, color: "#4A5675" }}>FAANG Interviews · global team</span>
              </div>
              <div style={{ padding: 32, borderRadius: 30, background: "#0E1B3D", color: "#FFFFFF", display: "flex", flexDirection: "column", gap: 14 }}>
                <span style={{ font: "600 12px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#B8C3DA" }}>Registered entity</span>
                <h3 style={{ margin: 0, fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 24, lineHeight: 1.25 }}>Surely Placed FZCO</h3>
                <span style={{ fontSize: 16, lineHeight: 1.5, color: "#D6DDEB" }}>IFZA Business Park, Dubai</span>
                <span style={{ height: 1, background: "rgba(255,255,255,.14)" }} />
                <a href={contact.phoneUsTel} style={entityLink}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#38BDB1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
                  </svg>
                  {contact.phoneUs}
                </a>
                <a href={`mailto:${contact.email}`} style={entityLink}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#38BDB1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="M3 7l9 6 9-6" />
                  </svg>
                  {contact.email}
                </a>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "#4A5675" }}>
              1. Across Surely Placed’s global team, as of November 2026. Source: Surely Placed internal records.
            </p>
          </div>
        </section>

        {/* ============ FAQ ============ */}
        <section id="faq" ref={reg("faq")} data-rv="faq" className={rv("faq")} style={{ scrollMarginTop: 88, padding: "clamp(80px, 9vw, 140px) 0" }}>
          <div style={{ ...wrap, display: "flex", flexWrap: "wrap", gap: 56 }}>
            <div className="sp-stickytitle db-faqtitle" style={{ flex: "1 1 300px", display: "flex", flexDirection: "column", gap: 18, alignSelf: "flex-start" }}>
              <p style={eyebrow}>FAQ</p>
              <h2 style={h2}>Straight answers.</h2>
              <a className="tlink" href="#apply">
                Check Eligibility Now <ArrowRight />
              </a>
            </div>
            <div style={{ flex: "2 1 560px", minWidth: 0, borderTop: "1px solid #DDE2EC" }}>
              {faqs.map((q, i) => (
                <div key={q.q} className={`acc${faq.isOpen(i) ? " open" : ""}`} style={{ borderBottom: "1px solid #DDE2EC" }}>
                  <h3 style={{ margin: 0 }}>
                    <button
                      type="button"
                      aria-expanded={faq.isOpen(i)}
                      aria-controls={`dfaq-${i}`}
                      onClick={() => faq.toggle(i)}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 24,
                        minHeight: 76,
                        padding: "20px 0",
                        background: "none",
                        border: 0,
                        cursor: "pointer",
                        textAlign: "left",
                        font: "600 clamp(18px, 1.6vw, 21px)/1.35 var(--font-display)",
                        color: "#0E1B3D",
                      }}
                    >
                      <span>{q.q}</span>
                      <span
                        className="pl"
                        style={{ ...center, flex: "none", width: 40, height: 40, borderRadius: "50%", background: "#FFFFFF", color: "#0E1B3D", boxShadow: "0 0 0 1px #DDE2EC" }}
                      >
                        <PlusIcon />
                      </span>
                    </button>
                  </h3>
                  <div className="ab" id={`dfaq-${i}`} role="region">
                    <div>
                      <p style={{ margin: "0 0 26px", maxWidth: 720, fontSize: 17, lineHeight: 1.65, color: "#4A5675" }}>
                        {q.q === "What is the refund policy?" ? (
                          <>
                            Our <Link href={routes.refund}>Refund &amp; Cancellation Policy</Link> sets out how refunds and cancellations work, alongside the programme
                            T&amp;C. Please read it before you pay for anything.
                          </>
                        ) : (
                          q.a
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ APPLICATION FORM ============ */}
        <section id="apply" ref={applyRef} style={{ scrollMarginTop: 88, padding: "0 0 clamp(96px, 10vw, 160px)" }}>
          <div style={wrap}>
            <div
              style={{
                position: "relative",
                overflow: "hidden",
                borderRadius: 40,
                backgroundColor: "#FFFFFF",
                backgroundImage: "radial-gradient(circle, rgba(14,27,61,.08) 1px, transparent 1.4px)",
                backgroundSize: "24px 24px",
                boxShadow: "0 30px 80px rgba(14,27,61,.10)",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <div
                aria-hidden="true"
                className="glow"
                style={{
                  position: "absolute",
                  width: 520,
                  height: 520,
                  borderRadius: "50%",
                  background: "radial-gradient(circle, rgba(56,189,177,.22), rgba(56,189,177,0) 65%)",
                  right: -180,
                  top: -200,
                }}
              />
              <div style={{ position: "relative", flex: "3 1 560px", minWidth: 0, padding: "clamp(28px, 5vw, 64px)", display: "flex", flexDirection: "column", gap: 28 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <p style={eyebrow}>Apply · Batch 1</p>
                  <h2 style={{ ...h2, fontSize: "clamp(30px, 3vw, 44px)" }}>Check your eligibility.</h2>
                </div>
                <div role="list" aria-label="Form progress" style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <span role="listitem" style={{ ...pill, background: p1.bg, color: p1.fg }}>
                    {p1.icon} Your details
                  </span>
                  <span aria-hidden="true" style={{ width: 32, height: 2, background: p2.line }} />
                  <span role="listitem" style={{ ...pill, background: p2.bg, color: p2.fg }}>
                    2 · Your experience
                  </span>
                </div>

                {showStep1 && (
                  <>
                    <div className="vin" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: 18 }}>
                      {step1Fields}
                    </div>
                    <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
                      <Button variant="primary" size="lg" onClick={() => app.toStep2()}>
                        Continue
                      </Button>
                      <span style={{ fontSize: 14, color: "#4A5675" }}>Takes about two minutes.</span>
                    </div>
                  </>
                )}

                {showStep2 && (
                  <div className="vin" style={{ display: "flex", flexDirection: "column", gap: 22 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        padding: "14px 16px",
                        borderRadius: 16,
                        background: "#F6F8FB",
                        fontSize: 15,
                        color: "#0E1B3D",
                      }}
                    >
                      <span style={{ ...center, width: 28, height: 28, borderRadius: "50%", background: "#38BDB1" }}>
                        <CheckIcon size={14} stroke="#0E1B3D" />
                      </span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        {f.name} · {f.email} · {f.cc} {f.phone}
                      </span>
                      <button
                        type="button"
                        onClick={app.toStep1}
                        className="tlink"
                        style={{ background: "none", border: 0, padding: "0 4px", cursor: "pointer", font: "600 14px var(--font-body)" }}
                      >
                        Edit
                      </button>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: 18 }}>
                      <Input label="Current city and country" placeholder="e.g. Bengaluru, India" value={f.city} onChange={on.city} error={e2.city} />
                      <Select label="Current role" placeholder="Choose your track" value={f.role} onChange={on.role} options={roleOpts} />
                      <Select label="Years of experience" placeholder="Choose one" value={f.exp} onChange={on.exp} options={expOpts} />
                      <Input label="LinkedIn profile URL" placeholder="linkedin.com/in/your-name" value={f.linkedin} onChange={on.linkedin} error={e2.linkedin} />
                      <Select label="Notice period" placeholder="Choose one" value={f.notice} onChange={on.notice} options={noticeOpts} />
                      <Select label="How did you hear about us?" placeholder="Choose one" value={f.heard} onChange={on.heard} options={heardOpts} />
                    </div>
                    <CvField
                      cv={cvField}
                      helpId="cv-help"
                      padding={20}
                      help="Drag and drop, or browse. PDF or Word, up to 5\u00A0MB. Used only to assess your eligibility."
                    />
                    {e2.selects && (
                      <p role="alert" style={{ margin: 0, fontSize: 14, color: "#C42B2B" }}>
                        Choose your role, experience, notice period and how you heard about us.
                      </p>
                    )}
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                        padding: 18,
                        borderRadius: 18,
                        border: `1px solid ${e2.consent ? "#C42B2B" : "#DDE2EC"}`,
                        background: "#FFFFFF",
                      }}
                    >
                      <Checkbox
                        label="I agree to be contacted by Surely Placed by WhatsApp and email about this programme."
                        checked={f.consent}
                        onChange={app.onConsent}
                      />
                      <span style={{ fontSize: 13, color: "#4A5675", paddingLeft: 30 }}>
                        See our <Link href={routes.privacy}>Privacy Policy</Link>.
                      </span>
                      {e2.consent && (
                        <span role="alert" style={{ fontSize: 13, color: "#C42B2B", paddingLeft: 30 }}>
                          Please tick the box so we can send your test link.
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                        padding: 18,
                        borderRadius: 18,
                        border: `1px solid ${e2.feeAck ? "#C42B2B" : "#DDE2EC"}`,
                        background: "#FFFFFF",
                      }}
                    >
                      <Checkbox
                        label={`I understand the programme fee: ${fee.upfront} + GST upfront (less any scholarship) and ${fee.success} + GST only after I’m placed.`}
                        checked={f.feeAck}
                        onChange={app.onFeeAck}
                      />
                      <a className="tlink" href="#fees" style={{ fontSize: 13, paddingLeft: 30 }}>
                        See the full fee, scholarship and refund terms
                      </a>
                      {e2.feeAck && (
                        <span role="alert" style={{ fontSize: 13, color: "#C42B2B", paddingLeft: 30 }}>
                          Please confirm you’ve read the programme fee.
                        </span>
                      )}
                    </div>
                    <SmsConsentField checked={f.sms} onChange={app.onSms} disabled={app.submitting} />
                    {app.submitError && (
                      <p role="alert" style={{ margin: 0, fontSize: 14, color: "#C42B2B" }}>
                        {app.submitError}
                      </p>
                    )}
                    <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
                      <Button variant="primary" size="lg" onClick={() => void app.submit()} disabled={app.submitting}>
                        {app.submitting ? "Submitting…" : "Submit application"}
                      </Button>
                      <Button variant="ghost" size="lg" onClick={app.toStep1}>
                        Back
                      </Button>
                    </div>
                  </div>
                )}

                {app.done && (
                  <div
                    className="vin"
                    role="status"
                    style={{ display: "flex", flexDirection: "column", gap: 16, alignItems: "flex-start", padding: 24, borderRadius: 22, background: "#E6F6F4" }}
                  >
                    <span style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 24, color: "#0E1B3D" }}>Application received.</span>
                    <span style={{ fontSize: 16, color: "#0E1B3D" }}>Taking you to your next steps…</span>
                    <Link className="tlink" href={routes.dubaiThanks}>
                      See what happens next
                    </Link>
                  </div>
                )}
              </div>

              <aside
                style={{
                  position: "relative",
                  flex: "2 1 340px",
                  minWidth: 0,
                  padding: "clamp(28px, 5vw, 64px)",
                  background: "rgba(242,242,242,.72)",
                  borderLeft: "1px solid #E7ECF5",
                  display: "flex",
                  flexDirection: "column",
                  gap: 24,
                }}
              >
                <span style={asideLabel}>Your track</span>
                <div style={{ display: "flex", alignItems: "center", gap: 14, padding: 18, borderRadius: 20, background: "#FFFFFF", boxShadow: "0 12px 30px rgba(14,27,61,.06)" }}>
                  <span style={{ ...center, width: 44, height: 44, borderRadius: 14, background: "#EEF3FC", color: "#2857C4" }}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="7" width="18" height="13" rx="2" />
                      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                  </span>
                  <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                    <span style={{ font: "600 17px var(--font-body)", color: "#0E1B3D" }}>{roleCur ? roleCur.one : "Choose a track above"}</span>
                    <span style={{ fontSize: 13, color: "#4A5675" }}>Batch 1 · Dubai</span>
                  </span>
                </div>
                <span style={{ ...asideLabel, marginTop: 8 }}>What happens next</span>
                <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 16 }}>
                  {[
                    "We message you on WhatsApp within 24 hours.",
                    "You get your eligibility test link (₹6,000, via prepn.ai).",
                    "You receive your score and your scholarship, in writing.",
                    `You reserve one of the ${cohortSize} seats and move to Dubai on 21 January 2027.`,
                  ].map((s, i) => (
                    <li key={s} style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
                      <span
                        style={{
                          ...center,
                          flex: "none",
                          width: 28,
                          height: 28,
                          borderRadius: "50%",
                          background: "#0E1B3D",
                          color: "#FFFFFF",
                          font: "600 13px var(--font-body)",
                        }}
                      >
                        {i + 1}
                      </span>
                      <span style={{ fontSize: 16, lineHeight: 1.5, color: "#0E1B3D" }}>{s}</span>
                    </li>
                  ))}
                </ol>
                <span style={{ ...asideLabel, marginTop: 8 }}>Programme fee</span>
                <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: 18, borderRadius: 20, background: "#0E1B3D", color: "#FFFFFF" }}>
                  <span style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 15 }}>
                    <span style={{ color: "#D6DDEB" }}>Upfront</span>
                    <b style={{ fontWeight: 600 }}>{fee.upfront} + GST</b>
                  </span>
                  <span style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 15 }}>
                    <span style={{ color: "#D6DDEB" }}>After you’re placed</span>
                    <b style={{ fontWeight: 600 }}>{fee.success} + GST</b>
                  </span>
                  <span style={{ height: 1, background: "rgba(255,255,255,.14)" }} />
                  <span style={{ fontSize: 14, lineHeight: 1.5, color: "#9FE3DC" }}>
                    Flights, visa fees, stay and food included. Up to 100% scholarship on the upfront fee. Up to 100% back if not placed in 3 months.
                  </span>
                </div>
                <div
                  style={{
                    marginTop: "auto",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "12px 16px",
                    borderRadius: 999,
                    background: "#FFFFFF",
                    alignSelf: "flex-start",
                    font: "600 14px var(--font-body)",
                    color: "#0E1B3D",
                  }}
                >
                  <span className="pulse" style={{ width: 8, height: 8, borderRadius: "50%", background: "#D93F3F" }} />
                  <span suppressHydrationWarning>{app.countdown}</span>
                </div>
              </aside>
            </div>
          </div>
        </section>
      </main>

      {/* ============ FOOTER ============ */}
      <footer style={{ background: "#FFFFFF", borderTop: "1px solid #DDE2EC", padding: "56px 0 120px" }}>
        <div style={{ ...wrap, display: "flex", flexWrap: "wrap", gap: "24px 48px", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={media.logo} alt="Surely Placed" loading="lazy" style={{ height: 36, width: "auto" }} />
            <span style={{ fontSize: 14, color: "#4A5675" }}>Surely Placed FZCO · IFZA Business Park, Dubai, UAE</span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 22px" }}>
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
          </div>
          <span style={{ width: "100%", fontSize: 14, color: "#4A5675" }}>© 2026 Surely Placed. All rights reserved.</span>
        </div>
      </footer>

      <div
        className="db-mbar"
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
          <Button variant="primary" size="lg" onClick={toApply} style={{ width: "100%" }}>
            Check Eligibility Now
          </Button>
        </span>
        <a
          href={contact.whatsapp}
          target="_blank"
          rel="noopener"
          aria-label="WhatsApp us"
          style={{ ...center, flex: "none", width: 52, height: 52, borderRadius: 14, background: "#E6F6F4", color: "#17766E" }}
        >
          <WhatsAppIcon />
        </a>
      </div>
    </div>
  );
}

const statCard: CSSProperties = { padding: 32, borderRadius: 30, background: "#F6F8FB", display: "flex", flexDirection: "column", gap: 8 };
const statNum: CSSProperties = {
  fontFamily: "var(--font-display)",
  fontWeight: 600,
  fontSize: "clamp(48px, 5vw, 72px)",
  lineHeight: 1,
  letterSpacing: "-0.02em",
  color: "#0E1B3D",
  fontVariantNumeric: "tabular-nums",
};
const entityLink: CSSProperties = {
  color: "#FFFFFF",
  textDecoration: "none",
  fontSize: 16,
  display: "inline-flex",
  alignItems: "center",
  gap: 10,
  minHeight: 32,
};
const pill: CSSProperties = { display: "inline-flex", alignItems: "center", gap: 8, padding: "8px 14px", borderRadius: 999, font: "600 13px var(--font-body)" };
const asideLabel: CSSProperties = { font: "600 12px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#4A5675" };

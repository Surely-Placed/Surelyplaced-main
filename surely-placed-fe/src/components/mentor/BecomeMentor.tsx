"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useAccordion } from "@/components/site/hooks";
import { blob, routes } from "@/lib/site";
import { journeySteps, mentorCriteria, mentorFaqs } from "./data";
import { IcArrowRight, IcBolt, IcChart, IcCheck, IcClock, IcGlobe, IcPlus } from "./icons";
import { MentorBookend } from "./Bookend";
import "@/app/styles/mentor.css";

const perks: { icon: ReactNode; text: string }[] = [
  { icon: <IcBolt />, text: "Earn 2.5x-4x typical hourly rates as a career mentor." },
  { icon: <IcGlobe />, text: "Mentor professionals globally through structured cohorts." },
  { icon: <IcChart />, text: "Use analytics-backed frameworks for measurable impact." },
];

const iconTile = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
} as const;

/** /become-mentor: hero, who we look for, the 5-step mentor journey, FAQ and bookend. */
export function BecomeMentor() {
  const [js, setJs] = useState(0);
  const faq = useAccordion(0);

  return (
    <>
      {/* ============ HERO ============ */}
      <section style={{ position: "relative", overflow: "hidden", padding: "clamp(56px, 7vw, 104px) 0" }}>
        <div
          className="wrap"
          style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 480px), 1fr))", gap: "clamp(40px, 5vw, 72px)", alignItems: "center" }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <p className="eyb">Become a Mentor</p>
            <h1 className="h1">
              Transform Careers. <br />
              <span style={{ color: "#2857C4" }}>Become a Mentor Online.</span>
            </h1>
            <p className="lead" style={{ maxWidth: 560 }}>
              Share your expertise, coach ambitious talent, and join our global network of world-class coaches transforming careers.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              <Link className="btn btn-p btn-lg" href={routes.coachForm}>
                Apply Now
              </Link>
              <Link className="btn btn-o btn-lg" href={routes.bookACall}>
                Book A Call
              </Link>
            </div>
            <ul style={{ margin: "8px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12 }}>
              {perks.map((p) => (
                <li key={p.text} style={{ display: "flex", gap: 14, alignItems: "center", fontSize: 17, color: "#0E1B3D" }}>
                  <span
                    style={{
                      ...iconTile,
                      flex: "none",
                      width: 44,
                      height: 44,
                      borderRadius: 14,
                      background: "#FFFFFF",
                      color: "#2857C4",
                      boxShadow: "0 8px 20px rgba(14,27,61,.06)",
                    }}
                  >
                    {p.icon}
                  </span>
                  {p.text}
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-hero-visual" style={{ position: "relative", minHeight: 520 }}>
            <div className="mt-hero-frame" style={{ position: "absolute", inset: "0 0 48px 48px", borderRadius: 34, overflow: "hidden", boxShadow: "0 30px 80px rgba(14,27,61,.16)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={blob("1a744caea1f6945847363d25cc996062")}
                alt="A senior mentor coaching a learner through a live interview-preparation session"
                loading="eager"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </div>
            <div
              className="float"
              style={{
                position: "absolute",
                left: 0,
                bottom: 0,
                background: "#FFFFFF",
                borderRadius: 22,
                padding: "18px 20px",
                boxShadow: "0 20px 60px rgba(14,27,61,.16)",
                display: "flex",
                alignItems: "center",
                gap: 14,
                maxWidth: 320,
              }}
            >
              <span style={{ ...iconTile, width: 46, height: 46, borderRadius: 14, background: "#E6F6F4", color: "#17766E" }}>
                <IcClock />
              </span>
              <span style={{ fontSize: 15, lineHeight: 1.45, color: "#0E1B3D" }}>Commitment of ~25 live hours per cohort; flexible scheduling.</span>
            </div>
          </div>
        </div>
      </section>

      {/* ============ WHO WE LOOK FOR ============ */}
      <section className="sec rv" style={{ background: "#FFFFFF" }}>
        <div
          className="wrap"
          style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 440px), 1fr))", gap: "clamp(32px, 5vw, 72px)", alignItems: "center" }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <h2 className="h2">Who We Look For?</h2>
            <p className="lead">We’re looking for proven experts who can simplify complex concepts, mentor global learners, and shape careers through structured cohorts.</p>
            <div>
              <Link className="btn btn-p btn-lg" href={routes.coachForm}>
                Apply Now
              </Link>
            </div>
          </div>
          <ul
            style={{
              margin: 0,
              padding: "clamp(26px, 3vw, 40px)",
              listStyle: "none",
              display: "flex",
              flexDirection: "column",
              gap: 18,
              borderRadius: 30,
              background: "#F6F8FB",
            }}
          >
            {mentorCriteria.map((t) => (
              <li key={t} style={{ display: "flex", gap: 14, alignItems: "flex-start", fontSize: 17, lineHeight: 1.55, color: "#2B3756" }}>
                <span style={{ ...iconTile, flex: "none", width: 28, height: 28, borderRadius: 9, background: "#E6F6F4", color: "#17766E" }}>
                  <IcCheck />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ============ JOURNEY ============ */}
      <section className="sec rv">
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 44 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 24, justifyContent: "space-between", alignItems: "flex-end" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 720 }}>
              <p className="eyb">Mentoring Made Simple</p>
              <h2 className="h2">Your Mentor Journey</h2>
              <p className="lead">Join, onboard, match, and start mentoring. We make career coaching opportunities easy and high-impact.</p>
            </div>
            <Link className="tlink" href={routes.coachForm}>
              Start Mentoring Today <IcArrowRight />
            </Link>
          </div>
          <div style={{ position: "relative" }}>
            <div aria-hidden="true" style={{ position: "absolute", left: "4%", right: "4%", top: 31, height: 3, borderRadius: 3, background: "#DDE2EC" }}>
              <div
                style={{
                  height: "100%",
                  width: `${(js / 4) * 92}%`,
                  borderRadius: 3,
                  background: "linear-gradient(90deg, #38BDB1, #2857C4)",
                  transition: "width .6s cubic-bezier(.2,.8,.2,1)",
                }}
              />
            </div>
            <ol
              className="mt-jgrid"
              style={{ position: "relative", margin: 0, padding: 0, listStyle: "none", display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 14 }}
            >
              {journeySteps.map(([title, text], i) => {
                const sel = js === i;
                const done = i <= js;
                return (
                  <li key={title}>
                    <button
                      type="button"
                      aria-pressed={sel}
                      onClick={() => setJs(i)}
                      onMouseEnter={() => setJs(i)}
                      style={{
                        width: "100%",
                        border: 0,
                        background: "none",
                        padding: 0,
                        textAlign: "left",
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        gap: 16,
                        color: "#0E1B3D",
                      }}
                    >
                      <span
                        style={{
                          ...iconTile,
                          width: 64,
                          height: 64,
                          borderRadius: "50%",
                          font: "600 20px var(--font-display)",
                          background: done ? "#2857C4" : "#FFFFFF",
                          color: done ? "#FFFFFF" : "#0E1B3D",
                          boxShadow: "0 0 0 6px #F2F2F2",
                          transition: "background .3s, color .3s",
                        }}
                      >
                        {i + 1}
                      </span>
                      <span
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 8,
                          padding: 20,
                          borderRadius: 22,
                          background: sel ? "#FFFFFF" : "rgba(255,255,255,.5)",
                          boxShadow: sel ? "0 20px 50px rgba(14,27,61,.1)" : "none",
                          transition: "background .3s, box-shadow .3s",
                          minHeight: 150,
                        }}
                      >
                        <h3 style={{ margin: 0, font: "600 18px/1.3 var(--font-display)" }}>{title}</h3>
                        <span style={{ fontSize: 15, lineHeight: 1.55, color: "#4A5675" }}>{text}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* ============ FAQ ============ */}
      <section id="faq" className="sec rv" style={{ scrollMarginTop: 88 }}>
        <div className="wrap" style={{ display: "flex", flexWrap: "wrap", gap: 56 }}>
          <div
            className="sp-stickytitle"
            style={{
              flex: "1 1 320px",
              maxWidth: 420,
              display: "flex",
              flexDirection: "column",
              gap: 16,
              alignSelf: "flex-start",
            }}
          >
            <p className="eyb">FAQ</p>
            <h2 className="h2">
              Frequently Asked <br />
              Questions
            </h2>
          </div>
          <div style={{ flex: "2 1 520px", display: "flex", flexDirection: "column", borderTop: "1px solid #DDE2EC" }}>
            {mentorFaqs.map((x, i) => (
              <div key={x.q} className={`acc ${faq.isOpen(i) ? "open" : ""}`} style={{ borderBottom: "1px solid #DDE2EC" }}>
                <h3 style={{ margin: 0 }}>
                  <button
                    type="button"
                    id={`faq-q${i}`}
                    aria-expanded={faq.isOpen(i)}
                    aria-controls={`faq-a${i}`}
                    onClick={() => faq.toggle(i)}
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
                    {x.q}
                    <span
                      className="pl"
                      aria-hidden="true"
                      style={{ ...iconTile, flex: "none", width: 40, height: 40, borderRadius: "50%", background: "#EEF3FC", color: "#2857C4" }}
                    >
                      <IcPlus />
                    </span>
                  </button>
                </h3>
                <div className="ab" id={`faq-a${i}`} role="region" aria-labelledby={`faq-q${i}`}>
                  <div>
                    <p style={{ margin: 0, padding: "0 64px 24px 0", fontSize: 17, lineHeight: 1.65, color: "#4A5675" }}>{x.a}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ BOOKEND ============ */}
      <MentorBookend applyHref={routes.coachForm} />
    </>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import "@/app/styles/meet-cohorts.css";
import { useAccordion, useReducedMotion, useScrollFrame } from "@/components/site/hooks";
import { blob, routes } from "@/lib/site";
import { mcFaqs } from "./data";

/* ---------------- DROPS hero card ---------------- */
const DROP_NAMES = ["Desert", "River", "Pond", "Ocean", "Super"];
const DROP_FILL = [
  "linear-gradient(180deg,#F2D7A6,#E3B877)",
  "linear-gradient(180deg,#9FE3DC,#38BDB1)",
  "linear-gradient(180deg,#7FD0C8,#2A9D93)",
  "linear-gradient(180deg,#6F95E6,#2857C4)",
  "linear-gradient(180deg,#2857C4,#0E1B3D)",
];

function DropsCard() {
  const reduced = useReducedMotion();
  const [drop, setDrop] = useState(0);
  const [hold, setHold] = useState(false);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (reduced || hold || locked) return;
    const t = setInterval(() => setDrop((d) => (d + 1) % 5), 2600);
    return () => clearInterval(t);
  }, [reduced, hold, locked]);

  return (
    <div
      className="card"
      style={{ position: "relative", padding: "clamp(26px, 3vw, 40px)", display: "flex", flexDirection: "column", gap: 22 }}
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <span style={{ font: "600 13px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#17766E" }}>DROPS framework</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <span style={{ font: "600 13px var(--font-body)", color: "#4A5675" }}>Level {drop + 1} of 5</span>
          {!reduced && (
            <button type="button" onClick={() => setLocked(true)} disabled={locked} aria-label={locked ? "Levels paused" : "Pause levels"} style={{ minHeight: 32, padding: "0 10px", borderRadius: 999, border: "1px solid #DDE2EC", background: "#FFFFFF", font: "600 12px var(--font-body)", color: "#0E1B3D", cursor: locked ? "default" : "pointer" }}>
              {locked ? "Paused" : "Pause"}
            </button>
          )}
        </span>
      </div>
      <div aria-hidden="true" style={{ position: "relative", height: 210, borderRadius: 22, overflow: "hidden", background: "linear-gradient(180deg, #F6F8FB, #EEF3FC)" }}>
        {DROP_NAMES.map((n, i) => (
          <div
            key={n}
            style={{
              position: "absolute",
              bottom: 0,
              left: `${4 + i * 19.5}%`,
              width: "17%",
              height: `${28 + i * 14}%`,
              borderRadius: "16px 16px 0 0",
              background: DROP_FILL[i],
              opacity: i <= drop ? 1 : 0.28,
              transition: "height .7s cubic-bezier(.2,.8,.2,1), opacity .4s",
            }}
          />
        ))}
        <div
          style={{
            position: "absolute",
            left: `${12.5 + drop * 19.5}%`,
            top: 18,
            transform: "translateX(-50%)",
            transition: "left .6s cubic-bezier(.2,.8,.2,1)",
            background: "#0E1B3D",
            color: "#FFFFFF",
            font: "600 13px var(--font-body)",
            padding: "6px 12px",
            borderRadius: 999,
            whiteSpace: "nowrap",
          }}
        >
          {DROP_NAMES[drop]}
        </div>
      </div>
      <div className="mc-drops" role="group" aria-label="DROPS levels" style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
        {DROP_NAMES.map((n, i) => {
          const sel = drop === i;
          return (
            <button
              key={n}
              type="button"
              aria-pressed={sel}
              onClick={() => {
                setDrop(i);
                setLocked(true);
              }}
              style={{
                minHeight: 48,
                borderRadius: 14,
                border: `1px solid ${sel ? "#0E1B3D" : "#DDE2EC"}`,
                background: sel ? "#0E1B3D" : "#FFFFFF",
                color: sel ? "#FFFFFF" : "#0E1B3D",
                font: "600 14px var(--font-body)",
                cursor: "pointer",
                transition: "background .25s, color .25s, border-color .25s",
              }}
            >
              {n}
            </button>
          );
        })}
      </div>
      <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6, color: "#4A5675" }}>
        Start at your right level with our DROPS framework: from Desert to Super, ensuring structured, skill-based growth.
      </p>
    </div>
  );
}

/* ---------------- Why cards ---------------- */
const whyCards = [
  {
    title: "Skill-Based Cohorts (DROPS)",
    body: "Start at your right level with our DROPS framework: from Desert to Super, ensuring structured, skill-based growth.",
    tone: "blue",
    icon: (
      <>
        <path d="M12 3l9 5-9 5-9-5 9-5z" />
        <path d="M3 13l9 5 9-5" />
      </>
    ),
  },
  {
    title: "Mentor-Led Learning",
    body: "Each cohort is powered by elite mentors from top firms, guiding you with real-world frameworks and actionable feedback.",
    tone: "teal",
    icon: (
      <>
        <circle cx="9" cy="7" r="3.5" />
        <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
        <path d="M16 4.5a3.5 3.5 0 0 1 0 6.5" />
        <path d="M18.5 14.5c1.9.8 3 2.6 3 5.5" />
      </>
    ),
  },
  {
    title: "Peer Accountability",
    body: "Stay consistent through buddy sessions and small-group practice that keep you accountable and interview-ready.",
    tone: "blue",
    icon: (
      <>
        <circle cx="8" cy="8" r="3" />
        <circle cx="16" cy="8" r="3" />
        <path d="M2 20c0-3 2.7-5 6-5s6 2 6 5" />
        <path d="M14 15.3c.6-.2 1.3-.3 2-.3 3.3 0 6 2 6 5" />
      </>
    ),
  },
  {
    title: "Interview Analytics Loop",
    body: "Get interview feedback based on your real sessions (with consent) so you can improve faster and fix what matters most.",
    tone: "teal",
    icon: (
      <>
        <path d="M3 3v18h18" />
        <path d="M7 15l4-4 3 3 5-6" />
      </>
    ),
  },
] as const;

/* ---------------- Story video ---------------- */
const CHAPTERS: { no: string; verb: string; rest: string; t: number; ts: string }[] = [
  { no: "01", verb: "Articulate", rest: "your projects", t: 24.5, ts: "0:24" },
  { no: "02", verb: "Position", rest: "your experience", t: 26.5, ts: "0:26" },
  { no: "03", verb: "Tailor", rest: "your resume to each role", t: 28.5, ts: "0:28" },
  { no: "04", verb: "Approach", rest: "every interview differently", t: 31, ts: "0:31" },
];
const POSTER = blob("fe23159abbea6ec156af1ede5294f380");

function StorySection() {
  const tv = useRef<HTMLVideoElement>(null);
  const [tvOn, setTvOn] = useState(false);
  const [tvAt, setTvAt] = useState(-1);

  // Lazy poster: set it once the video is within 600px of the viewport.
  useEffect(() => {
    const el = tv.current;
    if (!el || el.poster) return;
    if (!("IntersectionObserver" in window)) {
      el.poster = POSTER;
      return;
    }
    const io = new IntersectionObserver(
      (en) => {
        if (en.some((x) => x.isIntersecting)) {
          el.poster = POSTER;
          io.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Pause when the video scrolls fully out of view.
  useScrollFrame((_y, vh) => {
    const v = tv.current;
    if (v && !v.paused) {
      const r = v.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) v.pause();
    }
  });

  const playStory = (t?: number) => {
    const v = tv.current;
    if (!v) return;
    v.controls = true;
    v.muted = false;
    if (typeof t === "number") {
      try {
        v.currentTime = t;
      } catch {}
    }
    const p = v.play();
    if (p && p.catch) p.catch(() => {});
    setTvOn(true);
    if (typeof t === "number") setTvAt(t);
  };

  return (
    <section id="stories" className="sec rv" aria-labelledby="stories-h" style={{ scrollMarginTop: 88, background: "#FFFFFF" }}>
      <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 48 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 720 }}>
          <p className="eyb">Transformation Stories</p>
          <h2 id="stories-h" className="h2">
            Real Results, Real Impact
          </h2>
          <p className="lead">Discover how structured career coaching turned near-misses into solid offers.</p>
        </div>
        <div className="mc-tvgrid">
          <figure style={{ margin: 0, display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ position: "relative", aspectRatio: "16 / 9", borderRadius: 30, overflow: "hidden", background: "#0E1B3D", boxShadow: "0 30px 70px rgba(14,27,61,.18)" }}>
              <video
                ref={tv}
                preload="none"
                playsInline
                onPlay={() => setTvOn(true)}
                aria-label="Rithvik Rohan, Senior Software Engineer at Walmart Global Tech, on working with Surely Placed. Captions are burned in."
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              >
                <source src={blob("a51539c4a6c7360ed3278252a5fe7658")} type="video/mp4" />
              </video>
              {!tvOn && (
                <button
                  type="button"
                  className="mc-tvplay"
                  onClick={() => playStory()}
                  aria-label="Play Rithvik Rohan's story, 1 minute 2 seconds, with sound"
                  style={{
                    position: "absolute",
                    inset: 0,
                    border: 0,
                    padding: 0,
                    cursor: "pointer",
                    background: "linear-gradient(180deg, rgba(14,27,61,0) 45%, rgba(14,27,61,.62) 100%)",
                    display: "flex",
                    alignItems: "flex-end",
                    textAlign: "left",
                  }}
                >
                  <span className="mc-tvcap" style={{ padding: "0 0 28px 30px", display: "flex", flexDirection: "column", gap: 6, color: "#FFFFFF" }}>
                    <span className="mc-tvmeta" style={{ font: "600 12px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", opacity: 0.85 }}>
                      Video story · 1:02 · captions on
                    </span>
                    <span className="mc-tvtitle" style={{ font: "600 22px var(--font-display)" }}>
                      Watch Rithvik’s story
                    </span>
                  </span>
                  <span
                    className="mc-tvbtn"
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      left: "50%",
                      top: "50%",
                      width: 92,
                      height: 92,
                      margin: "-46px 0 0 -46px",
                      borderRadius: "50%",
                      background: "#FFFFFF",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxShadow: "0 18px 44px rgba(14,27,61,.3)",
                    }}
                  >
                    <svg width="30" height="30" viewBox="0 0 24 24" fill="#2857C4" aria-hidden="true">
                      <path d="M8 5l12 7-12 7z" />
                    </svg>
                  </span>
                </button>
              )}
            </div>
            <figcaption style={{ font: "400 13px var(--font-body)", color: "#4A5675" }}>
              Shared with consent. Individual experience; results vary by person, role and market.
            </figcaption>
          </figure>
          <aside
            aria-label="About this story"
            style={{
              borderRadius: 30,
              background: "#F2F2F2",
              padding: "clamp(26px, 2.6vw, 38px)",
              display: "flex",
              flexDirection: "column",
              gap: 22,
              boxShadow: "0 20px 60px rgba(14,27,61,.06)",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <h3 style={{ margin: 0, font: "600 20px var(--font-display)", color: "#0E1B3D" }}>Rithvik Rohan</h3>
              <span style={{ font: "400 15px var(--font-body)", color: "#4A5675" }}>Senior Software Engineer · Walmart Global Tech</span>
            </div>
            <blockquote
              style={{ margin: 0, padding: "0 0 0 18px", borderLeft: "3px solid #38BDB1", font: "600 clamp(24px, 2.2vw, 30px)/1.2 var(--font-display)", color: "#0E1B3D" }}
            >
              Same hard work. <br />
              <span style={{ color: "#2857C4" }}>A different approach.</span>
            </blockquote>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <p style={{ margin: 0, font: "600 12px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#17766E" }}>What actually changed</p>
              <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 }}>
                {CHAPTERS.map((c) => {
                  const on = tvAt === c.t;
                  return (
                    <li key={c.no}>
                      <button
                        type="button"
                        className="mc-tvch"
                        onClick={() => playStory(c.t)}
                        aria-label={`Jump to ${c.ts}: ${c.verb} ${c.rest}`}
                        style={{
                          width: "100%",
                          minHeight: 48,
                          display: "flex",
                          alignItems: "center",
                          gap: 14,
                          border: `1px solid ${on ? "#2857C4" : "#DDE2EC"}`,
                          background: on ? "#FFFFFF" : "#F6F8FB",
                          borderRadius: 16,
                          padding: "10px 14px",
                          cursor: "pointer",
                          textAlign: "left",
                          font: "500 16px var(--font-body)",
                          color: "#0E1B3D",
                        }}
                      >
                        <span style={{ font: "600 13px var(--font-body)", color: "#17766E", minWidth: 22 }}>{c.no}</span>
                        <span style={{ flex: 1 }}>
                          <span style={{ color: "#2857C4", fontWeight: 600 }}>{c.verb}</span> {c.rest}
                        </span>
                        <span style={{ font: "500 12px var(--font-body)", color: "#4A5675" }}>{c.ts}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          </aside>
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
            Frequently Asked <br />
            Questions
          </h2>
        </div>
        <div style={{ flex: "2 1 520px", display: "flex", flexDirection: "column", borderTop: "1px solid #DDE2EC" }}>
          {mcFaqs.map((f, i) => (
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

/* ---------------- Page ---------------- */
export function MeetCohorts() {
  return (
    <>
      {/* ============ HERO ============ */}
      <section style={{ position: "relative", overflow: "hidden", padding: "clamp(56px, 7vw, 104px) 0 clamp(64px, 7vw, 112px)" }}>
        <div
          aria-hidden="true"
          className="glow"
          style={{
            position: "absolute",
            width: 720,
            height: 720,
            right: -220,
            top: -260,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(56,189,177,.18), rgba(56,189,177,0) 70%)",
          }}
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
            <p className="eyb">Meet Cohorts</p>
            <h1 className="h1">
              Build <span style={{ whiteSpace: "nowrap" }}>Job-Ready</span> Skills With <span style={{ whiteSpace: "nowrap" }}>Mentor-Led</span> Cohorts
            </h1>
            <p className="lead" style={{ maxWidth: 560 }}>
              Learn with mentors, buddies, and career analytics that turn rejections into repeatable interview success.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
              <Link className="btn btn-p btn-lg" href={routes.bookACall}>
                Book A Call
              </Link>
              <a className="tlink" href="#why">
                Why Surely Placed{" "}
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </a>
            </div>
          </div>
          <DropsCard />
        </div>
      </section>

      {/* ============ WHY ============ */}
      <section id="why" className="sec rv" style={{ scrollMarginTop: 88, paddingTop: "clamp(40px, 5vw, 72px)" }}>
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 760 }}>
            <p className="eyb">The Surely Placed Advantage</p>
            <h2 className="h2">Why Surely Placed</h2>
            <p className="lead">We merge mentorship, analytics, and community accountability: making career advancement coaching accessible, effective, and human.</p>
          </div>
          <div className="mc-why" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", gap: 20 }}>
            {whyCards.map((c, i) => (
              <article
                key={c.title}
                className="card lift rv"
                style={{ padding: "clamp(28px, 3vw, 40px)", display: "flex", flexDirection: "column", gap: 16, transitionDelay: `${i * 80}ms` }}
              >
                <span
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 18,
                    background: c.tone === "blue" ? "#EEF3FC" : "#E6F6F4",
                    color: c.tone === "blue" ? "#2857C4" : "#17766E",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {c.icon}
                  </svg>
                </span>
                <h3 className="h3">{c.title}</h3>
                <p className="p">{c.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ============ STORIES ============ */}
      <StorySection />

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
              style={{
                position: "absolute",
                width: 520,
                height: 520,
                left: -160,
                top: -260,
                borderRadius: "50%",
                background: "radial-gradient(circle, rgba(56,189,177,.22), rgba(56,189,177,0) 70%)",
              }}
            />
            <div
              aria-hidden="true"
              className="glow"
              style={{
                position: "absolute",
                width: 560,
                height: 560,
                right: -200,
                bottom: -300,
                borderRadius: "50%",
                background: "radial-gradient(circle, rgba(40,87,196,.18), rgba(40,87,196,0) 70%)",
                animationDelay: "-9s",
              }}
            />
            <h2 className="h2" style={{ position: "relative", maxWidth: 860, fontSize: "clamp(36px, 4.4vw, 60px)", lineHeight: 1.06 }}>
              Your Career: <span style={{ color: "#2857C4" }}>Coached, Tracked,</span> and Transformed
            </h2>
            <p className="lead" style={{ position: "relative", maxWidth: 640 }}>
              Join a network of world-class coaches, share your expertise, and earn while guiding learners’ growth.
            </p>
            <div style={{ position: "relative", display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
              <Link className="btn btn-p btn-lg" href={routes.bookACall}>
                Book A Call
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

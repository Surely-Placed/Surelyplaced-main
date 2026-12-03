"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { blob, media, routes } from "@/lib/site";
import { storyFaq } from "./data";
import { OsFaqList } from "./Faq";
import "@/app/styles/our-story.css";

type LocId = "us" | "ca" | "uk" | "ae" | "in" | "au";

const PINS: { id: LocId; name: string; x: number; y: number; office?: boolean }[] = [
  { id: "us", name: "Salt Lake City, United States", x: 21.89, y: 29.18, office: true },
  { id: "ca", name: "Canada", x: 30.32, y: 27.23 },
  { id: "uk", name: "United Kingdom", x: 49.97, y: 22.03 },
  { id: "ae", name: "Dubai, United Arab Emirates", x: 64.65, y: 39.77, office: true },
  { id: "in", name: "Gandhinagar, India", x: 69.35, y: 41.12, office: true },
  { id: "au", name: "Australia", x: 89.06, y: 79.92 },
];

const OFFICES: { id: "in" | "us" | "ae"; city: string; addr: string; kind: string }[] = [
  { id: "in", city: "Gandhinagar, India", addr: "Capital Icon, Sargasan, Gandhinagar, Gujarat 382421", kind: "Team base · Office" },
  { id: "us", city: "Salt Lake City, USA", addr: "Salt Lake City, Utah, USA", kind: "Coaching market · Office" },
  { id: "ae", city: "Dubai, UAE", addr: "IFZA Business Park, Dubai, UAE", kind: "Coaching market · Office" },
];

function Ico({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

const target = (
  <>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5" />
    <circle cx="12" cy="12" r="1" />
  </>
);

const edge: { icon: ReactNode; n: string; h: string; p: string }[] = [
  {
    icon: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
    n: "01",
    h: "Elite Mentors",
    p: "Mentors from FAANG, Fortune 500 firms, and top global startups bring years of experience.",
  },
  {
    icon: (
      <>
        <path d="M22 2L11 13" />
        <path d="M22 2l-7 20-4-9-9-4z" />
      </>
    ),
    n: "02",
    h: "Done\u2011for\u2011You Applications",
    p: "Our team applies, tracks, and maintains your interview funnel so you can focus on one thing: performing better every time.",
  },
  {
    icon: (
      <>
        <path d="M3 3v18h18" />
        <path d="M7 15l4-4 3 3 5-6" />
      </>
    ),
    n: "03",
    h: "Interview Analytics",
    p: "Every interview (with consent) is recorded, analyzed, and improved upon. We fix what failed and double down on what works.",
  },
  {
    icon: (
      <>
        <circle cx="8" cy="8" r="3" />
        <circle cx="16" cy="8" r="3" />
        <path d="M2 20c0-3 2.7-5 6-5s6 2 6 5" />
        <path d="M14 15.3c.6-.2 1.3-.3 2-.3 3.3 0 6 2 6 5" />
      </>
    ),
    n: "04",
    h: "Buddy Accountability",
    p: "Each learner joins a small group led by a mentor and buddy, because consistency, not talent, decides who gets placed.",
  },
  {
    icon: target,
    n: "05",
    h: "Lifecycle Guidance",
    p: "Our support continues beyond placement. We help you navigate your first 90 days, ensuring your transition is confident and complete.",
  },
  {
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
      </>
    ),
    n: "06",
    h: "Global Orientation",
    p: "We prepare you for roles in the US, UK, Canada, and beyond, building global readiness that lasts beyond one placement.",
  },
];

const darkP = { position: "relative", margin: 0, fontSize: 17, lineHeight: 1.6, color: "#D6DDEB" } as const;

export function OurStoryPage() {
  const [loc, setLoc] = useState<LocId>("us");

  return (
    <>
      {/* ============ STAT RIBBON ============ */}
      <div style={{ background: "#0E1B3D", color: "#FFFFFF" }}>
        <div className="wrap" style={{ minHeight: 52, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: 15 }}>
          <p style={{ margin: 0 }}>
            <span aria-hidden="true" style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: "#38BDB1", marginRight: 8, verticalAlign: "middle" }} />
            Our learners have earned <strong style={{ color: "#9FE3DC" }}>$157M+</strong> in offers and secured <strong style={{ color: "#9FE3DC" }}>25,000+</strong> top-tier
            interviews.
          </p>
        </div>
      </div>

      {/* ============ HERO ============ */}
      <section style={{ position: "relative", overflow: "hidden", padding: "clamp(56px, 7vw, 104px) 0" }}>
        <div
          className="wrap"
          style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 480px), 1fr))", gap: "clamp(40px, 5vw, 72px)", alignItems: "center" }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <p className="eyb">Our Story</p>
            <h1 className="h1">The Surely Placed Story: From Idea to Impact</h1>
            <p className="lead" style={{ maxWidth: 580 }}>
              Surely Placed was born to bridge the gap between ambition and opportunity, replacing guesswork with guidance and rejections with repeatable interview success.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
              <Link className="btn btn-p btn-lg" href={routes.bookACall}>
                Book A Call
              </Link>
              <a className="tlink" href="#edge">
                The Surely Placed Edge{" "}
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </a>
            </div>
          </div>
          <div className="os-hero-visual" style={{ position: "relative", minHeight: 460 }}>
            <div className="os-hero-frame" style={{ position: "absolute", inset: "0 0 40px 40px", borderRadius: 34, overflow: "hidden", boxShadow: "0 30px 80px rgba(14,27,61,.16)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={blob("fb65f7f9a6062ed1b718e6e96df70720")}
                alt="A Surely Placed cohort working through interview preparation together"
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
              }}
            >
              <span
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 14,
                  background: "#E6F6F4",
                  color: "#17766E",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ico size={22}>{target}</Ico>
              </span>
              <span style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ font: "600 16px var(--font-display)" }}>We build systems, not shortcuts.</span>
                <span style={{ fontSize: 14, color: "#4A5675" }}>Mentors · Buddies · Analytics</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ============ MISSION / VISION ============ */}
      <section className="sec rv" style={{ paddingTop: 0 }}>
        <div className="wrap" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", gap: 20 }}>
          <article className="card" style={{ padding: "clamp(32px, 4vw, 56px)", display: "flex", flexDirection: "column", gap: 18 }}>
            <span
              style={{
                width: 56,
                height: 56,
                borderRadius: 18,
                background: "#EEF3FC",
                color: "#2857C4",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ico size={26}>
                <path d="M5 21V4h11l-1.5 4L16 12H5" />
              </Ico>
            </span>
            <h2 className="h2" style={{ fontSize: "clamp(30px, 2.8vw, 40px)" }}>
              Our Mission
            </h2>
            <p className="p">
              We want to transform how people prepare for and pursue careers. Surely Placed brings together elite mentors, buddy support, and data-backed interview analytics to create
              real, repeatable interview success.
            </p>
            <p className="p">
              We build systems, not shortcuts. From your first mock interview to your first 90 days on the job, Surely Placed stays by your side, guiding growth long after you’re hired.
            </p>
          </article>
          <article
            style={{
              position: "relative",
              overflow: "hidden",
              borderRadius: 30,
              background: "#0E1B3D",
              color: "#FFFFFF",
              padding: "clamp(32px, 4vw, 56px)",
              display: "flex",
              flexDirection: "column",
              gap: 18,
            }}
          >
            <div
              aria-hidden="true"
              className="glow"
              style={{
                position: "absolute",
                width: 420,
                height: 420,
                right: -140,
                top: -160,
                borderRadius: "50%",
                background: "radial-gradient(circle, rgba(56,189,177,.35), rgba(56,189,177,0) 70%)",
              }}
            />
            <span
              style={{
                position: "relative",
                width: 56,
                height: 56,
                borderRadius: 18,
                background: "rgba(255,255,255,.1)",
                color: "#9FE3DC",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ico size={26}>
                <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" />
                <circle cx="12" cy="12" r="3" />
              </Ico>
            </span>
            <h2 className="h2" style={{ position: "relative", color: "#FFFFFF", fontSize: "clamp(30px, 2.8vw, 40px)" }}>
              Our Vision
            </h2>
            <p style={darkP}>
              We envision a world where career success is predictable, structured, and accessible, not left to chance. Surely Placed aims to be the global benchmark for
              mentorship-driven lifelong career transformation.
            </p>
            <p style={darkP}>We’re creating a future where every learner, anywhere, can prepare smarter, apply confidently, and get surely placed.</p>
          </article>
        </div>
      </section>

      {/* ============ EDGE ============ */}
      <section id="edge" className="sec rv" style={{ scrollMarginTop: 88, background: "#FFFFFF" }}>
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 760 }}>
            <p className="eyb">What Makes Us Different</p>
            <h2 className="h2">The Surely Placed Edge</h2>
            <p className="lead">We combine human mentorship and smart analytics to make every step from resume to offer deliberate, efficient, and effective.</p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", gap: 20 }}>
            {edge.map((e) => (
              <article key={e.n} className="card lift" style={{ background: "#F6F8FB", boxShadow: "none", padding: 30, display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 16,
                      background: "#EEF3FC",
                      color: "#2857C4",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ico size={24}>{e.icon}</Ico>
                  </span>
                  <span aria-hidden="true" style={{ font: "600 14px var(--font-body)", color: "#8A94A8" }}>
                    {e.n}
                  </span>
                </div>
                <h3 className="h3">{e.h}</h3>
                <p className="p" style={{ fontSize: 16 }}>
                  {e.p}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ============ LOCATIONS ============ */}
      <section id="locations" className="sec rv" style={{ scrollMarginTop: 88 }}>
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 720 }}>
            <p className="eyb">Our Locations</p>
            <h2 className="h2">Our Global Presence</h2>
          </div>
          <div className="os-locgrid" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.7fr) minmax(0, 1fr)", gap: 24, alignItems: "stretch" }}>
            <div className="card" style={{ position: "relative", padding: 24, overflow: "hidden" }}>
              <div style={{ position: "relative", aspectRatio: "1200 / 560" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={blob("7dc5b4ff6b6887404aac2a51ab63a867")}
                  alt="World map of Surely Placed offices in Salt Lake City, Dubai and Gandhinagar, and coaching markets in the US, Canada, the UK, the UAE and Australia"
                  loading="lazy"
                  style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
                />
                {PINS.map((p) => {
                  const sel = p.id === loc;
                  const color = p.id === "in" ? "#0E1B3D" : sel ? "#2857C4" : p.office ? "#2857C4" : "#38BDB1";
                  const dot = sel ? 18 : p.office ? 13 : 10;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-label={p.name + (p.office ? " office" : " coaching market")}
                      aria-pressed={sel}
                      onClick={() => setLoc(p.id)}
                      style={{
                        position: "absolute",
                        left: `${p.x}%`,
                        top: `${p.y}%`,
                        transform: "translate(-50%, -50%)",
                        width: 44,
                        height: 44,
                        border: 0,
                        background: "none",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        zIndex: sel ? 5 : 2,
                      }}
                    >
                      <span className="pulse" aria-hidden="true" style={{ position: "absolute", width: 14, height: 14, borderRadius: "50%", background: color, opacity: 0.5 }} />
                      <span
                        aria-hidden="true"
                        style={{
                          position: "relative",
                          width: dot,
                          height: dot,
                          borderRadius: "50%",
                          background: color,
                          boxShadow: "0 0 0 4px #FFFFFF",
                          transition: "width .25s, height .25s",
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {OFFICES.map((o) => {
                const sel = o.id === loc;
                return (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={sel}
                    onClick={() => setLoc(o.id)}
                    style={{
                      textAlign: "left",
                      cursor: "pointer",
                      borderRadius: 24,
                      border: `1px solid ${sel ? "#2857C4" : "#DDE2EC"}`,
                      background: sel ? "#FFFFFF" : "rgba(255,255,255,.55)",
                      padding: 22,
                      display: "flex",
                      gap: 14,
                      alignItems: "flex-start",
                      transition: "background .25s, border-color .25s, box-shadow .25s",
                      boxShadow: sel ? "0 20px 50px rgba(14,27,61,.1)" : "none",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={media.flags[o.id]}
                      alt=""
                      style={{ width: 30, height: 20, borderRadius: 4, objectFit: "cover", boxShadow: "0 0 0 1px rgba(14,27,61,.12)", marginTop: 4 }}
                    />
                    <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <span style={{ font: "600 18px var(--font-display)", color: "#0E1B3D" }}>{o.city}</span>
                      <span style={{ fontSize: 15, color: "#4A5675" }}>{o.addr}</span>
                      <span style={{ fontSize: 14, color: "#17766E", fontWeight: 600 }}>{o.kind}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ============ FAQ ============ */}
      <section id="faq" className="sec rv" style={{ scrollMarginTop: 88 }}>
        <div className="wrap" style={{ display: "flex", flexWrap: "wrap", gap: 56 }}>
          <div className="sp-stickytitle" style={{ flex: "1 1 320px", maxWidth: 420, display: "flex", flexDirection: "column", gap: 16, alignSelf: "flex-start" }}>
            <p className="eyb">FAQ</p>
            <h2 className="h2">
              Frequently Asked <br />
              Questions
            </h2>
          </div>
          <OsFaqList items={storyFaq} />
        </div>
      </section>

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

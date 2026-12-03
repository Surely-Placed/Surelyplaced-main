"use client";

import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { Badge } from "@/components/ds";
import { blob } from "@/lib/site";
import { isReduced } from "./hooks";

const line = (w: string, bg: string, h = 5) => <span style={{ width: w, height: h, borderRadius: 3, background: bg }} />;

function tiltMove(e: MouseEvent<HTMLElement>) {
  if (isReduced()) return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5;
  const y = (e.clientY - r.top) / r.height - 0.5;
  el.style.transform = "perspective(1400px) rotateX(" + (-y * 5).toFixed(2) + "deg) rotateY(" + (x * 6).toFixed(2) + "deg)";
}

function Card({ i, focus, visual, icon, title, body, more }: { i: number; focus: boolean; visual: ReactNode; icon: ReactNode; title: string; body: string; more: string }) {
  const [open, setOpen] = useState(false);
  return (
    <article
      id={`offer-${i}`}
      className={`hm-ocard ${focus ? "focus" : ""}`}
      onMouseMove={tiltMove}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "";
      }}
    >
      <div aria-hidden="true" className="hm-dk">
        {visual}
      </div>
      {icon}
      <div className="hm-obody">
        <h3>{title}</h3>
        <p>{body}</p>
        <div id={`more-${i}`} className={`hm-more hm-dk ${open ? "open" : ""}`}>
          <div>
            <p style={{ margin: "0 0 4px", fontSize: 16, lineHeight: 1.65, color: "#4A5675" }}>{more}</p>
          </div>
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`more-${i}`}
          onClick={() => setOpen((o) => !o)}
          className="tlink hm-dk"
          style={{ background: "none", border: 0, padding: 0, cursor: "pointer", font: "600 15px var(--font-body)", alignSelf: "flex-start" }}
        >
          {open ? "Show less" : "Read more"}
        </button>
      </div>
    </article>
  );
}

const svgI = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const mIcon = (bg: string, fg: string, children: ReactNode) => (
  <span className="hm-oicon hm-mb" style={{ background: bg, color: fg }}>
    <svg {...svgI}>{children}</svg>
  </span>
);

const feedRows: [string, "blue" | "teal" | "success", string][] = [
  ["Senior Software Engineer", "blue", "Applied"],
  ["Data Analyst", "teal", "Shortlisted"],
  ["Product Manager", "success", "Interview"],
  ["Cloud Engineer", "blue", "Applied"],
];

const ResumeVisual = (
  <div className="hm-ovis">
    <div
      style={{
        position: "absolute",
        left: 28,
        top: 22,
        width: 150,
        height: 190,
        background: "#FFFFFF",
        borderRadius: 12,
        boxShadow: "0 12px 30px rgba(14,27,61,.10)",
        padding: 16,
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      <span style={{ width: 70, height: 8, borderRadius: 4, background: "#0E1B3D" }} />
      {line("96px", "#C9D1E0")}
      <span style={{ height: 1, background: "#E7ECF5", margin: "4px 0" }} />
      {line("100%", "#DDE2EC")}
      {line("88%", "#DDE2EC")}
      {line("94%", "#B8E6E1")}
      {line("70%", "#DDE2EC")}
      {line("100%", "#B8E6E1")}
      {line("80%", "#DDE2EC")}
      <span
        className="hm-scan"
        style={{
          position: "absolute",
          left: 8,
          right: 8,
          height: 26,
          borderRadius: 6,
          background: "linear-gradient(180deg, rgba(56,189,177,0), rgba(56,189,177,.28), rgba(56,189,177,0))",
          borderBottom: "2px solid #38BDB1",
        }}
      />
    </div>
    <div
      style={{
        position: "absolute",
        right: 22,
        top: 30,
        width: 150,
        padding: 14,
        background: "#FFFFFF",
        borderRadius: 16,
        boxShadow: "0 12px 30px rgba(14,27,61,.10)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 6,
      }}
    >
      <svg width="72" height="72" viewBox="0 0 72 72">
        <circle cx="36" cy="36" r="30" fill="none" stroke="#E7ECF5" strokeWidth="7" />
        <circle cx="36" cy="36" r="30" fill="none" stroke="#38BDB1" strokeWidth="7" strokeLinecap="round" pathLength={100} strokeDasharray="92 100" transform="rotate(-90 36 36)" />
        <text x="36" y="42" textAnchor="middle" fontSize="18" fontWeight="600" fill="#0E1B3D" fontFamily="Poppins, sans-serif">
          92
        </text>
      </svg>
      <span style={{ font: "600 11px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#4A5675" }}>ATS score</span>
    </div>
    <div style={{ position: "absolute", right: 22, bottom: 18, padding: "8px 12px", background: "#0E1B3D", color: "#FFFFFF", borderRadius: 999, font: "600 12px var(--font-body)" }}>
      Keywords 18 / 20
    </div>
  </div>
);

const tag = { position: "absolute", left: 8, bottom: 8, padding: "3px 8px", borderRadius: 999, background: "rgba(14,27,61,.78)", color: "#FFFFFF", font: "600 11px var(--font-body)" } as const;
const eq = (delay?: string) => <i className="hm-eq" style={{ width: 3, height: 16, borderRadius: 2, background: "#2857C4", animationDelay: delay }} />;

const MentorVisual = (
  <div className="hm-ovis" style={{ padding: 18, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 10 }}>
    <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1.35fr 1fr", gap: 10 }}>
      <div style={{ position: "relative", borderRadius: 14, overflow: "hidden", background: "#DDE2EC" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={blob("1a744caea1f6945847363d25cc996062")} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 35%", display: "block" }} />
        <span style={tag}>Mentor</span>
      </div>
      <div style={{ position: "relative", borderRadius: 14, overflow: "hidden", background: "#E8EEF9" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={blob("84f11553c524c5a9bdacdedc8ad90f7e")}
          alt=""
          loading="lazy"
          style={{ position: "absolute", left: "50%", transform: "translateX(-50%)", top: 6, height: "210%", width: "auto", maxWidth: "none" }}
        />
        <span style={tag}>You</span>
      </div>
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", background: "#FFFFFF", borderRadius: 999, boxShadow: "0 8px 20px rgba(14,27,61,.08)" }}>
      <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#38BDB1" }} />
      <span style={{ font: "600 12px var(--font-body)", color: "#0E1B3D" }}>Live · 1:1 technical session</span>
      <span style={{ marginLeft: "auto", display: "inline-flex", alignItems: "flex-end", gap: 3, height: 16 }}>
        {eq()}
        {eq("-.3s")}
        {eq("-.6s")}
        {eq("-.15s")}
      </span>
    </div>
  </div>
);

const FeedVisual = (
  <div className="hm-ovis">
    <div style={{ position: "absolute", left: 18, right: 18, top: 14, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <span style={{ font: "600 11px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#4A5675" }}>Application feed</span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, font: "600 12px var(--font-body)", color: "#17766E" }}>
        <span className="pulse" style={{ width: 8, height: 8, borderRadius: "50%", background: "#38BDB1" }} />
        Live
      </span>
    </div>
    <div
      style={{
        position: "absolute",
        left: 18,
        right: 18,
        top: 44,
        bottom: 0,
        overflow: "hidden",
        WebkitMaskImage: "linear-gradient(180deg, #000 70%, transparent)",
        maskImage: "linear-gradient(180deg, #000 70%, transparent)",
      }}
    >
      <div className="hm-feed" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {[...feedRows, ...feedRows].map(([role, tone, label], k) => (
          <div
            key={k}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              padding: "10px 12px",
              background: "#FFFFFF",
              borderRadius: 12,
              boxShadow: "0 6px 16px rgba(14,27,61,.06)",
            }}
          >
            <span style={{ font: "600 13px var(--font-body)", color: "#0E1B3D" }}>{role}</span>
            <Badge tone={tone}>{label}</Badge>
          </div>
        ))}
      </div>
    </div>
  </div>
);

/** Pagination for the phone carousel. Hidden on desktop by CSS. */
function OfferDots() {
  const [active, setActive] = useState(0);
  const [count, setCount] = useState(0);
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(".hm-offgrid");
    if (!el) return;
    const cards = () => [...el.querySelectorAll<HTMLElement>(".hm-ocard")];
    const sync = () => {
      const kids = cards();
      setCount(kids.length);
      const x = el.scrollLeft;
      let best = 0;
      let dist = Infinity;
      kids.forEach((k, i) => {
        const d = Math.abs(k.offsetLeft - x);
        if (d < dist) {
          dist = d;
          best = i;
        }
      });
      setActive(best);
    };
    sync();
    el.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      el.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);
  if (count < 2) return null;
  return (
    <div className="hm-odots">
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          type="button"
          aria-label={`Show offering ${i + 1} of ${count}`}
          aria-current={i === active ? "true" : undefined}
          onClick={() => {
            const el = document.querySelector<HTMLElement>(".hm-offgrid");
            const card = el?.querySelectorAll<HTMLElement>(".hm-ocard")[i];
            if (!el || !card) return;
            const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            el.scrollTo({ left: card.offsetLeft, behavior: reduced ? "auto" : "smooth" });
          }}
        />
      ))}
    </div>
  );
}

/** Our Offerings: three cards with a 3D tilt on hover and Read more. On phones they become a swipe row. */
export function Offerings({ focus }: { focus: number }) {
  return (
    <section id="offerings" className="rv hm-sec hm-off">
      <div className="wrap hm-offin">
        <div className="hm-shead">
          <p className="hm-eyb">Our Offerings</p>
          <h2 className="hm-h2">Career Coaching Services That Drive Offers</h2>
          <p className="hm-lead">From resume review to placement guidance, every service is built to improve your results.</p>
        </div>
        <div className="hm-offgrid hm-snap">
          <Card
            i={0}
            focus={focus === 0}
            visual={ResumeVisual}
            icon={mIcon(
              "#EEF3FC",
              "#2857C4",
              <>
                <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                <path d="M14 3v5h5M9 13h6M9 17h6" />
              </>,
            )}
            title="Resume Creation"
            body="We specialize in crafting personalized resumes and building professional profiles that highlight your skills, experience, and unique strengths."
            more="Our expert team works with you to create a standout resume that aligns with your career goals and stands out to employers, ensuring you make a lasting impression in today's competitive job market."
          />
          <Card
            i={1}
            focus={focus === 1}
            visual={MentorVisual}
            icon={mIcon(
              "#E6F6F4",
              "#17766E",
              <>
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
              </>,
            )}
            title="1:1 Technical Mentorship"
            body="Our 1:1 technical mentorship program connects you with experienced industry professionals who provide personalized guidance and insights to help you master key technical skills."
            more="Whether you're preparing for a new role, tackling challenging projects, our mentors are dedicated to supporting your growth with advice, real-time feedback, and practical solutions."
          />
          <Card
            i={2}
            focus={focus === 2}
            visual={FeedVisual}
            icon={mIcon(
              "#EEF3FC",
              "#2857C4",
              <>
                <rect x="3" y="7" width="18" height="13" rx="2" />
                <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </>,
            )}
            title="Job Application Support"
            body="We provide personalized, step-by-step assistance throughout your job application process."
            more="Crafting compelling resumes and preparing for interviews, our dedicated team works with you to maximize your chances of success. We guide you in identifying the right opportunities, optimizing your applications, and ensuring that your profile stands out to recruiters."
          />
        </div>
        <OfferDots />
      </div>
    </section>
  );
}

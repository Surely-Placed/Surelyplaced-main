"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { scrollToId } from "@/components/site/hooks";
import { routes } from "@/lib/site";
import { Checker, useChecker } from "./Checker";
import { atsFaq, atsSources } from "./data";
import { AtsFaqList } from "./Faq";
import "@/app/styles/resume-ats.css";

const Arrow = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

const Shield = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#17766E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
    <path d="M9 12l2 2 4-4" />
  </svg>
);

const Check = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6L9 17l-5-5" />
  </svg>
);

/** 24px stroke icon wrapper used across the page. */
function Ico({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

const icons = {
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  list: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
  bolt: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.3-4.3" />
    </>
  ),
  chart: (
    <>
      <path d="M3 3v18h18" />
      <path d="M7 15l4-4 3 3 5-6" />
    </>
  ),
  phone: (
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
  ),
  doc: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M9 13h6M9 17h4" />
    </>
  ),
};

const heroPoints: { icon: ReactNode; strong: string; rest: string }[] = [
  { icon: icons.target, strong: "Scored against your target job, not a generic template.", rest: "Every company and role screens for different words." },
  {
    icon: icons.list,
    strong: "Six weighted checks.",
    rest: "Keyword match, sections, impact, contact parsability, action language and length, rolled into one score out of 100.",
  },
  { icon: icons.bolt, strong: "Free and instant.", rest: "No sign-up to see your score. Know where you stand before your next application." },
];

const checks: { icon: ReactNode; title: string; body: string }[] = [
  { icon: icons.search, title: "Keyword match", body: "How well your resume reflects the skills and terms in the job description (or recognized skills in general mode)." },
  { icon: icons.list, title: "Standard sections", body: "Whether Experience, Education and Skills use headings applicant tracking systems recognize." },
  { icon: icons.chart, title: "Measurable impact", body: "How many bullets include numbers, scale or results recruiters can skim in seconds." },
  { icon: icons.phone, title: "Contact & parsability", body: "Whether email, phone and links are readable, not trapped in headers, images or columns." },
  { icon: icons.bolt, title: "Action language", body: "Strong opening verbs versus passive phrasing that reads like a task list." },
  { icon: icons.doc, title: "Length & readability", body: "Word count and parse quality so key details stay visible on a one- to two-page skim." },
];

const stats = [
  { v: "97.4%", t: "of Fortune 500 companies run a detectable applicant tracking system." },
  { v: "99.7%", t: "of recruiters surveyed use keyword filters inside their ATS to find and sort candidates." },
  { v: "88%", t: "of employers agree qualified high-skill candidates get vetted out for not matching the exact job criteria." },
  { v: "7.4s", t: "average time a recruiter spends on a resume’s first screen once it reaches a human." },
];

const myths = [
  { tag: "MYTH · AUTO-DELETES 75%", h: "It ranks and filters. It rarely deletes.", p: "Most ATS platforms parse your resume into fields and store it. Recruiters then search and filter." },
  { tag: "MYTH · ONE GREAT RESUME WORKS EVERYWHERE", h: "Every job post is its own keyword list.", p: "Matching the job description is what moves you up the ranking." },
  { tag: "MYTH · FANCY TEMPLATES STAND OUT", h: "Simple layouts parse; clever ones break.", p: "A clean, single-column file with standard headings keeps every keyword readable." },
];

const jobs = [
  { co: "Enterprise bank", role: "Data Engineer", score: 82, color: "#38BDB1", off: "46.9", tags: ["SQL", "Python", "Airflow", "Data governance", "ETL"] },
  { co: "Series B startup", role: "Data Engineer", score: 61, color: "#2857C4", off: "101.7", tags: ["Python", "dbt", "Snowflake", "SQL", "Terraform"] },
  { co: "Big Tech", role: "Data Engineer II", score: 47, color: "#E0A33B", off: "138.2", tags: ["Spark", "Scala", "SQL", "Distributed systems", "Kafka"] },
];

const rebuildList = ["ATS-safe, single-column structure", "Keywords mapped to your target roles", "Bullets rewritten around measurable impact", "Positioned clearly for your visa status"];

const headWrap = { display: "flex", flexDirection: "column", gap: 16 } as const;
const softCard = { padding: 28, borderRadius: 26, background: "#F6F8FB", display: "flex", flexDirection: "column", gap: 12 } as const;
const tile = {
  width: 48,
  height: 48,
  borderRadius: 14,
  background: "#FFFFFF",
  color: "#2857C4",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
} as const;

function CheckBar() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = document.getElementById("check");
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([entry]) => setOn(!entry.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <button type="button" className={`ats-bar${on ? " on" : ""}`} onClick={() => scrollToId("check")}>
      Check my resume — free
    </button>
  );
}

export function ResumeAtsPage() {
  const c = useChecker();
  const [srcOpen, setSrcOpen] = useState(false);
  const toMatch = () => {
    c.toMatch();
    scrollToId("check");
  };

  return (
    <div className="ats-page">
      {/* ============ SUB-NAV ============ */}
      <nav className="ats-subnav" aria-label="On this page" style={{ position: "sticky", top: 72, zIndex: 40, background: "rgba(255,255,255,.92)", borderBottom: "1px solid #DDE2EC" }}>
        <div className="wrap" style={{ display: "flex", gap: 26, alignItems: "center", overflowX: "auto", minHeight: 52, fontSize: 15 }}>
          <a className="navl" href="#why">
            Why ATS matters
          </a>
          <a className="navl" href="#revamp">
            Resume revamp
          </a>
          <a className="navl" href="#faq">
            FAQ
          </a>
          <a className="tlink" href="#check" style={{ marginLeft: "auto", whiteSpace: "nowrap" }}>
            Check my resume <Arrow />
          </a>
        </div>
      </nav>

      {/* ============ HERO + CHECKER ============ */}
      <section style={{ position: "relative", overflow: "hidden", padding: "clamp(48px, 6vw, 88px) 0" }}>
        <div
          aria-hidden="true"
          className="glow"
          style={{
            position: "absolute",
            width: 760,
            height: 760,
            right: -260,
            top: -300,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(56,189,177,.18), rgba(56,189,177,0) 70%)",
          }}
        />
        <div className="wrap ats-grid" style={{ position: "relative" }}>
          <div className="ats-copy">
            <p className="eyb">FREE ATS RESUME CHECKER</p>
            <h1 className="h1">See what the bot sees before a recruiter does.</h1>
            <p className="lead">
              Most rejections happen before a human opens your resume. Upload it, add the job you want, and get an instant ATS score weighted the way recruiter keyword search works.
            </p>
            <div className="ats-points" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 14 }}>
              {heroPoints.map((p) => (
                <li key={p.strong} style={{ display: "flex", gap: 14 }}>
                  <span
                    style={{
                      flex: "none",
                      width: 32,
                      height: 32,
                      borderRadius: 10,
                      background: "#EEF3FC",
                      color: "#2857C4",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ico size={18}>{p.icon}</Ico>
                  </span>
                  <span style={{ fontSize: 17, lineHeight: 1.55 }}>
                    <strong>{p.strong}</strong> <span style={{ color: "#4A5675" }}>{p.rest}</span>
                  </span>
                </li>
              ))}
            </ul>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {["No sign-up to see your score", "PDF, DOCX or TXT", "Scored on our server · not stored"].map((t) => (
                <span key={t} className="chip" style={{ fontSize: 14 }}>
                  <Shield />
                  {t}
                </span>
              ))}
            </div>
            </div>
          </div>
          <div className="ats-checker">
            <Checker c={c} />
          </div>
        </div>
      </section>

      {/* ============ SIX CHECKS ============ */}
      <section className="sec rv" style={{ background: "#FFFFFF" }}>
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 44 }}>
          <div style={{ ...headWrap, maxWidth: 760 }}>
            <p className="eyb">WHAT YOUR SCORE REFLECTS</p>
            <h2 className="h2">Six checks recruiters’ software runs on you.</h2>
            <p className="lead">
              Your ATS score combines these signals: the same categories applicant tracking systems and recruiters lean on when they parse and search your resume.
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", gap: 16 }}>
            {checks.map((k) => (
              <article key={k.title} className="lift" style={softCard}>
                <span style={tile}>
                  <Ico size={22}>{k.icon}</Ico>
                </span>
                <h3 className="h3" style={{ fontSize: 20 }}>
                  {k.title}
                </h3>
                <p className="p" style={{ fontSize: 16 }}>
                  {k.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ============ WHY APPLICATIONS GO QUIET ============ */}
      <section id="why" className="sec rv" style={{ scrollMarginTop: 140 }}>
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 44 }}>
          <div style={{ ...headWrap, maxWidth: 780 }}>
            <p className="eyb">WHY YOUR APPLICATIONS GO QUIET</p>
            <h2 className="h2">Qualified isn’t the same as findable.</h2>
            <p className="lead">
              An applicant tracking system rarely “rejects” you outright. It stores and ranks your resume, and recruiters search it by keyword. If the words they type aren’t on your page,
              you never come up.
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: 16 }}>
            {stats.map((s) => (
              <div key={s.v} className="card" style={{ padding: 28, display: "flex", flexDirection: "column", gap: 10 }}>
                <span style={{ font: "600 clamp(40px, 4vw, 56px)/1 var(--font-display)", color: "#2857C4" }}>{s.v}</span>
                <span style={{ fontSize: 16, lineHeight: 1.55, color: "#4A5675" }}>{s.t}</span>
              </div>
            ))}
          </div>
          <div
            className="card"
            style={{
              padding: "clamp(28px, 4vw, 56px)",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 380px), 1fr))",
              gap: 40,
              alignItems: "center",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <p className="eyb">THE MATH OF ONE JOB POST</p>
              <h2 className="h2" style={{ fontSize: "clamp(28px, 2.8vw, 40px)" }}>
                250 applicants. About 5 interviews. Be one of the five.
              </h2>
              <p className="p">A typical corporate opening draws around 250 resumes. Four to six people get interviewed, and one gets the offer.</p>
              <button
                type="button"
                className="tlink"
                onClick={() => setSrcOpen((o) => !o)}
                aria-expanded={srcOpen}
                style={{ border: 0, background: "none", padding: 0, cursor: "pointer", alignSelf: "flex-start", fontSize: 16 }}
              >
                Sources for these numbers <Arrow />
              </button>
              {srcOpen && (
                <ol className="vin" style={{ margin: 0, padding: "14px 16px 14px 34px", borderRadius: 14, background: "#FFFFFF", color: "#0E1B3D", fontSize: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                  {atsSources.map((s) => (
                    <li key={s.what} style={{ lineHeight: 1.5 }}>
                      <span style={{ display: "block" }}>{s.what}</span>
                      {s.href ? (
                        <a href={s.href} target="_blank" rel="noopener noreferrer">
                          {s.label}
                        </a>
                      ) : (
                        <strong>{s.label}</strong>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </div>
            <div aria-hidden="true" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <span style={{ flex: 1, height: 54, borderRadius: 14, background: "linear-gradient(90deg, #DDE2EC, #C9D1E0)" }} />
                <span style={{ width: 160, fontSize: 15 }}>
                  <strong style={{ font: "600 22px var(--font-display)" }}>250</strong> resumes submitted
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <span style={{ flex: 1, display: "flex", justifyContent: "center" }}>
                  <span style={{ width: "24%", height: 54, borderRadius: 14, background: "#2857C4" }} />
                </span>
                <span style={{ width: 160, fontSize: 15 }}>
                  <strong style={{ font: "600 22px var(--font-display)" }}>4–6</strong> interviewed
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <span style={{ flex: 1, display: "flex", justifyContent: "center" }}>
                  <span style={{ width: "8%", height: 54, borderRadius: 14, background: "#38BDB1" }} />
                </span>
                <span style={{ width: 160, fontSize: 15 }}>
                  <strong style={{ font: "600 22px var(--font-display)" }}>1</strong> offer
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ MYTHS ============ */}
      <section className="sec rv" style={{ paddingTop: 0 }}>
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 40 }}>
          <div style={{ ...headWrap, maxWidth: 760 }}>
            <p className="eyb">ATS, EXPLAINED STRAIGHT</p>
            <h2 className="h2">Three things most resume advice gets wrong.</h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", gap: 16 }}>
            {myths.map((m) => (
              <article key={m.tag} className="card lift" style={{ padding: 30, display: "flex", flexDirection: "column", gap: 14 }}>
                <span
                  style={{
                    alignSelf: "flex-start",
                    padding: "6px 12px",
                    borderRadius: 999,
                    background: "#FDECEA",
                    color: "#A33A2C",
                    font: "600 12px var(--font-body)",
                    letterSpacing: ".04em",
                    textDecoration: "line-through",
                  }}
                >
                  {m.tag}
                </span>
                <h3 className="h3">{m.h}</h3>
                <p className="p" style={{ fontSize: 16 }}>
                  {m.p}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ============ THREE JOBS ============ */}
      <section className="sec rv" style={{ background: "#FFFFFF" }}>
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 40 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 24, justifyContent: "space-between", alignItems: "flex-end" }}>
            <div style={{ ...headWrap, maxWidth: 720 }}>
              <p className="eyb">WHY WE ASK FOR THE COMPANY AND JD</p>
              <h2 className="h2">Same resume. Three jobs. Three different scores.</h2>
              <p className="lead">Recruiters build their searches from the job description, and each company writes theirs differently.</p>
            </div>
            <button type="button" className="btn btn-p btn-md" onClick={toMatch}>
              Match my resume to a job
            </button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", gap: 16 }}>
            {jobs.map((j) => (
              <article key={j.co} className="lift" style={{ ...softCard, gap: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ font: "600 13px var(--font-body)", letterSpacing: ".06em", textTransform: "uppercase", color: "#4A5675" }}>{j.co}</span>
                    <span style={{ font: "600 20px var(--font-display)" }}>{j.role}</span>
                  </div>
                  <div style={{ position: "relative", width: 92, height: 92 }}>
                    <svg width="92" height="92" viewBox="0 0 92 92" aria-hidden="true" style={{ transform: "rotate(-90deg)" }}>
                      <circle cx="46.0" cy="46.0" r="41.5" fill="none" stroke="#E7ECF5" strokeWidth="9" />
                      <circle
                        cx="46.0"
                        cy="46.0"
                        r="41.5"
                        fill="none"
                        stroke={j.color}
                        strokeWidth="9"
                        strokeLinecap="round"
                        strokeDasharray="260.8"
                        strokeDashoffset={j.off}
                      />
                    </svg>
                    <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", font: "600 26px var(--font-display)" }}>
                      {j.score}
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {j.tags.map((t) => (
                    <span key={t} style={{ padding: "6px 12px", borderRadius: 999, background: "#F6F8FB", fontSize: 14 }}>
                      {t}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
          <p style={{ margin: 0, fontSize: 14, color: "#4A5675" }}>Illustrative example. Scores depend on the full resume and JD.</p>
        </div>
      </section>

      {/* ============ BLACK HOLE ============ */}
      <section className="sec rv">
        <div
          className="wrap"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))",
            gap: "clamp(28px, 4vw, 64px)",
            alignItems: "center",
          }}
        >
          <div style={headWrap}>
            <p className="eyb">WHAT A REBUILD CHANGES</p>
            <h2 className="h2">Stop applying into a black hole.</h2>
            <p className="lead">We rebuild your resume around the roles you’re actually targeting.</p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div className="card" style={{ padding: 28, display: "flex", flexDirection: "column", gap: 10 }}>
              <span style={{ font: "600 56px/1 var(--font-display)", color: "#2857C4" }}>60%</span>
              <span style={{ fontSize: 16, lineHeight: 1.55, color: "#4A5675" }}>higher resume acceptance rate for candidates on a Surely Placed–rebuilt resume.</span>
            </div>
            <div className="card" style={{ padding: 28, display: "flex", flexDirection: "column", gap: 10 }}>
              <span style={{ font: "600 56px/1 var(--font-display)", color: "#17766E" }}>56%</span>
              <span style={{ fontSize: 16, lineHeight: 1.55, color: "#4A5675" }}>of our enrollments come through a referral from someone we’ve already worked with.</span>
            </div>
          </div>
        </div>
      </section>

      {/* ============ REVAMP ============ */}
      <section id="revamp" className="sec rv" style={{ scrollMarginTop: 140, background: "#FFFFFF" }}>
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 44 }}>
          <div style={{ ...headWrap, maxWidth: 800 }}>
            <p className="eyb">EXPERT REVIEW &amp; FULL REVAMP</p>
            <h2 className="h2">Your score is the diagnosis. The revamp is the fix.</h2>
            <p className="lead">
              When you want a person on it, a Surely Placed resume expert reviews your resume line by line, or rebuilds it with you until it’s ATS-ready for the roles you want.
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", gap: 16 }}>
            <article style={{ ...softCard, padding: 30 }}>
              <span style={{ font: "600 13px var(--font-body)", letterSpacing: ".08em", color: "#17766E" }}>STEP 1 · REVIEW</span>
              <h3 className="h3">We read it like a recruiter and a parser</h3>
              <p className="p" style={{ fontSize: 16 }}>
                Your expert checks parsing, keyword gaps against your target JDs, and how your story reads in the first few seconds.
              </p>
            </article>
            <article style={{ ...softCard, padding: 30, background: "#0E1B3D", color: "#FFFFFF" }}>
              <span style={{ font: "600 13px var(--font-body)", letterSpacing: ".08em", color: "#9FE3DC" }}>STEP 2 · REBUILD</span>
              <h3 className="h3" style={{ color: "#FFFFFF" }}>
                Rewritten for your stack and role
              </h3>
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 10, color: "#D6DDEB", fontSize: 16 }}>
                {rebuildList.map((t) => (
                  <li key={t} style={{ display: "flex", gap: 10 }}>
                    <span style={{ color: "#9FE3DC", flex: "none" }}>
                      <Check />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </article>
            <article style={{ ...softCard, padding: 30 }}>
              <span style={{ font: "600 13px var(--font-body)", letterSpacing: ".08em", color: "#17766E" }}>STEP 3 · READY</span>
              <h3 className="h3">Back-and-forth until it’s right</h3>
              <p className="p" style={{ fontSize: 16 }}>
                Revisions with your expert until it’s ready to send, plus versions tuned for the role families you apply to most.
              </p>
            </article>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "16px 24px", alignItems: "center" }}>
            <p className="p" style={{ flex: "1 1 360px" }}>
              Want us to run the applications too? The revamp is step one of every Surely Placed plan.
            </p>
            <Link className="btn btn-p btn-lg" href={routes.bookACall}>
              Book my resume revamp
            </Link>
          </div>
        </div>
      </section>

      {/* ============ FAQ ============ */}
      <section id="faq" className="sec rv" style={{ scrollMarginTop: 88 }}>
        <div className="wrap" style={{ display: "flex", flexWrap: "wrap", gap: 56 }}>
          <div className="sp-stickytitle" style={{ flex: "1 1 320px", maxWidth: 420, display: "flex", flexDirection: "column", gap: 16, alignSelf: "flex-start" }}>
            <p className="eyb">QUESTIONS</p>
            <h2 className="h2">ATS resume checker FAQ</h2>
          </div>
          <AtsFaqList items={atsFaq} />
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
              Your next application <span style={{ color: "#2857C4" }}>deserves to be seen.</span>
            </h2>
            <p className="lead" style={{ position: "relative", maxWidth: 640 }}>
              Sixty seconds to find out what the bot sees. Free, no sign-up.
            </p>
            <div style={{ position: "relative", display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
              <a className="btn btn-p btn-lg" href="#check">
                Check my ATS score
              </a>
            </div>
          </div>
        </div>
      </section>
      <CheckBar />
    </div>
  );
}

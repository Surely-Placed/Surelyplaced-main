"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { routes } from "@/lib/site";
import { isReduced } from "./hooks";

/** Stats band. The final numbers are in the HTML; with motion allowed they tick up when the band comes into view. */
export function Stats() {
  const sec = useRef<HTMLElement>(null);
  const cA = useRef<HTMLSpanElement>(null);
  const cB = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (isReduced()) return;
    let raf = 0;
    const paint = (e: number) => {
      if (cA.current) cA.current.textContent = "$" + Math.round(157 * e);
      if (cB.current) cB.current.textContent = String(Math.round(25 * e));
    };
    const run = () => {
      cancelAnimationFrame(raf);
      const t0 = performance.now();
      const dur = 1600;
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / dur);
        paint(1 - Math.pow(1 - k, 3));
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const el = sec.current;
    const se = document.scrollingElement || document.documentElement;
    const later = el && "IntersectionObserver" in window && se.scrollHeight > window.innerHeight + 240 && el.getBoundingClientRect().top > window.innerHeight * 0.92;
    let io: IntersectionObserver | null = null;
    if (later && el) {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((x) => x.isIntersecting)) {
            io?.disconnect();
            run();
          }
        },
        { threshold: 0.12 },
      );
      io.observe(el);
    } else run();
    return () => {
      io?.disconnect();
      cancelAnimationFrame(raf);
      paint(1);
    };
  }, []);

  return (
    <section id="stats" ref={sec} className="rv hm-stats">
      <div className="wrap">
        <div className="hm-statcard">
          <div className="hm-stat">
            <span className="hm-statn">
              <span ref={cA}>$157</span>
              <span style={{ color: "#2857C4" }}>M+</span>
              <sup>1</sup>
            </span>
            <span className="hm-statl">Offers Secured</span>
          </div>
          <div className="hm-mb" aria-hidden="true" style={{ height: 1, background: "#E7ECF5" }} />
          <div className="hm-stat">
            <span className="hm-statn">
              <span ref={cB}>25</span>
              <span style={{ color: "#2857C4" }}>K+</span>
              <sup>1</sup>
            </span>
            <span className="hm-statl">FAANG Interviews</span>
          </div>
          <div className="hm-statfoot">
            <p>1. As of November 2026. Source: Surely Placed internal records.</p>
            <a className="tlink hm-dk" href="#stories">
              See transformation stories{" "}
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

const icon = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "#2857C4", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

/** "What do you need help with?" chips: each scrolls to and highlights the matching card or step. */
export function Help({ onResume, onInterviews, onPrepare }: { onResume: () => void; onInterviews: () => void; onPrepare: () => void }) {
  return (
    <section id="help" className="rv hm-help-sec">
      <div className="wrap hm-help">
        <h2 className="hm-helph">What do you need help with?</h2>
        <div className="hm-chips">
          <button type="button" className="chip hm-tchip" onClick={onResume}>
            <svg {...icon} className="hm-dk">
              <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
              <path d="M14 3v5h5M9 13h6M9 17h6" />
            </svg>
            Fix my resume
          </button>
          <button type="button" className="chip hm-tchip" onClick={onInterviews}>
            <svg {...icon} className="hm-dk">
              <rect x="3" y="7" width="18" height="13" rx="2" />
              <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
            Get more interviews
          </button>
          <button type="button" className="chip hm-tchip" onClick={onPrepare}>
            <svg {...icon} className="hm-dk">
              <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z" />
              <path d="M19 11a7 7 0 0 1-14 0M12 18v3" />
            </svg>
            Prepare for interviews
          </button>
          <Link className="chip hm-tchip hm-abroad" href={routes.dubai}>
            <svg {...icon} className="hm-dk">
              <circle cx="12" cy="12" r="9" />
              <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
            </svg>
            Work abroad
          </Link>
        </div>
      </div>
    </section>
  );
}

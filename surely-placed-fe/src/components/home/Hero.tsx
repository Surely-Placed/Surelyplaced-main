"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ds";
import { media } from "@/lib/site";
import { chapterAt, films, phrases, rail, type Chapter } from "./data";
import { isReduced } from "./hooks";

const PauseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
    <path d="M8 5v14M16 5v14" />
  </svg>
);
const PlayIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7 4.5l13 7.5-13 7.5z" />
  </svg>
);

/**
 * Full-width looping map film with fog. The headline phrase and the market chips follow the film's
 * chapters; a chip seeks the film to that market. The film loads after the page has loaded and never
 * autoplays under reduced motion (it can still be started with the play button).
 */
export function Hero({ onBook, mobile }: { onBook: () => void; mobile: boolean }) {
  const vid = useRef<HTMLVideoElement | null>(null);
  const bar = useRef<HTMLElement>(null);
  const [chap, setChap] = useState<Chapter>("all");
  const chapRef = useRef<Chapter>("all");
  // null until we know the visitor's motion preference; true = paused.
  const [paused, setPaused] = useState<boolean | null>(null);

  useEffect(() => setPaused(isReduced()), []);

  // Play once the page has loaded (and again after the source swaps between desktop/mobile films).
  useEffect(() => {
    const v = vid.current;
    if (!v || paused === null) return;
    if (paused) {
      v.pause();
      return;
    }
    const go = () => {
      v.play().catch(() => {});
    };
    if (document.readyState === "complete") go();
    else {
      window.addEventListener("load", go, { once: true });
      return () => window.removeEventListener("load", go);
    }
  }, [paused, mobile]);

  // Progress line + chapter follow the film.
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const v = vid.current;
      if (v) {
        const d = v.duration || 20;
        const t = v.currentTime || 0;
        if (bar.current) bar.current.style.transform = "scaleX(" + Math.min(1, t / d).toFixed(4) + ")";
        const ch = chapterAt(t);
        if (ch !== chapRef.current) {
          chapRef.current = ch;
          setChap(ch);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const setVid = (el: HTMLVideoElement | null) => {
    vid.current = el;
    if (el) {
      el.muted = true;
      el.loop = true;
      el.playsInline = true;
      el.setAttribute("muted", "");
      el.setAttribute("playsinline", "");
    }
  };

  const seek = (ch: Chapter, t: number) => {
    const v = vid.current;
    if (!v) return;
    try {
      v.currentTime = t;
    } catch {}
    chapRef.current = ch;
    setChap(ch);
    if (paused === false) v.play().catch(() => {});
  };

  const isPaused = paused === true;
  const pauseLabel = isPaused ? "Play the map film" : "Pause the map film";
  const toggle = () => setPaused(!isPaused);
  const film = mobile ? films.hero.mobile : films.hero.desktop;

  const pauseBtn = (cls: string) => (
    <button type="button" className={`hm-pausebtn ${cls}`} aria-label={pauseLabel} aria-pressed={isPaused} onClick={toggle}>
      {isPaused ? <PlayIcon /> : <PauseIcon />}
    </button>
  );

  return (
    <section id="hero" aria-label="Surely Placed is now global" className="hm-hero">
      <div
        aria-hidden="true"
        className="hm-dk"
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 0,
          pointerEvents: "none",
          backgroundImage:
            "radial-gradient(circle, rgba(14,27,61,.10) 1px, transparent 1.4px), linear-gradient(rgba(14,27,61,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(14,27,61,.04) 1px, transparent 1px)",
          backgroundSize: "24px 24px, 120px 120px, 120px 120px",
          WebkitMaskImage: "radial-gradient(ellipse 55% 75% at 80% 45%, #000 0%, rgba(0,0,0,.35) 55%, transparent 88%)",
          maskImage: "radial-gradient(ellipse 55% 75% at 80% 45%, #000 0%, rgba(0,0,0,.35) 55%, transparent 88%)",
        }}
      />
      <div
        aria-hidden="true"
        className="glow hm-dk"
        style={{
          position: "absolute",
          width: 620,
          height: 620,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(56,189,177,.30), rgba(56,189,177,0) 65%)",
          top: -220,
          right: -120,
          pointerEvents: "none",
          zIndex: 0,
        }}
      />
      <div
        aria-hidden="true"
        className="glow hm-dk"
        style={{
          position: "absolute",
          width: 700,
          height: 700,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(40,87,196,.20), rgba(40,87,196,0) 65%)",
          bottom: -360,
          left: -200,
          animationDelay: "-9s",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />

      <div className="hm-hero-wrap">
        <article className="hm-hcard">
          <div className="hm-htext-grid">
            {/* Now global banner (20 s film on loop; the headline follows the film) */}
            <div className="hm-htext-cell">
              <div className="hm-htext">
                <p className="hm-heyb">
                  <span aria-hidden="true" />
                  Surely Placed is now global
                </p>
                <h1 className="hm-h1">
                  Now coaching tech talent{" "}
                  <span style={{ display: "inline-grid", verticalAlign: "top" }}>
                    {phrases.map(([id, text], i) => (
                      <span
                        key={id}
                        className={`hm-ph ${id === chap ? "" : "off"}`}
                        data-text={i === 0 ? "" : text}
                        aria-hidden={i === 0 ? "false" : "true"}
                        style={{ gridArea: "1 / 1", color: "#2857C4" }}
                      >
                        {i === 0 ? text : ""}
                      </span>
                    ))}
                  </span>
                </h1>
                <p className="hm-hlead">
                  Resume optimization, high-volume applications and expert interview prep for candidates in the US, UK, Canada, Australia and the UAE.
                </p>
                <div className="hm-hero-chips" role="group" aria-label="Jump to a market in the film" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {rail.map(([id, short, name, t]) => {
                    const sel = chap === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={sel}
                        aria-label={`${short} – show ${name}`}
                        onClick={() => seek(id, t)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 8,
                          height: 44,
                          padding: "0 16px 0 12px",
                          borderRadius: 999,
                          border: `1px solid ${sel ? "#2857C4" : "#DDE2EC"}`,
                          background: sel ? "#EEF3FC" : "#FFFFFF",
                          font: "600 14px var(--font-body)",
                          color: "#0E1B3D",
                          cursor: "pointer",
                          transition: "background .3s, border-color .3s, box-shadow .3s",
                          boxShadow: sel ? "0 8px 20px rgba(40,87,196,.14)" : "none",
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={media.flags[id]} alt="" style={{ width: 22, height: 15, borderRadius: 3, objectFit: "cover", boxShadow: "0 0 0 1px rgba(14,27,61,.12)" }} />
                        {short}
                      </button>
                    );
                  })}
                </div>
                <div className="hm-hcta">
                  <Button variant="primary" size="lg" onClick={onBook} style={{ justifyContent: "center" }}>
                    Book A Call
                  </Button>
                  <a className="tlink hm-dk" href="#global">
                    See where we work{" "}
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 5v14M6 13l6 6 6-6" />
                    </svg>
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="hm-hbg">
            <video
              key={mobile ? "m" : "d"}
              ref={setVid}
              poster={film.poster}
              muted
              loop
              playsInline
              preload="none"
              aria-hidden={mobile ? undefined : true}
              aria-label={mobile ? "Animated map of Surely Placed's coaching markets: the UAE, UK, US, Canada and Australia" : undefined}
            >
              <source src={film.webm} type="video/webm" />
              <source src={film.mp4} type="video/mp4" />
            </video>
            <div className="hm-hcloud" aria-hidden="true" />
            {pauseBtn("hm-mb")}
          </div>

          {/* Film progress + pause (moving content must be pausable) */}
          <div className="hm-hctl hm-dk">
            <span aria-hidden="true" style={{ position: "relative", display: "block", width: 160, height: 3, borderRadius: 3, background: "rgba(14,27,61,.12)", overflow: "hidden" }}>
              <i ref={bar} style={{ position: "absolute", inset: 0, background: "#2857C4", transformOrigin: "left center", transform: "scaleX(0)" }} />
            </span>
            {pauseBtn("")}
          </div>
        </article>
      </div>
    </section>
  );
}

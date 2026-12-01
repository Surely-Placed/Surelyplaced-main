"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ds";
import { useScrollFrame } from "@/components/site/hooks";
import { films, storyChapters } from "./data";

/** Transformation story: click-to-play video (sound, captions burned in) with chapter jumps. */
export function Stories({ onBook, mobile }: { onBook: () => void; mobile: boolean }) {
  const tv = useRef<HTMLVideoElement>(null);
  const [tvOn, setTvOn] = useState(false);
  const [tvAt, setTvAt] = useState(-1);
  const film = mobile ? films.story.mobile : films.story.desktop;

  // Poster loads only when the video is near the viewport.
  useEffect(() => {
    const el = tv.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      el.poster = film.poster;
      return;
    }
    const io = new IntersectionObserver(
      (en) => {
        if (en.some((x) => x.isIntersecting)) {
          el.poster = film.poster;
          io.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [film.poster]);

  // Pause when scrolled out of view.
  useScrollFrame((_y, vh) => {
    const v = tv.current;
    if (v && !v.paused) {
      const r = v.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) v.pause();
    }
  });

  const play = (t?: number) => {
    const v = tv.current;
    if (!v) return;
    v.controls = true;
    v.muted = false;
    if (typeof t === "number") {
      try {
        v.currentTime = t;
      } catch {}
    }
    v.play()?.catch(() => {});
    setTvOn(true);
    if (typeof t === "number") setTvAt(t);
  };

  return (
    <section id="stories" className="rv hm-sec hm-ssec" aria-labelledby="stories-h" style={{ background: "#FFFFFF" }}>
      <div className="wrap hm-stwrap">
        <div className="hm-shead" style={{ maxWidth: 720 }}>
          <p className="hm-eyb">Transformation Stories</p>
          <h2 id="stories-h" className="hm-h2">
            Real Results, Real Impact
          </h2>
          <p className="hm-lead">Discover how structured career coaching turned near-misses into solid offers.</p>
        </div>
        <div className="hm-tvgrid">
          <figure className="hm-tvfigure">
            <div className="hm-tvframe">
              <video
                key={mobile ? "m" : "d"}
                ref={tv}
                data-poster={film.poster}
                preload="none"
                playsInline
                onPlay={() => setTvOn(true)}
                aria-label="Rithvik Rohan, Senior Software Engineer at Walmart Global Tech, on working with Surely Placed. Captions are burned in."
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              >
                <source src={film.mp4} type="video/mp4" />
              </video>
              {!tvOn && (
                <button type="button" className="hm-tvplay" onClick={() => play()} aria-label="Play Rithvik Rohan's story, 1 minute 2 seconds, with sound">
                  <span className="hm-tvcap">
                    <span>Video story · 1:02 · captions on</span>
                    <span>Watch Rithvik’s story</span>
                  </span>
                  <span className="hm-tvbtn" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="#2857C4" aria-hidden="true">
                      <path d="M8 5l12 7-12 7z" />
                    </svg>
                  </span>
                </button>
              )}
            </div>
            <figcaption className="hm-tvfig">Shared with consent. Individual experience; results vary by person, role and market.</figcaption>
          </figure>
          <aside aria-label="About this story" className="hm-aside">
            <div className="hm-ahead">
              <h3>Rithvik Rohan</h3>
              <span className="hm-ameta">Senior Software Engineer · Walmart Global Tech</span>
            </div>
            <blockquote className="hm-aquote">
              Same hard work. <br />
              <span style={{ color: "#2857C4" }}>A different approach.</span>
            </blockquote>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <p className="hm-aeyb">What actually changed</p>
              <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 }}>
                {storyChapters.map(([no, verb, rest, t, ts]) => {
                  const cur = tvAt === t;
                  return (
                    <li key={no}>
                      <button
                        type="button"
                        className={`hm-tvch ${cur ? "cur" : ""}`}
                        onClick={() => play(t)}
                        aria-label={`Jump to ${ts}: ${verb} ${rest}`}
                        style={{ borderColor: cur ? "#2857C4" : "#DDE2EC", background: cur ? "#FFFFFF" : "rgba(255,255,255,.55)" }}
                      >
                        <span>{no}</span>
                        <span style={{ flex: 1 }}>
                          <span style={{ color: "#2857C4", fontWeight: 600 }}>{verb}</span> {rest}
                        </span>
                        <span>{ts}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          </aside>
        </div>
        <div className="hm-dk" style={{ display: "flex", justifyContent: "center" }}>
          <Button variant="primary" size="md" onClick={onBook}>
            Book A Call
          </Button>
        </div>
      </div>
    </section>
  );
}

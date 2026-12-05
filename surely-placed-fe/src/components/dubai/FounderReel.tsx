"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ds";
import { cohortSize, founderVideo } from "./data";
import { CheckIcon } from "./parts";
import { YouTubeReel } from "./YouTubeReel";

/** Starting volume (0-100) once the founder video's sound is on. */
const VOLUME = 50;

const points = ["Why we built Super " + cohortSize, "How the fee, scholarship and refund work", "What your 3 months in Dubai look like"];

/**
 * Founder reel (9:16) with the pitch beside it (desktop) or under it (mobile).
 * With `founderVideo.youtubeId` it embeds that video (see YouTubeReel). Otherwise, with no
 * `founderVideo.src` it renders a placeholder; with one it autoplays at VOLUME while on screen
 * (never under reduced motion), falling back to muted if the browser blocks sound.
 */
export function FounderReel({ compact = false, onApply }: { compact?: boolean; onApply: () => void }) {
  const vid = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const has = !!founderVideo.src;
  const yt = founderVideo.youtubeId;

  useEffect(() => {
    const v = vid.current;
    if (v) v.volume = VOLUME / 100;
    if (!v || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      ([en]) => {
        if (!en.isIntersecting) return v.pause();
        // Try with sound; if the browser blocks it, play muted instead.
        v.play().catch(() => {
          v.muted = true;
          setMuted(true);
          v.play().catch(() => {});
        });
      },
      { threshold: 0.5 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);

  const sound = () => {
    const v = vid.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (v.paused) v.play().catch(() => {});
  };
  const toggle = () => {
    const v = vid.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  return (
    <div className={`db-reel${compact ? " db-reel-c" : ""}`}>
      {compact && <p className="db-reel-eyb">Hear it from our founder</p>}
      <figure className="db-reel-frame">
        {yt ? (
          <YouTubeReel id={yt} title={`A message from ${founderVideo.name}, ${founderVideo.role}`} volume={VOLUME} />
        ) : has ? (
          <>
            <video
              ref={vid}
              src={founderVideo.src}
              poster={founderVideo.poster || undefined}
              loop
              playsInline
              preload="metadata"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onClick={toggle}
              aria-label={`A message from ${founderVideo.name}, ${founderVideo.role}`}
            />
            <button type="button" className="db-reel-sound" onClick={sound} aria-pressed={!muted}>
              {muted ? "Tap for sound" : "Sound on"}
            </button>
            {!playing && (
              <button type="button" className="db-reel-play" onClick={toggle} aria-label="Play the founder video">
                <PlayIcon />
              </button>
            )}
          </>
        ) : (
          <div className="db-reel-ph" role="img" aria-label="Founder video coming soon">
            <span className="db-reel-play db-reel-play-ph" aria-hidden="true">
              <PlayIcon />
            </span>
            <span className="db-reel-ph-tag">Founder video · coming soon</span>
          </div>
        )}
        <figcaption className="db-reel-cap">
          <b>{founderVideo.name}</b>
          <span>{founderVideo.role}</span>
        </figcaption>
      </figure>

      <div className="db-reel-copy">
        {!compact && <p className="db-reel-eyb">Hear it from our founder</p>}
        <h2 className="db-reel-h2">
          Why we built Super {cohortSize}, <span>and why we back it with our own fee.</span>
        </h2>
        <ul>
          {points.map((p) => (
            <li key={p}>
              <span>
                <CheckIcon size={13} stroke="#0E1B3D" width={3.2} />
              </span>
              {p}
            </li>
          ))}
        </ul>
        <div className="db-reel-cta">
          <Button variant="primary" size="lg" onClick={onApply}>
            Check Eligibility Now
          </Button>
          <span>Only {cohortSize} seats in Batch 1.</span>
        </div>
      </div>
    </div>
  );
}

const PlayIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
  </svg>
);

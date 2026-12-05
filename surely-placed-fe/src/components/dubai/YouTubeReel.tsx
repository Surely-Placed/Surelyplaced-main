"use client";

import { useEffect, useRef, useState } from "react";

const ORIGIN = "https://www.youtube.com";

/**
 * A 9:16 YouTube embed with our own controls in place of YouTube's (`controls=0`), so
 * they appear only on hover (or a tap on touch screens) and while paused.
 *
 * Playback: loads and autoplays the first time it scrolls into view, pauses when it leaves
 * the screen and resumes when it comes back (loads without autoplay under reduced motion).
 * Sound: it always tries to start with sound at `volume`. Browsers block that unless the
 * visitor has interacted with the page (or, in Chrome, often uses the site); if the unmuted
 * start is blocked it falls back to playing muted, and the first tap, click or key anywhere
 * turns the sound on. The volume is always set to `volume`, so unmuting never starts at zero.
 */
export function YouTubeReel({ id, title, volume }: { id: string; title: string; volume: number }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const cmdRef = useRef<(func: string, args?: unknown[]) => void>(() => {});
  const unmuteRef = useRef<() => void>(() => {});
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shown, setShown] = useState(false); // controls revealed by a tap (touch screens)
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [canFull, setCanFull] = useState(false);

  useEffect(() => {
    const f = frame.current;
    if (!f) return;
    setCanFull(!!document.fullscreenEnabled);
    const base =
      `${ORIGIN}/embed/${id}?enablejsapi=1&controls=0&disablekb=1&fs=0&iv_load_policy=3` +
      `&playsinline=1&rel=0&modestbranding=1&loop=1&playlist=${id}`;
    const cmd = (func: string, args: unknown[] = []) =>
      f.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), ORIGIN);
    cmdRef.current = cmd;

    let ready = false;
    let wantSound = true;
    let state = -1; // last reported player state (1 = playing, 3 = buffering)
    let autoplay = false;
    let fallback: ReturnType<typeof setTimeout> | undefined;
    const applyAudio = () => {
      if (!ready) return;
      cmd("setVolume", [volume]);
      if (wantSound) cmd("unMute");
    };
    const unmute = () => {
      wantSound = true;
      off();
      applyAudio();
    };
    unmuteRef.current = unmute;

    // Handshake so the player reports its state and accepts commands once it's ready.
    const onLoad = () => f.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), ORIGIN);
    const onMsg = (e: MessageEvent) => {
      if (e.source !== f.contentWindow || typeof e.data !== "string") return;
      let d: { event?: string; info?: Record<string, unknown> };
      try {
        d = JSON.parse(e.data);
      } catch {
        return;
      }
      if (!ready && (d.event === "onReady" || d.event === "initialDelivery")) {
        ready = true;
        applyAudio();
        // If the browser blocked the unmuted autoplay, play muted instead until a gesture.
        if (autoplay)
          fallback = setTimeout(() => {
            if (state === 1 || state === 3) return;
            wantSound = false;
            cmd("mute");
            setMuted(true);
            cmd("playVideo");
          }, 1500);
      }
      const info = d.info;
      if (!info || typeof info !== "object") return;
      if (typeof info.playerState === "number") {
        state = info.playerState;
        setPlaying(state === 1 || state === 3);
      }
      if (typeof info.muted === "boolean") setMuted(info.muted);
      if (typeof info.currentTime === "number") setTime(info.currentTime);
      if (typeof info.duration === "number" && info.duration > 0) setDuration(info.duration);
    };
    // First interaction anywhere else on the page turns sound on (if it had to start muted).
    // Interactions on the video itself are handled by its own controls.
    const onGesture = (e: Event) => {
      if (box.current?.contains(e.target as Node)) return;
      unmute();
    };
    const off = () => ["pointerup", "keydown"].forEach((t) => window.removeEventListener(t, onGesture));
    f.addEventListener("load", onLoad);
    window.addEventListener("message", onMsg);
    ["pointerup", "keydown"].forEach((t) => window.addEventListener(t, onGesture));
    const cleanup = () => {
      f.removeEventListener("load", onLoad);
      window.removeEventListener("message", onMsg);
      off();
      clearTimeout(fallback);
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      f.src = base;
      return cleanup;
    }
    let loaded = false;
    const io = new IntersectionObserver(
      ([en]) => {
        if (en.isIntersecting) {
          if (!loaded) {
            loaded = true;
            autoplay = true;
            f.src = `${base}&autoplay=1&mute=0`;
          } else cmd("playVideo");
        } else if (loaded) cmd("pauseVideo");
      },
      { threshold: 0.5 },
    );
    io.observe(f);
    return () => {
      io.disconnect();
      cleanup();
    };
  }, [id, volume]);

  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const cmd = (func: string, args?: unknown[]) => cmdRef.current(func, args);
  const reveal = () => {
    setShown(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setShown(false), 2500);
  };
  const togglePlay = () => {
    cmd(playing ? "pauseVideo" : "playVideo");
    setPlaying(!playing);
  };
  const toggleSound = () => {
    if (muted) {
      unmuteRef.current();
      setMuted(false);
    } else {
      cmd("mute");
      setMuted(true);
    }
  };
  const seek = (t: number) => {
    const to = Math.max(0, Math.min(duration || t, t));
    cmd("seekTo", [to, true]);
    setTime(to);
  };
  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else box.current?.requestFullscreen().catch(() => {});
  };
  // Tap on the video: while muted, turn sound on; with a mouse, play/pause; on touch,
  // the first tap shows the controls and a tap while they're shown plays/pauses.
  const onSurface = (e: React.PointerEvent) => {
    if (muted) {
      toggleSound();
      if (e.pointerType !== "mouse") reveal();
      return;
    }
    if (e.pointerType === "mouse" || shown) togglePlay();
    if (e.pointerType !== "mouse") reveal();
  };

  return (
    <div ref={box} className="db-reel-yt" data-show={shown || !playing ? "" : undefined} onFocus={reveal}>
      <iframe ref={frame} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" tabIndex={-1} />
      <div className="db-reel-hit" onPointerUp={onSurface} aria-hidden="true" />

      {muted && (
        <button type="button" className="db-reel-sound" onClick={toggleSound}>
          Tap for sound
        </button>
      )}
      {!playing && (
        <button type="button" className="db-reel-play" onClick={togglePlay} aria-label="Play the founder video">
          <Icon d={PLAY} size={28} />
        </button>
      )}

      <div className="db-reel-ctl">
        <input
          type="range"
          className="db-reel-seek"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Math.min(time, duration || 0)}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Seek"
          aria-valuetext={`${fmt(time)} of ${fmt(duration)}`}
          style={{ "--p": `${duration ? (time / duration) * 100 : 0}%` } as React.CSSProperties}
        />
        <div className="db-reel-btns">
          <button type="button" onClick={togglePlay} aria-label={playing ? "Pause" : "Play"}>
            <Icon d={playing ? PAUSE : PLAY} />
          </button>
          <button type="button" onClick={() => seek(time - 10)} aria-label="Back 10 seconds">
            <Icon d={BACK} />
          </button>
          <button type="button" onClick={toggleSound} aria-label={muted ? "Unmute" : "Mute"}>
            <Icon d={muted ? MUTED : SOUND} />
          </button>
          <span className="db-reel-time">
            {fmt(time)} / {fmt(duration)}
          </span>
          {canFull && (
            <button type="button" onClick={fullscreen} aria-label="Full screen">
              <Icon d={FULL} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const fmt = (s: number) => {
  const t = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

const PLAY = "M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z";
const PAUSE = "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z";
const BACK = "M12 5V2L7 6l5 4V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z";
const SOUND = "M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z";
const MUTED = "M4 9v6h4l5 4V5L8 9H4zm12.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z";
const FULL = "M4 4h6v2H6v4H4zm10 0h6v6h-2V6h-4zM4 14h2v4h4v2H4zm14 0h2v6h-6v-2h4z";

const Icon = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d={d} />
  </svg>
);

"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/** True when the visitor asked for reduced motion. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

/**
 * Runs `fn(scrollY, viewportHeight)` once per animation frame while the page
 * scrolls or resizes, and once on mount.
 */
export function useScrollFrame(fn: (y: number, vh: number) => void) {
  const cb = useRef(fn);
  cb.current = fn;
  useEffect(() => {
    let raf = 0;
    const run = () => {
      raf = 0;
      cb.current(window.scrollY || 0, window.innerHeight);
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(run);
    };
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    run();
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      cancelAnimationFrame(raf);
    };
  }, []);
}

/**
 * Scroll-reveal: every `.rv` element inside `root` that starts below the fold
 * gets `.pre` (hidden) and fades in when it enters the viewport. Nothing is
 * hidden without JS or under reduced motion.
 */
export function useReveal(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const se = document.scrollingElement || document.documentElement;
    if (se.scrollHeight <= window.innerHeight + 240) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((x) => {
          if (x.isIntersecting) {
            x.target.classList.remove("pre");
            io.unobserve(x.target);
          }
        });
      },
      { threshold: 0.1 },
    );
    el.querySelectorAll<HTMLElement>(".rv").forEach((n) => {
      if (n.getBoundingClientRect().top > window.innerHeight * 0.92) {
        n.classList.add("pre");
        io.observe(n);
      }
    });
    return () => io.disconnect();
  }, [root]);
}

/** One-open-at-a-time accordion state (FAQ lists). `-1` = all closed. */
export function useAccordion(initial = 0) {
  const [open, setOpen] = useState(initial);
  return {
    open,
    isOpen: (i: number) => open === i,
    toggle: (i: number) => setOpen((cur) => (cur === i ? -1 : i)),
  };
}

/** Smooth-scrolls to an element id (instant under reduced motion). */
export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
}

"use client";

import { useEffect, useState } from "react";

/** Below this width the page follows the mobile artboard (HomeMobile.dc.html). Keep in sync with home.css. */
export const MOBILE_QUERY = "(max-width: 767px)";

/** Live result of a media query; false during SSR and the first client render. */
export function useMedia(query: string): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    setOn(mq.matches);
    const fn = () => setOn(mq.matches);
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, [query]);
  return on;
}

export function isReduced(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Smooth-scrolls an element into view (instant under reduced motion). */
export function scrollToEl(el: Element | null, block: ScrollLogicalPosition = "start") {
  if (!el) return;
  el.scrollIntoView({ behavior: isReduced() ? "auto" : "smooth", block, inline: "center" });
}

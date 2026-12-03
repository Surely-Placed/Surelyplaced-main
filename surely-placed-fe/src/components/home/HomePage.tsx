"use client";

import "@/app/styles/home.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { SiteFooter } from "@/components/site/SiteFooter";
import { useRegion } from "@/components/site/region";
import type { RegionId } from "@/lib/site";
import { BookDialog } from "./BookDialog";
import { Dubai } from "./Dubai";
import { Bookend, Faq, MobileBar } from "./FaqContact";
import { Global } from "./Global";
import { Hero } from "./Hero";
import { HomeHeader } from "./HomeHeader";
import { MOBILE_QUERY, scrollToEl, useMedia } from "./hooks";
import { Journey } from "./Journey";
import { Offerings } from "./Offerings";
import { Help, Stats } from "./StatsHelp";
import { Stories } from "./Stories";

/**
 * Home (Main.dc.html at desktop widths, HomeMobile.dc.html at 767 px and below).
 * Holds the state the sections share: Book A Call dialog, selected market, journey step and the
 * highlighted offer card.
 */
export function HomePage() {
  const root = useRef<HTMLDivElement>(null);
  const mobile = useMedia(MOBILE_QUERY);
  const { setRegion } = useRegion();
  const [book, setBook] = useState(false);
  const [market, setMarket] = useState<RegionId>("ae");
  const [step, setStep] = useState(0);
  const [focusOffer, setFocusOffer] = useState(-1);
  const lock = useRef(0);
  const foTimer = useRef<number | undefined>(undefined);

  const openBook = useCallback(() => setBook(true), []);
  const closeBook = useCallback(() => setBook(false), []);
  const pickRegion = (id: RegionId) => {
    setRegion(id);
    setMarket(id);
  };

  const pickStep = (i: number, scroll: boolean) => {
    lock.current = Date.now() + 1000;
    setStep(i);
    const se = document.scrollingElement || document.documentElement;
    if (scroll && se.scrollHeight > window.innerHeight + 240) scrollToEl(document.getElementById("step-" + i), "center");
  };
  const focusCard = (i: number) => {
    setFocusOffer(i);
    scrollToEl(document.getElementById("offer-" + i));
    window.clearTimeout(foTimer.current);
    foTimer.current = window.setTimeout(() => setFocusOffer(-1), 2800);
  };
  useEffect(() => () => window.clearTimeout(foTimer.current), []);

  // Scroll reveal for sections below the fold (desktop artboard only; nothing hidden without JS or under reduced motion).
  useEffect(() => {
    const el = root.current;
    if (!el || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || window.matchMedia(MOBILE_QUERY).matches) return;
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
      { threshold: 0.12 },
    );
    el.querySelectorAll<HTMLElement>(".rv").forEach((n) => {
      if (n.getBoundingClientRect().top > window.innerHeight * 0.92) {
        n.classList.add("pre");
        io.observe(n);
      }
    });
    return () => {
      io.disconnect();
      el.querySelectorAll(".rv.pre").forEach((n) => n.classList.remove("pre"));
    };
  }, []);

  return (
    <div ref={root} id="top" className="hm" style={{ minHeight: "100vh", background: "#F2F2F2", color: "#0E1B3D", fontFamily: "var(--font-body)", overflowX: "clip" }}>
      <HomeHeader onBook={openBook} onRegion={pickRegion} />
      <main id="main">
        <Hero onBook={openBook} mobile={mobile} />
        <Stats />
        <Help onResume={() => focusCard(0)} onInterviews={() => focusCard(2)} onPrepare={() => pickStep(3, true)} />
        <Offerings focus={focusOffer} />
        <Journey step={step} setStep={setStep} onPick={(i) => pickStep(i, !mobile)} lock={lock} />
        <Global market={market} setMarket={setMarket} onBook={openBook} />
        <Dubai />
        <Stories onBook={openBook} mobile={mobile} />
        <Faq />
        <Bookend onBook={openBook} />
      </main>
      <SiteFooter onRegion={pickRegion} />
      <MobileBar onBook={openBook} />
      <BookDialog open={book} onClose={closeBook} />
    </div>
  );
}

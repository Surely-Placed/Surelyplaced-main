"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Badge, Button } from "@/components/ds";
import { useScrollFrame } from "@/components/site/hooks";
import { useRegion } from "@/components/site/region";
import { mainNav, media, regions, routes, type RegionId } from "@/lib/site";
import { MOBILE_QUERY } from "./hooks";

const flagImg = { borderRadius: 3, objectFit: "cover", boxShadow: "0 0 0 1px rgba(14,27,61,.12)" } as const;

/** Home's own sticky header: nav, region switcher, Book A Call, tablet nav, mobile drawer and scroll-progress bar. */
export function HomeHeader({ onBook, onRegion }: { onBook: () => void; onRegion: (id: RegionId) => void }) {
  const { region } = useRegion();
  const [regionOpen, setRegionOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const regionBox = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);

  useScrollFrame((y) => {
    const se = document.scrollingElement || document.documentElement;
    const max = se.scrollHeight - window.innerHeight;
    if (bar.current) bar.current.style.width = (max > 0 ? Math.min(100, (y / max) * 100) : 0) + "%";
    setScrolled(y > 24);
  });

  useEffect(() => {
    if (!regionOpen) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !regionBox.current?.contains(e.target as Node)) setRegionOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [regionOpen]);

  const drawer = menuOpen && typeof window !== "undefined" && window.matchMedia(MOBILE_QUERY).matches;
  useEffect(() => {
    document.body.classList.toggle("sp-menu-open", menuOpen);
    return () => document.body.classList.remove("sp-menu-open");
  }, [menuOpen]);

  useEffect(() => {
    if (!drawer) return;
    closeBtn.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      menuBtn.current?.focus();
    };
    document.addEventListener("keydown", key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = prev;
    };
  }, [drawer]);

  function closeMenu() {
    setMenuOpen(false);
    menuBtn.current?.focus();
  }
  const onRegionBtn = () => {
    if (window.matchMedia(MOBILE_QUERY).matches) setMenuOpen(true);
    else setRegionOpen((o) => !o);
  };

  return (
    <header
      className="sp-sticky-hdr"
      style={{
        position: "sticky",
        top: 0,
        zIndex: 50,
        borderBottom: "1px solid #DDE2EC",
        boxShadow: scrolled ? "0 10px 30px rgba(14,27,61,.06)" : "none",
        transition: "box-shadow .3s",
      }}
    >
      <div className="hm-hdr-in">
        <a className="hm-logo" href="#top" aria-label="Surely Placed home" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, flex: "none" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={media.logo} alt="Surely Placed" width={150} height={38} />
        </a>
        <nav aria-label="Main" className="navlinks" style={{ alignItems: "center", gap: 22, flex: 1, justifyContent: "center" }}>
          {mainNav.map((n) => (
            <Link key={n.href} className="navl" href={n.href}>
              {n.label}
            </Link>
          ))}
          <Link className="navl" href={routes.dubai} style={{ fontWeight: 600 }}>
            Dubai Programme <Badge tone="teal">New</Badge>
          </Link>
        </nav>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginLeft: "auto" }}>
          <div ref={regionBox} style={{ position: "relative" }}>
            <button type="button" className="hm-rbtn" aria-haspopup="listbox" aria-expanded={regionOpen} aria-label={`${region.short} – change region (${region.name})`} onClick={onRegionBtn}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={region.flag} alt="" />
              <span>{region.short}</span>
              <svg className="hm-dk" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            {regionOpen && (
              <div
                role="listbox"
                aria-label="Choose your region"
                className="vin"
                style={{
                  position: "absolute",
                  right: 0,
                  top: 54,
                  width: 260,
                  background: "#FFFFFF",
                  border: "1px solid #DDE2EC",
                  borderRadius: 20,
                  boxShadow: "0 20px 60px rgba(14,27,61,.14)",
                  padding: 8,
                  display: "flex",
                  flexDirection: "column",
                  gap: 2,
                  zIndex: 70,
                }}
              >
                {regions.map((g) => {
                  const sel = g.id === region.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      role="option"
                      aria-selected={sel}
                      onClick={() => {
                        onRegion(g.id);
                        setRegionOpen(false);
                      }}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        minHeight: 46,
                        padding: "0 12px",
                        border: 0,
                        borderRadius: 14,
                        background: sel ? "#EEF3FC" : "#FFFFFF",
                        color: "#0E1B3D",
                        font: "400 15px var(--font-body)",
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={g.flag} alt="" style={{ ...flagImg, width: 24, height: 16 }} />
                      <span style={{ flex: 1 }}>{g.name}</span>
                      {sel && (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2857C4" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M20 6L9 17l-5-5" />
                        </svg>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <span className="hide-sm">
            <Button variant="primary" size="md" onClick={onBook}>
              Book A Call
            </Button>
          </span>
          <button
            ref={menuBtn}
            type="button"
            className="menubtn"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            style={{
              alignItems: "center",
              justifyContent: "center",
              width: 44,
              height: 44,
              border: "1px solid #DDE2EC",
              borderRadius: 14,
              background: "#FFFFFF",
              color: "#0E1B3D",
              cursor: "pointer",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        </div>
      </div>

      {/* Tablet nav (768–1180 px) */}
      {menuOpen && !drawer && (
        <nav
          aria-label="Mobile"
          className="vin hm-inav"
          style={{ borderTop: "1px solid #DDE2EC", background: "#FFFFFF", padding: "12px clamp(20px, 4vw, 48px) 20px", display: "flex", flexDirection: "column" }}
        >
          {mainNav.map((n) => (
            <Link key={n.href} className="navl" href={n.href} style={{ borderBottom: "1px solid #EEF1F6", minHeight: 52 }}>
              {n.label}
            </Link>
          ))}
          <Link className="navl" href={routes.dubai} style={{ minHeight: 52, fontWeight: 600 }}>
            Dubai Programme <Badge tone="teal">New</Badge>
          </Link>
        </nav>
      )}

      {/* Phone drawer (767 px and below) */}
      {menuOpen && drawer && (
        <div
          className="hm-drawer-wrap sp-drawer-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeMenu();
          }}
          style={{ position: "fixed", top: 0, left: 0, right: 0, height: "100vh", zIndex: 80, background: "rgba(14,27,61,.45)" }}
        >
          <div
            className="hm-drawer"
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              width: 340,
              maxWidth: "100%",
              background: "#FFFFFF",
              padding: "16px 20px 24px",
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              gap: 6,
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={media.logo} alt="Surely Placed" width={118} height={30} style={{ height: 30, width: "auto" }} />
              <button
                ref={closeBtn}
                type="button"
                aria-label="Close menu"
                onClick={closeMenu}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  border: "1px solid #DDE2EC",
                  background: "#FFFFFF",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0E1B3D" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            {mainNav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                style={{ minHeight: 52, display: "flex", alignItems: "center", borderBottom: "1px solid #EEF1F6", color: "#0E1B3D", textDecoration: "none", fontSize: 17 }}
              >
                {n.label}
              </Link>
            ))}
            <Link
              href={routes.dubai}
              style={{ minHeight: 52, display: "flex", alignItems: "center", gap: 8, color: "#0E1B3D", textDecoration: "none", fontSize: 17, fontWeight: 600 }}
            >
              Dubai Programme <Badge tone="teal">New</Badge>
            </Link>
            <span style={{ marginTop: 16, font: "600 11px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#4A5675" }}>Your region</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {regions.map((g) => {
                const sel = g.id === region.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={sel}
                    onClick={() => onRegion(g.id)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      height: 44,
                      padding: "0 12px",
                      borderRadius: 12,
                      border: `1px solid ${sel ? "#2857C4" : "#DDE2EC"}`,
                      background: sel ? "#EEF3FC" : "#FFFFFF",
                      font: "600 13px var(--font-body)",
                      color: "#0E1B3D",
                      cursor: "pointer",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={g.flag} alt="" style={{ ...flagImg, width: 20, height: 14, borderRadius: 2 }} />
                    {g.short}
                  </button>
                );
              })}
            </div>
            <span style={{ fontSize: 14, color: "#4A5675", marginTop: 4 }}>{region.phone}</span>
          </div>
        </div>
      )}
      <div ref={bar} aria-hidden="true" style={{ position: "absolute", left: 0, bottom: -1, height: 2, width: "0%", background: "#38BDB1" }} />
    </header>
  );
}

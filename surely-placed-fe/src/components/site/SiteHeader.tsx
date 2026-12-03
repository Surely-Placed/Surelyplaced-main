"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ds";
import { mainNav, media, regions, routes } from "@/lib/site";
import { useRegion } from "./region";
import { useScrollFrame } from "./hooks";

/** Shared sticky header: nav, region switcher, Book A Call, mobile drawer and scroll-progress bar. */
export function SiteHeader() {
  const pathname = usePathname();
  const { region, setRegion } = useRegion();
  const [regionOpen, setRegionOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isPhone, setIsPhone] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const regionBox = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  useScrollFrame((y) => {
    const se = document.scrollingElement || document.documentElement;
    const max = se.scrollHeight - window.innerHeight;
    if (bar.current) bar.current.style.width = (max > 0 ? Math.min(100, (y / max) * 100) : 0) + "%";
    setScrolled(y > 24);
  });

  useEffect(() => {
    const mq = window.matchMedia("(max-width:767px)");
    const sync = () => setIsPhone(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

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

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    document.body.classList.toggle("sp-menu-open", menuOpen);
    return () => document.body.classList.remove("sp-menu-open");
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen || !isPhone) return;
    closeBtn.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = prev;
    };
  }, [menuOpen, isPhone]);

  const cur = (href: string) => (pathname === href || pathname.startsWith(href + "/") ? "page" : undefined);
  const closeMenu = () => setMenuOpen(false);

  const links = (
    <>
      {mainNav.map((n) => (
        <Link key={n.href} className="navl" href={n.href} aria-current={cur(n.href)} style={{ borderBottom: "1px solid #EEF1F6", minHeight: 52 }}>
          {n.label}
        </Link>
      ))}
      <Link className="navl" href={routes.dubai} aria-current={cur(routes.dubai)} style={{ borderBottom: "1px solid #EEF1F6", minHeight: 52, fontWeight: 600 }}>
        Dubai Programme
      </Link>
      <Link className="navl" href={routes.bookACall} style={{ minHeight: 52, fontWeight: 600, color: "#2857C4" }}>
        Book A Call
      </Link>
    </>
  );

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
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "14px clamp(20px, 4vw, 48px)", display: "flex", alignItems: "center", gap: 28 }}>
        <Link href={routes.home} aria-label="Surely Placed home" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, flex: "none" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={media.logo} alt="Surely Placed" width={150} height={38} style={{ height: 38, width: "auto", display: "block" }} />
        </Link>
        <nav aria-label="Main" className="navlinks" style={{ alignItems: "center", gap: 22, flex: 1, justifyContent: "center" }}>
          {mainNav.map((n) => (
            <Link key={n.href} className="navl" href={n.href} aria-current={cur(n.href)}>
              {n.label}
            </Link>
          ))}
          <Link className="navl" href={routes.dubai} aria-current={cur(routes.dubai)} style={{ fontWeight: 600 }}>
            Dubai Programme <Badge tone="teal">New</Badge>
          </Link>
        </nav>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginLeft: "auto" }}>
          <div ref={regionBox} style={{ position: "relative" }}>
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={regionOpen}
              aria-label={`${region.short} – change region (${region.name})`}
              onClick={() => setRegionOpen((o) => !o)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                height: 44,
                padding: "0 12px 0 10px",
                border: "1px solid #DDE2EC",
                borderRadius: 999,
                background: "#FFFFFF",
                color: "#0E1B3D",
                font: "600 14px var(--font-body)",
                cursor: "pointer",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={region.flag} alt="" style={{ width: 22, height: 15, borderRadius: 3, objectFit: "cover", boxShadow: "0 0 0 1px rgba(14,27,61,.12)" }} />
              <span>{region.short}</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
                {regions.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    role="option"
                    aria-selected={g.id === region.id}
                    onClick={() => {
                      setRegion(g.id);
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
                      background: g.id === region.id ? "#EEF3FC" : "#FFFFFF",
                      color: "#0E1B3D",
                      font: "400 15px var(--font-body)",
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={g.flag} alt="" style={{ width: 24, height: 16, borderRadius: 3, objectFit: "cover", boxShadow: "0 0 0 1px rgba(14,27,61,.12)" }} />
                    <span style={{ flex: 1 }}>{g.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <Link className="btn btn-p btn-md hide-sm" href={routes.bookACall}>
            Book A Call
          </Link>
          <button
            type="button"
            className="menubtn"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-controls="mnav"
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
      {menuOpen && !isPhone && (
        <nav id="mnav" aria-label="Mobile" className="mnav open" style={{ borderTop: "1px solid #DDE2EC", background: "#FFFFFF", padding: "12px clamp(20px, 4vw, 48px) 20px", flexDirection: "column" }}>
          {links}
        </nav>
      )}
      {menuOpen && isPhone && (
        <div
          className="sp-drawer-overlay"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeMenu();
          }}
        >
          <div id="mnav" role="dialog" aria-modal="true" aria-label="Menu" className="sp-drawer">
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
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
            {links}
          </div>
        </div>
      )}
      <div ref={bar} aria-hidden="true" style={{ position: "absolute", left: 0, bottom: -1, height: 2, width: "0%", background: "#38BDB1" }} />
    </header>
  );
}

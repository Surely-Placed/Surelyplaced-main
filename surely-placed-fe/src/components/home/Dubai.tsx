"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge, Button } from "@/components/ds";
import { blob, routes } from "@/lib/site";
import { countdown } from "./data";

/** Dubai teaser with a live countdown to the Batch 1 deadline (refreshed every 30 s). */
export function Dubai() {
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const cd = countdown(now);

  return (
    <section id="dubai" className="rv hm-dsec">
      <div className="wrap">
        <div className="hm-dcard">
          <div className="hm-dtext">
            <p
              className="hm-dk"
              style={{
                margin: 0,
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                font: "600 12px/1.4 var(--font-body)",
                letterSpacing: ".08em",
                textTransform: "uppercase",
                color: "#2857C4",
              }}
            >
              <Badge tone="teal">New</Badge>Batch 1 · Applications open
            </p>
            <h2 className="hm-dh2">Dubai Residency Job Migration Programme.</h2>
            <p className="hm-dp">Applications for Batch 1 close 15 December 2026.</p>
            <div className="hm-dpill">
              <span className="pulse" />
              <span className="hm-dk" style={{ fontVariantNumeric: "tabular-nums" }} suppressHydrationWarning>
                {cd.desktop}
              </span>
              <span className="hm-mb" suppressHydrationWarning>
                {cd.mobile}
              </span>
            </div>
            <div className="hm-dcta">
              <Button variant="primary" size="lg" onClick={() => router.push(routes.dubai)} style={{ justifyContent: "center" }}>
                Check Eligibility Now
              </Button>
              <Link className="tlink hm-dk" href={routes.dubai}>
                Explore the programme{" "}
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
            </div>
          </div>
          <div className="hm-dimg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="hm-ken"
              src={blob("76ad126b49b442c3169464d1280c6b8c")}
              alt="A bright coworking space overlooking the Dubai skyline in the morning"
              loading="lazy"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
            />
            <div aria-hidden="true" className="hm-dfade" />
            <div
              className="float hm-dk"
              style={{
                position: "absolute",
                right: 28,
                bottom: 28,
                display: "flex",
                flexDirection: "column",
                gap: 6,
                padding: "16px 18px",
                background: "#FFFFFF",
                borderRadius: 20,
                boxShadow: "0 20px 60px rgba(14,27,61,.14)",
              }}
            >
              <span style={{ font: "600 11px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#4A5675" }}>Batch 1</span>
              <span style={{ font: "600 20px var(--font-display)", color: "#0E1B3D" }}>Moves 21 Jan 2027</span>
              <span style={{ font: "400 13px var(--font-body)", color: "#4A5675" }}>Software · Cloud · DevOps · AI/ML</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

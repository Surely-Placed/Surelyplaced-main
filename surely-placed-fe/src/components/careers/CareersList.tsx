"use client";

import Link from "next/link";
import { useState } from "react";
import { Breadcrumb } from "@/components/site/legal";
import { roles } from "@/lib/careers";
import { routes } from "@/lib/site";
import { IcArrowRight, IcBriefcase, IcPeople } from "./icons";

type Filter = "all" | "High" | "Medium";
const FL: [Filter, string][] = [
  ["all", "All roles"],
  ["High", "Priority: High"],
  ["Medium", "Priority: Medium"],
];

const priTone = {
  High: { background: "#EEF3FC", color: "#2857C4" },
  Medium: { background: "#E6F6F4", color: "#17766E" },
} as const;

/** /careers hero with the priority filter chips and the grid of role cards. */
export function CareersList() {
  const [flt, setFlt] = useState<Filter>("all");

  return (
    <>
      <section style={{ position: "relative", overflow: "hidden", padding: "clamp(56px, 7vw, 104px) 0 40px" }}>
        <div
          aria-hidden="true"
          className="glow"
          style={{
            position: "absolute",
            width: 640,
            height: 640,
            right: -200,
            top: -280,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(40,87,196,.16), rgba(40,87,196,0) 70%)",
          }}
        />
        <div className="wrap" style={{ position: "relative", display: "flex", flexWrap: "wrap", gap: 32, justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 720 }}>
            <Breadcrumb items={[{ href: routes.home, label: "Home" }]} current="Careers" />
            <h1 className="h1">Careers at Surely Placed</h1>
            <p className="lead">Open roles at Surely Placed. Open each role to view complete details and apply.</p>
          </div>
          <div role="group" aria-label="Filter roles by priority" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {FL.map(([id, label]) => {
              const sel = flt === id;
              const n = id === "all" ? roles.length : roles.filter((r) => r.pri === id).length;
              return (
                <button key={id} type="button" className={`chip ${sel ? "on" : ""}`} aria-pressed={sel} onClick={() => setFlt(id)}>
                  {label} <span style={{ opacity: 0.6 }}>{n}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
      <section style={{ padding: "24px 0 clamp(64px, 7vw, 104px)" }}>
        <div className="wrap">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))", gap: 20 }}>
            {roles.map((r, i) =>
              flt === "all" || r.pri === flt ? (
                <Link
                  key={r.slug}
                  href={`${routes.careers}/${r.slug}`}
                  className="card lift"
                  aria-label={`${r.title}, view role`}
                  style={{ textDecoration: "none", color: "#0E1B3D", padding: 28, display: "flex", flexDirection: "column", gap: 18, minHeight: 230 }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span aria-hidden="true" style={{ font: "600 14px var(--font-body)", color: "#5B6475" }}>{String(i + 1).padStart(2, "0")}</span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        height: 28,
                        padding: "0 12px",
                        borderRadius: 999,
                        font: "600 12px var(--font-body)",
                        ...priTone[r.pri],
                      }}
                    >
                      Priority: {r.pri}
                    </span>
                  </div>
                  <h2 className="h3" style={{ fontSize: 22 }}>
                    {r.title}
                  </h2>
                  <div style={{ marginTop: "auto", display: "flex", flexWrap: "wrap", gap: "8px 18px", fontSize: 15, color: "#4A5675" }}>
                    <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                      <IcBriefcase />
                      Experience: {r.exp}
                    </span>
                    <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                      <IcPeople />
                      Openings: {r.open}
                    </span>
                  </div>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 600, color: "#2857C4" }}>
                    View role → <IcArrowRight />
                  </span>
                </Link>
              ) : null,
            )}
          </div>
        </div>
      </section>
    </>
  );
}

"use client";

import { Badge, Button } from "@/components/ds";
import { blob, media, type RegionId } from "@/lib/site";
import { markets } from "./data";

const flows = ["M832.2 230.3 Q804.0 200.9 775.8 222.7", "M775.8 222.7 Q687.7 128.6 599.6 123.4", "M599.6 123.4 Q481.8 90.4 363.9 152.5", "M363.9 152.5 Q313.3 132.5 262.6 163.4", "M775.8 222.7 Q922.3 268.7 1068.7 447.6"];
const rowIcon = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "#2857C4", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, style: { flex: "none", marginTop: 2 } } as const;

/** Where we work: clickable world map, market detail card and market chips. */
export function Global({ market, setMarket, onBook }: { market: RegionId; setMarket: (id: RegionId) => void; onBook: () => void }) {
  const m0 = markets.find((m) => m.id === market) ?? markets[3];
  const officeText = m0.office ? "Office: " + m0.office : "No local office: coached by our global team";
  const phoneText = m0.phone || "+1 (332) 234-0367";

  return (
    <section id="global" className="rv hm-sec hm-gsec">
      <div className="wrap hm-gin">
        <div className="hm-ghead" style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 24 }}>
          <div className="hm-shead" style={{ maxWidth: 720 }}>
            <p className="hm-eyb">Where we work</p>
            <h2 className="hm-h2">
              One team. <span style={{ color: "#2857C4" }}>Five markets.</span>
            </h2>
            <p className="hm-lead hm-dk">
              Coaching, applications and interview prep for candidates in the US, UK, Canada, Australia and the UAE, run by one team across our offices.
            </p>
          </div>
          <p className="hm-dk" style={{ margin: 0, fontSize: 14, color: "#4A5675" }}>
            Select a market on the map
          </p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "stretch" }}>
          <div className="hm-gmap">
            <div style={{ position: "relative", aspectRatio: "1200 / 560" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={blob("7dc5b4ff6b6887404aac2a51ab63a867")}
                alt="World map of Surely Placed coaching markets: the US, Canada, the UK, the UAE and Australia, with offices in Salt Lake City, Dubai and Gandhinagar"
                loading="lazy"
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
              />
              <svg viewBox="0 0 1200 560" preserveAspectRatio="none" aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}>
                {flows.map((d) => (
                  <path key={d} className="hm-flow" d={d} fill="none" stroke="#38BDB1" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                ))}
              </svg>
              {markets.map((m) => {
                const sel = m.id === market;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`hm-pin ${sel ? "sel" : ""}`}
                    aria-label={m.name}
                    aria-pressed={sel}
                    onClick={() => setMarket(m.id)}
                    style={{ left: m.x + "%", top: m.y + "%" }}
                  >
                    {sel && <span className="pulse" style={{ position: "absolute", width: 18, height: 18, borderRadius: "50%", background: "#2857C4" }} />}
                    <span className="hm-pdot" style={{ background: m.id === "in" ? "#0E1B3D" : sel ? "#2857C4" : "#38BDB1" }} />
                    {sel && (
                      <span className="vin hm-plabel" style={{ position: "absolute", bottom: 38, left: "50%", marginLeft: -60, width: 120, display: "flex", justifyContent: "center" }}>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "6px 10px",
                            background: "#0E1B3D",
                            color: "#FFFFFF",
                            borderRadius: 999,
                            font: "600 12px var(--font-body)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={media.flags[m.id]} alt="" style={{ width: 18, height: 12, borderRadius: 2, objectFit: "cover" }} />
                          {m.city}
                        </span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <div
            key={m0.id}
            className="vin hm-dk"
            style={{
              flex: "1 1 300px",
              minWidth: 0,
              background: "#FFFFFF",
              borderRadius: 34,
              boxShadow: "0 20px 60px rgba(14,27,61,.08)",
              padding: 32,
              display: "flex",
              flexDirection: "column",
              gap: 18,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={media.flags[m0.id]} alt="" style={{ width: 48, height: 32, borderRadius: 6, objectFit: "cover", boxShadow: "0 0 0 1px rgba(14,27,61,.12)" }} />
              <Badge tone={m0.id === "in" ? "blue" : "teal"}>{m0.kind}</Badge>
            </div>
            <h3 style={{ margin: 0, fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 28, letterSpacing: "-0.01em", color: "#0E1B3D" }}>{m0.name}</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, fontSize: 15, lineHeight: 1.5, color: "#4A5675" }}>
              <div style={{ display: "flex", gap: 10 }}>
                <svg {...rowIcon}>
                  <rect x="3" y="7" width="18" height="13" rx="2" />
                  <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
                <span>Roles we support: all software and tech roles</span>
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <svg {...rowIcon}>
                  <path d="M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11z" />
                  <circle cx="12" cy="10" r="2.5" />
                </svg>
                <span>{officeText}</span>
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <svg {...rowIcon}>
                  <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
                </svg>
                <span>{phoneText}</span>
              </div>
            </div>
            <div style={{ marginTop: "auto", display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
              <Button variant="primary" size="md" onClick={onBook}>
                Book A Call
              </Button>
            </div>
          </div>
        </div>
        <div role="group" aria-label="Markets" className="hm-mchips">
          {markets.map((m) => {
            const sel = m.id === market;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={sel}
                onClick={() => setMarket(m.id)}
                className="chip hm-mchip"
                style={{ border: `1px solid ${sel ? "#2857C4" : "#DDE2EC"}`, background: sel ? "#EEF3FC" : "#FFFFFF" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={media.flags[m.id]} alt="" />
                <span className="hm-dk">{m.name}</span>
                <span className="hm-mb">{m.short}</span>
              </button>
            );
          })}
        </div>
        <div
          key={"m-" + m0.id}
          className="vin hm-mb"
          style={{ background: "#FFFFFF", borderRadius: 22, padding: 18, boxShadow: "0 12px 30px rgba(14,27,61,.06)" }}
        >
          <span style={{ display: "block", font: "600 18px var(--font-display)" }}>{m0.mobileName}</span>
          <span style={{ display: "block", fontSize: 14, color: "#4A5675", marginTop: 8 }}>{officeText}</span>
          <span style={{ display: "block", fontSize: 14, color: "#4A5675", marginTop: 8 }}>{phoneText}</span>
        </div>
      </div>
    </section>
  );
}

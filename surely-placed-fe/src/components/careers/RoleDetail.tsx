import Link from "next/link";
import type { ReactNode } from "react";
import { applyUrl, roles, type Role } from "@/lib/careers";
import { routes } from "@/lib/site";
import { AiFluency } from "./AiFluency";
import { IcArrowLeft, IcArrowRight, IcBolt, IcBriefcase, IcChart, IcCheck, IcExternal, IcPeople, IcSpark } from "./icons";
import "@/app/styles/careers.css";

function CheckList({ items }: { items: string[] }) {
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12 }}>
      {items.map((t) => (
        <li key={t} style={{ display: "flex", gap: 12, alignItems: "flex-start", fontSize: 17, lineHeight: 1.55, color: "#2B3756" }}>
          <span
            style={{
              flex: "none",
              width: 26,
              height: 26,
              borderRadius: 8,
              background: "#E6F6F4",
              color: "#17766E",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              marginTop: 1,
            }}
          >
            <IcCheck />
          </span>
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

function ListCard({ title, items }: { title: string; items: string[] }) {
  return (
    <article className="card" style={{ padding: "clamp(28px, 3vw, 44px)", display: "flex", flexDirection: "column", gap: 18 }}>
      <h2 className="h3" style={{ fontSize: 26 }}>
        {title}
      </h2>
      <CheckList items={items} />
    </article>
  );
}

function InfoCard({ icon, tone, title, text }: { icon: ReactNode; tone: { bg: string; fg: string }; title: string; text: string }) {
  return (
    <article className="card" style={{ padding: 30, display: "flex", flexDirection: "column", gap: 12 }}>
      <span
        style={{
          width: 48,
          height: 48,
          borderRadius: 14,
          background: tone.bg,
          color: tone.fg,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {icon}
      </span>
      <h2 className="h3">{title}</h2>
      <p className="p">{text}</p>
    </article>
  );
}

/** One role's detail page: hero chips, responsibilities, sticky apply card, AI band and the other open roles. */
export function RoleDetail({ role }: { role: Role }) {
  const others = roles.filter((o) => o.slug !== role.slug);
  return (
    <>
      <section style={{ position: "relative", overflow: "hidden", padding: "clamp(40px, 5vw, 72px) 0 32px" }}>
        <div
          aria-hidden="true"
          className="glow"
          style={{
            position: "absolute",
            width: 640,
            height: 640,
            right: -220,
            top: -300,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(56,189,177,.18), rgba(56,189,177,0) 70%)",
          }}
        />
        <div className="wrap" style={{ position: "relative", display: "flex", flexDirection: "column", gap: 22 }}>
          <Link className="tlink" href={routes.careers} style={{ alignSelf: "flex-start" }}>
            <IcArrowLeft /> Back to Careers
          </Link>
          <h1 className="h1" style={{ fontSize: "clamp(40px, 4.4vw, 62px)" }}>
            {role.title}
          </h1>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <span className="chip">
              <IcBriefcase stroke="#2857C4" />
              Experience: {role.exp}
            </span>
            <span className="chip">
              <IcBolt stroke="#2857C4" />
              Priority: {role.pri}
            </span>
            <span className="chip">
              <IcPeople stroke="#2857C4" />
              Openings: {role.open}
            </span>
          </div>
          <a className="cr-apply btn btn-p btn-lg" href={applyUrl} target="_blank" rel="noopener">
            Apply now
          </a>
          <p className="lead" style={{ maxWidth: 820 }}>
            {role.intro}
          </p>
        </div>
      </section>
      <section style={{ padding: "24px 0 clamp(56px, 6vw, 96px)" }}>
        <div className="wrap cr-rolegrid">
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <ListCard title="What you'll own" items={role.own} />
            <ListCard title="What we're looking for" items={role.look} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", gap: 20 }}>
              <InfoCard icon={<IcSpark size={22} />} tone={{ bg: "#EEF3FC", fg: "#2857C4" }} title="AI expectation" text={role.ai} />
              <InfoCard icon={<IcChart size={22} />} tone={{ bg: "#E6F6F4", fg: "#17766E" }} title="How we'll measure success" text={role.measure} />
            </div>
            {role.note && <p style={{ margin: 0, padding: "18px 22px", borderRadius: 18, background: "#FFF6E5", color: "#6B4E0F", fontSize: 15 }}>{role.note}</p>}
          </div>
          <aside style={{ position: "sticky", top: 104, display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="card" style={{ padding: 28, display: "flex", flexDirection: "column", gap: 16 }}>
              <span style={{ font: "600 13px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#17766E" }}>Careers at Surely Placed</span>
              <span style={{ font: "600 22px/1.25 var(--font-display)" }}>{role.title}</span>
              <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "auto 1fr", gap: "8px 16px", fontSize: 15 }}>
                <dt style={{ color: "#4A5675" }}>Experience</dt>
                <dd style={{ margin: 0, fontWeight: 600 }}>{role.exp}</dd>
                <dt style={{ color: "#4A5675" }}>Priority</dt>
                <dd style={{ margin: 0, fontWeight: 600 }}>{role.pri}</dd>
                <dt style={{ color: "#4A5675" }}>Openings</dt>
                <dd style={{ margin: 0, fontWeight: 600 }}>{role.open}</dd>
              </dl>
              <a className="btn btn-p btn-lg" href={applyUrl} target="_blank" rel="noopener" style={{ width: "100%" }}>
                Apply Now <IcExternal />
              </a>
            </div>
          </aside>
        </div>
      </section>
      <AiFluency />
      <section className="sec rv" style={{ paddingTop: 0 }}>
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <h2 className="h2" style={{ fontSize: "clamp(28px, 2.6vw, 36px)" }}>
            Careers at Surely Placed
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))", gap: 12 }}>
            {others.map((o) => (
              <Link
                key={o.slug}
                href={`${routes.careers}/${o.slug}`}
                className="lift"
                style={{
                  textDecoration: "none",
                  color: "#0E1B3D",
                  background: "#FFFFFF",
                  borderRadius: 20,
                  padding: "18px 20px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  border: "1px solid #DDE2EC",
                }}
              >
                <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <span style={{ font: "600 17px var(--font-display)" }}>{o.title}</span>
                  <span style={{ fontSize: 14, color: "#4A5675" }}>Experience: {o.exp}</span>
                </span>
                <span style={{ color: "#2857C4" }}>
                  <IcArrowRight />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

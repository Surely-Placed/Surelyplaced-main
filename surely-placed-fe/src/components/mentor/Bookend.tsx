import Link from "next/link";
import { routes } from "@/lib/site";

/** "Become a Mentor. Build Futures." closing card on /become-mentor and /coach-form. */
export function MentorBookend({ applyHref }: { applyHref: string }) {
  const apply = applyHref.startsWith("#") ? (
    <a className="btn btn-p btn-lg" href={applyHref}>
      Apply Now
    </a>
  ) : (
    <Link className="btn btn-p btn-lg" href={applyHref}>
      Apply Now
    </Link>
  );
  return (
    <section className="sec rv" style={{ paddingTop: 0 }}>
      <div className="wrap">
        <div
          style={{
            position: "relative",
            overflow: "hidden",
            borderRadius: 34,
            background: "#FFFFFF",
            padding: "clamp(48px, 6vw, 88px) clamp(28px, 5vw, 72px)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            gap: 22,
            boxShadow: "0 30px 80px rgba(14,27,61,.08)",
          }}
        >
          <div
            aria-hidden="true"
            className="glow"
            style={{
              position: "absolute",
              width: 520,
              height: 520,
              left: -160,
              top: -260,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(56,189,177,.22), rgba(56,189,177,0) 70%)",
            }}
          />
          <div
            aria-hidden="true"
            className="glow"
            style={{
              position: "absolute",
              width: 560,
              height: 560,
              right: -200,
              bottom: -300,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(40,87,196,.18), rgba(40,87,196,0) 70%)",
              animationDelay: "-9s",
            }}
          />
          <h2 className="h2" style={{ position: "relative", maxWidth: 860, fontSize: "clamp(36px, 4.4vw, 60px)", lineHeight: 1.06 }}>
            Become a Mentor. <span style={{ color: "#2857C4" }}>Build Futures.</span>
          </h2>
          <p className="lead" style={{ position: "relative", maxWidth: 640 }}>
            Join a network of world-class coaches, share your expertise, and earn while guiding learners’ growth.
          </p>
          <div style={{ position: "relative", display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
            {apply}
            <Link className="btn btn-o btn-lg" href={routes.bookACall}>
              Book A Call
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

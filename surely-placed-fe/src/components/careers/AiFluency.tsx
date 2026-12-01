import { IcSpark } from "./icons";

/** Dark "On AI fluency" band shared by /careers and every role page. */
export function AiFluency() {
  return (
    <section className="sec rv" style={{ paddingTop: 0 }}>
      <div className="wrap">
        <div
          style={{
            position: "relative",
            overflow: "hidden",
            borderRadius: 34,
            background: "#0E1B3D",
            color: "#FFFFFF",
            padding: "clamp(36px, 5vw, 72px)",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
            gap: 32,
            alignItems: "center",
          }}
        >
          <div
            aria-hidden="true"
            className="glow"
            style={{
              position: "absolute",
              width: 520,
              height: 520,
              right: -160,
              top: -220,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(56,189,177,.32), rgba(56,189,177,0) 70%)",
            }}
          />
          <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 14 }}>
            <span
              style={{
                width: 56,
                height: 56,
                borderRadius: 18,
                background: "rgba(255,255,255,.1)",
                color: "#9FE3DC",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <IcSpark size={26} />
            </span>
            <h2 className="h2" style={{ color: "#FFFFFF", fontSize: "clamp(30px, 3vw, 42px)" }}>
              On AI fluency
            </h2>
          </div>
          <p style={{ position: "relative", margin: 0, fontSize: 18, lineHeight: 1.65, color: "#D6DDEB" }}>
            Every role at Surely Placed requires working comfort with modern AI tools - Claude, Perplexity, ChatGPT, copilot-style assistants, and
            workflow tools like n8n. We don&apos;t use AI as a crutch. We use it to sharpen research, accelerate drafting, and raise the quality of
            everything we ship. If that&apos;s already how you work, we&apos;re speaking the same language.
          </p>
        </div>
      </div>
    </section>
  );
}

"use client";

import type { CSSProperties } from "react";
import type { CvFieldState } from "./useApplication";

export const WhatsAppIcon = ({ size = 22, stroke = "currentColor" }: { size?: number; stroke?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.7A8.4 8.4 0 1 1 21 11.5z" />
  </svg>
);

export const ArrowRight = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export const CheckIcon = ({ size = 16, stroke = "currentColor", width = 3 }: { size?: number; stroke?: string; width?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6L9 17l-5-5" />
  </svg>
);

export const PlusIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const iconBox: CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center" };

/** Resume / CV drop zone, uploaded-file row and error (same on both layouts apart from padding and help copy). */
export function CvField({ cv, helpId, help, padding }: { cv: CvFieldState; helpId: string; help: string; padding: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 14, fontWeight: 500, color: "#4A5675" }}>Resume / CV</span>
      {!cv.cv && (
        <label
          className="db-drop"
          onDragOver={cv.over}
          onDragEnter={cv.over}
          onDragLeave={cv.leave}
          onDrop={cv.drop}
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            gap: 14,
            flexWrap: "wrap",
            padding,
            borderRadius: 18,
            border: `2px dashed ${cv.border}`,
            background: cv.bg,
            cursor: "pointer",
            transition: "border-color .2s, background .2s",
          }}
        >
          <input
            type="file"
            accept=".pdf,.doc,.docx"
            onChange={cv.pick}
            aria-describedby={helpId}
            style={{ position: "absolute", left: 0, top: 0, width: 1, height: 1, opacity: 0, overflow: "hidden" }}
          />
          <span style={{ ...iconBox, flex: "none", width: 48, height: 48, borderRadius: 14, background: "#EEF3FC", color: "#2857C4" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <path d="M17 8l-5-5-5 5M12 3v12" />
            </svg>
          </span>
          <span style={{ flex: "1 1 180px", display: "flex", flexDirection: "column", gap: 2 }}>
            <span style={{ font: "600 16px var(--font-body)", color: "#0E1B3D" }}>Upload your resume</span>
            <span id={helpId} style={{ fontSize: 13, lineHeight: 1.4, color: "#4A5675" }}>
              {help}
            </span>
          </span>
          <span
            style={{
              flex: "none",
              display: "inline-flex",
              alignItems: "center",
              minHeight: 44,
              padding: "0 16px",
              borderRadius: 10,
              border: "1px solid #DDE2EC",
              background: "#FFFFFF",
              font: "600 14px var(--font-body)",
              color: "#0E1B3D",
            }}
          >
            Browse files
          </span>
        </label>
      )}
      {cv.cv && (
        <div className="vin" style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", borderRadius: 18, border: "1px solid #DDE2EC", background: "#FFFFFF" }}>
          <span style={{ ...iconBox, flex: "none", width: 44, height: 44, borderRadius: 12, background: "#E6F6F4", color: "#17766E" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
              <path d="M14 3v5h5M9 13h6M9 17h6" />
            </svg>
          </span>
          <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ font: "600 15px var(--font-body)", color: "#0E1B3D", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cv.cv.name}</span>
            <span style={{ display: "block", height: 4, borderRadius: 2, background: "#E7ECF5", overflow: "hidden" }}>
              <span style={{ display: "block", height: "100%", width: cv.bar, background: "#38BDB1", transition: "width .1s linear" }} />
            </span>
            <span style={{ fontSize: 12, color: "#4A5675" }}>{cv.meta}</span>
          </span>
          <button
            type="button"
            onClick={cv.remove}
            aria-label="Remove resume"
            style={{ flex: "none", minHeight: 44, padding: "0 10px", border: 0, background: "none", color: "#2857C4", font: "600 14px var(--font-body)", cursor: "pointer" }}
          >
            Remove
          </button>
        </div>
      )}
      {cv.errShow && (
        <span role="alert" style={{ fontSize: 13, color: "#C42B2B" }}>
          {cv.errText}
        </span>
      )}
    </div>
  );
}

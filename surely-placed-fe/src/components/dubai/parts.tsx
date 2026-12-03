"use client";

import type { CSSProperties } from "react";
import type { CvFieldState } from "./useApplication";

export const WhatsAppIcon = ({ size = 22, stroke = "currentColor" }: { size?: number; stroke?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill={stroke}
      d="M20.52 3.48A11.8 11.8 0 0 0 12.04 0C5.5 0 .2 5.3.2 11.84c0 2.09.55 4.12 1.59 5.92L0 24l6.4-1.67a11.8 11.8 0 0 0 5.63 1.43h.01c6.54 0 11.84-5.3 11.84-11.84 0-3.16-1.23-6.13-3.36-8.44zM12.04 21.3h-.01a9.8 9.8 0 0 1-5-1.37l-.36-.21-3.8 1 1.01-3.7-.23-.38a9.8 9.8 0 0 1-1.5-5.2c0-5.4 4.4-9.8 9.82-9.8 2.62 0 5.08 1.02 6.93 2.88a9.74 9.74 0 0 1 2.87 6.93c0 5.4-4.4 9.85-9.73 9.85zm5.38-7.35c-.29-.15-1.74-.86-2.01-.96-.27-.1-.47-.15-.66.15-.2.29-.76.95-.93 1.15-.17.2-.34.22-.63.07-.29-.14-1.22-.45-2.33-1.43-.86-.77-1.44-1.71-1.61-2-.17-.29-.02-.45.13-.6.13-.13.29-.34.44-.51.14-.17.19-.29.29-.48.1-.2.05-.37-.02-.51-.07-.15-.66-1.6-.9-2.18-.24-.57-.48-.49-.66-.5h-.56c-.2 0-.51.07-.78.37-.27.29-1.02 1-1.02 2.44 0 1.44 1.05 2.83 1.2 3.03.14.2 2.06 3.15 5 4.42.7.3 1.24.48 1.67.62.7.22 1.34.19 1.84.12.56-.08 1.74-.71 1.99-1.4.24-.69.24-1.28.17-1.4-.07-.13-.27-.2-.56-.34z"
    />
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

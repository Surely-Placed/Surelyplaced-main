"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Badge } from "@/components/ds";
import { useReducedMotion } from "@/components/site/hooks";
import { scanAtsResume } from "@/lib/atsScan";
import { LeadDialog } from "./LeadDialog";
import { atsErrorMessage, type AtsFix, type AtsReport, type LeadPick } from "./report";

type Tab = "match" | "general";
type Phase = "idle" | "scan" | "done";
type PickedFile = { file: File; name: string; size: string };

const LABELS = ["Keyword match", "Standard sections", "Measurable impact", "Contact & parsability", "Action language", "Length & readability"];
const TABS: [Tab, string, string][] = [
  ["match", "Match a job", "Recommended"],
  ["general", "General ATS check", "No job yet"],
];
const MIN_RESUME_CHARS = 40;
const MIN_JD_CHARS = 150;

/**
 * Checker state. The resume is scored by the payments API (`POST /api/ats/scan`); the
 * scanning checklist animates while the request runs and the result comes from the server.
 */
export function useChecker() {
  const reduced = useReducedMotion();
  const [tab, setTab] = useState<Tab>("match");
  const [paste, setPaste] = useState(false);
  const [text, setText] = useState("");
  const [file, setFile] = useState<PickedFile | null>(null);
  const [over, setOver] = useState(false);
  const [co, setCo] = useState("");
  const [role, setRole] = useState("");
  const [jd, setJd] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [scanStep, setScanStep] = useState(0);
  const [report, setReport] = useState<AtsReport | null>(null);
  const [fErr, setFErr] = useState("");
  const [lead, setLead] = useState<{ open: boolean; pick: LeadPick }>({ open: false, pick: null });
  const si = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const busy = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearInterval(si.current);
    };
  }, []);

  const takeFile = (f: File | null | undefined) => {
    if (!f) return;
    if (!/\.(pdf|docx|txt)$/i.test(f.name)) {
      setFErr("Upload a PDF, DOCX or TXT file. For an older .doc file, save it as .docx first.");
      return;
    }
    if (f.size > 5 * 1048576) {
      setFErr("That file is over 5\u00A0MB. Export a smaller PDF or DOCX.");
      return;
    }
    setFile({ file: f, name: f.name, size: f.size > 1048576 ? (f.size / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(f.size / 1024)) + " KB" });
    setFErr("");
  };

  const runScan = async () => {
    if (busy.current) return;
    const useFile = !paste && file;
    if (!useFile && text.trim().length < MIN_RESUME_CHARS) {
      setFErr(paste ? "Paste more of your resume (at least 40 characters)." : "Add your resume: upload a file or paste the text.");
      return;
    }
    if (tab === "match" && jd.trim().length < MIN_JD_CHARS) {
      setFErr("Paste the full job description (at least a few lines) so we can match keywords, or switch to the general ATS check.");
      return;
    }
    busy.current = true;
    setPhase("scan");
    setScanStep(0);
    setFErr("");
    clearInterval(si.current);
    let step = 0;
    si.current = setInterval(
      () => {
        // Hold on the last item until the server answers.
        if (step >= LABELS.length - 1) return;
        step += 1;
        setScanStep(step);
      },
      reduced ? 40 : 380,
    );
    const minWait = new Promise((r) => setTimeout(r, reduced ? 200 : 2000));
    try {
      const [data] = await Promise.all([
        scanAtsResume({ file: useFile ? useFile.file : null, resumeText: useFile ? "" : text, mode: tab, company: co.trim(), role: role.trim(), jd: tab === "match" ? jd : "" }),
        minWait,
      ]);
      if (!alive.current) return;
      const result = data as AtsReport;
      setScanStep(LABELS.length);
      setReport(result);
      setPhase("done");
      window.dispatchEvent(new CustomEvent("sp:ats_scan", { detail: { score: result.score, mode: tab, role: role.trim(), company: co.trim() } }));
    } catch (err) {
      if (!alive.current) return;
      setPhase("idle");
      setFErr(atsErrorMessage(err, "We couldn't score your resume. Please try again."));
    } finally {
      clearInterval(si.current);
      busy.current = false;
    }
  };

  const openLead = useCallback((pick: LeadPick) => setLead({ open: true, pick }), []);
  const closeLead = useCallback(() => setLead((l) => ({ ...l, open: false })), []);

  return {
    tab, paste, text, file, over, co, role, jd, phase, scanStep, report, fErr, lead,
    setText, setCo, setRole, setJd, setOver, takeFile, runScan, openLead, closeLead,
    unlock: (full: AtsReport) => setReport(full),
    togglePaste: () => setPaste((p) => !p),
    pickTab: (t: Tab) => {
      setTab(t);
      setFErr("");
    },
    reset: () => {
      setPhase("idle");
      setScanStep(0);
      setReport(null);
    },
    toMatch: () => {
      setTab("match");
      setPhase("idle");
    },
  };
}

export type CheckerState = ReturnType<typeof useChecker>;

const Arrow = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

const Shield = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#17766E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
    <path d="M9 12l2 2 4-4" />
  </svg>
);

const stepDot = {
  width: 24,
  height: 24,
  borderRadius: "50%",
  background: "#2857C4",
  color: "#FFFFFF",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 12,
} as const;

/** The "Score my resume" card: idle form, scanning state and results. */
export function Checker({ c }: { c: CheckerState }) {
  const isMatch = c.tab === "match";
  const scanning = c.phase === "scan";

  const dBorder = c.over ? "#2857C4" : c.file ? "#38BDB1" : "#C9D1E0";
  const dBg = c.over ? "#EEF3FC" : c.file ? "#EEFAF8" : "#F6F8FB";

  return (
    <div
      id="check"
      className="card"
      style={{ scrollMarginTop: 140, padding: "clamp(22px, 2.8vw, 36px)", display: "flex", flexDirection: "column", gap: 22, boxShadow: "0 30px 80px rgba(14,27,61,.12)" }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "8px 12px" }}>
        <h2 style={{ margin: 0, font: "600 24px var(--font-display)" }}>Score my resume</h2>
        <Badge tone="teal">FREE · 60 SEC</Badge>
      </div>

      {c.phase === "idle" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 10, font: "600 15px var(--font-body)" }}>
              <span style={stepDot}>1</span>Your resume
            </span>
            {!c.paste && (
              <label
                className="ats-drop"
                onDragOver={(e: DragEvent<HTMLLabelElement>) => {
                  e.preventDefault();
                  if (!c.over) c.setOver(true);
                }}
                onDragLeave={() => c.setOver(false)}
                onDrop={(e: DragEvent<HTMLLabelElement>) => {
                  e.preventDefault();
                  c.setOver(false);
                  c.takeFile(e.dataTransfer?.files?.[0]);
                }}
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  padding: 22,
                  borderRadius: 20,
                  border: `2px dashed ${dBorder}`,
                  background: dBg,
                  cursor: "pointer",
                  transition: "background .2s, border-color .2s",
                }}
              >
                <span
                  style={{
                    flex: "none",
                    width: 52,
                    height: 52,
                    borderRadius: 16,
                    background: "#FFFFFF",
                    color: "#2857C4",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 8px 20px rgba(14,27,61,.06)",
                  }}
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 16V4M7 9l5-5 5 5" />
                    <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
                  </svg>
                </span>
                <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <span style={{ font: "600 16px var(--font-body)" }}>{c.file ? c.file.name : "Drop your resume or tap to upload"}</span>
                  <span id="ats-file-hint" style={{ fontSize: 14, color: "#4A5675" }}>{c.file ? c.file.size + " · ready to score" : "PDF, DOCX or TXT · up to 5\u00A0MB"}</span>
                </span>
                <input
                  id="ats-resume-file"
                  type="file"
                  accept=".pdf,.docx,.txt"
                  aria-label="Upload your resume (PDF, DOCX or TXT, up to 5 MB)"
                  aria-describedby="ats-file-hint"
                  onChange={(e: ChangeEvent<HTMLInputElement>) => c.takeFile(e.target.files?.[0])}
                  style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}
                />
              </label>
            )}
            {c.paste && <textarea className="fin" rows={5} placeholder="Paste your resume text" value={c.text} onChange={(e) => c.setText(e.target.value)} />}
            <button
              type="button"
              onClick={c.togglePaste}
              style={{ alignSelf: "flex-start", border: 0, background: "none", padding: 0, minHeight: 36, color: "#2857C4", font: "600 14px var(--font-body)", cursor: "pointer" }}
            >
              {c.paste ? "Upload a file instead" : "Paste text instead"}
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 10, font: "600 15px var(--font-body)" }}>
              <span style={stepDot}>2</span>What are you applying for?
            </span>
            <div role="tablist" aria-label="Check type" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, padding: 6, borderRadius: 16, background: "#F2F4F8" }}>
              {TABS.map(([id, label, sub]) => {
                const sel = c.tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={sel}
                    onClick={() => c.pickTab(id)}
                    style={{
                      border: 0,
                      borderRadius: 12,
                      padding: "10px 12px",
                      background: sel ? "#FFFFFF" : "transparent",
                      boxShadow: sel ? "0 6px 16px rgba(14,27,61,.08)" : "none",
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      gap: 2,
                      textAlign: "left",
                      transition: "background .2s",
                    }}
                  >
                    <span style={{ font: "600 15px var(--font-body)", color: "#0E1B3D" }}>{label}</span>
                    <span style={{ fontSize: 12, color: id === "match" ? "#17766E" : "#4A5675" }}>{sub}</span>
                  </button>
                );
              })}
            </div>
            {isMatch && (
              <div className="vin" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div className="ats-pair" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <label className="fld">
                    <span>Company (optional)</span>
                    <input className="fin" name="company" value={c.co} onChange={(e) => c.setCo(e.target.value)} placeholder="e.g. JPMorgan" />
                  </label>
                  <label className="fld">
                    <span>Target role (optional)</span>
                    <input className="fin" name="role" value={c.role} onChange={(e) => c.setRole(e.target.value)} placeholder="e.g. Data Engineer" />
                  </label>
                </div>
                <label className="fld">
                  <span>Job description *</span>
                  <textarea className="fin" rows={4} value={c.jd} onChange={(e) => c.setJd(e.target.value)} placeholder="Paste the full job description" />
                </label>
                <span style={{ fontSize: 13, color: "#4A5675" }}>Every company and role screens for different keywords. The JD is how we know which ones.</span>
              </div>
            )}
          </div>

          {c.fErr && (
            <span className="ferr" role="alert">
              {c.fErr}
            </span>
          )}
          <button type="button" className="btn btn-p btn-lg" onClick={() => void c.runScan()} disabled={scanning} style={{ width: "100%" }}>
            Get my ATS score <Arrow />
          </button>
          <span style={{ fontSize: 13, lineHeight: 1.5, color: "#4A5675", display: "flex", gap: 8 }}>
            <Shield />
            Your file is processed on our server to calculate your score. It is not stored or shared.
          </span>
        </div>
      )}

      {c.phase === "scan" && (
        <div className="vin" role="status" aria-live="polite" style={{ display: "flex", flexDirection: "column", gap: 14, padding: "8px 0" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 12, font: "600 17px var(--font-body)" }}>
            <span className="spin" aria-hidden="true" style={{ width: 22, height: 22, borderRadius: "50%", border: "3px solid #DDE2EC", borderTopColor: "#2857C4" }} />
            Reading your resume like an ATS…
          </span>
          {LABELS.map((l, i) => {
            const done = i < c.scanStep;
            return (
              <div key={l} style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 15, color: done ? "#0E1B3D" : "#9AA6BF", transition: "color .3s" }}>
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 8,
                    background: done ? "#38BDB1" : "#DDE2EC",
                    color: "#FFFFFF",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "background .3s",
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </span>
                {l}
              </div>
            );
          })}
        </div>
      )}

      {c.phase === "done" && c.report && <Results report={c.report} onReset={c.reset} onLead={c.openLead} />}
      <LeadDialog open={c.lead.open} pick={c.lead.pick} report={c.report} onClose={c.closeLead} onUnlocked={c.unlock} />
    </div>
  );
}

const col = (v: number) => (v >= 75 ? "#38BDB1" : v >= 60 ? "#2857C4" : "#E0A33B");
const fixTone: Record<AtsFix["s"], { bg: string; fg: string; label: string }> = {
  critical: { bg: "#FDECEC", fg: "#B42318", label: "Fix first" },
  warn: { bg: "#FFF6E5", fg: "#6B4E0F", label: "Improve" },
  good: { bg: "#E6F6F4", fg: "#17766E", label: "Strength" },
};
const subhead = { margin: 0, font: "600 16px var(--font-body)", color: "#0E1B3D" } as const;

/** Results view, built from the server's report. The ring and bars animate in from empty. */
function Results({ report, onReset, onLead }: { report: AtsReport; onReset: () => void; onLead: (pick: LeadPick) => void }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  const sc = Math.max(0, Math.min(100, Math.round(report.score)));
  const ringOff = shown ? (364.4 * (1 - sc / 100)).toFixed(1) : "364.4";
  const isMatch = report.mode === "match";
  const context = isMatch
    ? "Scored against " + (report.role || "your target role") + (report.company ? " at " + report.company : "") + "."
    : "General ATS check against recognized skills.";
  const kwTotal = report.kwTotal ?? report.kw.length;
  const matched = report.matchedCount ?? report.kw.filter((k) => k.has).length;
  const locked = report.unlocked ? null : report.locked;
  const lockedItems = locked
    ? [
        locked.keywords ? `${locked.keywords} more keyword${locked.keywords === 1 ? "" : "s"}` : "",
        locked.bullets ? `${locked.bullets} more bullet audit${locked.bullets === 1 ? "" : "s"}` : "",
        locked.planSteps ? `${locked.planSteps} more action step${locked.planSteps === 1 ? "" : "s"}` : "",
      ].filter(Boolean)
    : [];

  return (
    <div className="vin" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ position: "relative", width: 132, height: 132, flex: "none" }}>
          <svg width="132" height="132" viewBox="0 0 132 132" aria-hidden="true" style={{ transform: "rotate(-90deg)" }}>
            <circle cx="66" cy="66" r="58" fill="none" stroke="#E7ECF5" strokeWidth="12" />
            <circle
              cx="66"
              cy="66"
              r="58"
              fill="none"
              stroke="#2857C4"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray="364.4"
              strokeDashoffset={ringOff}
              style={{ transition: "stroke-dashoffset 1.4s cubic-bezier(.2,.8,.2,1)" }}
            />
          </svg>
          <span style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <span style={{ font: "600 38px/1 var(--font-display)" }}>{sc}</span>
            <span style={{ fontSize: 12, color: "#4A5675" }}>out of 100</span>
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: "1 1 220px" }}>
          <span style={{ font: "600 22px var(--font-display)" }}>{report.band}</span>
          <span style={{ fontSize: 15, lineHeight: 1.5, color: "#4A5675" }}>{report.message}</span>
          <span style={{ fontSize: 13, color: "#4A5675" }}>
            {context}
            {report.reportId ? ` Report ${report.reportId}.` : ""}
          </span>
        </div>
      </div>

      <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12 }}>
        {report.cats.map((cat) => {
          const v = Math.max(0, Math.min(100, Math.round(cat.v)));
          return (
            <li key={cat.k} style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 14 }}>
              <span style={{ display: "grid", gridTemplateColumns: "minmax(0,170px) 1fr 36px", gap: 12, alignItems: "center" }}>
                <span>{cat.label}</span>
                <span style={{ height: 8, borderRadius: 8, background: "#EEF1F6", overflow: "hidden" }}>
                  <span
                    style={{
                      display: "block",
                      height: "100%",
                      width: shown ? v + "%" : "0%",
                      borderRadius: 8,
                      background: col(v),
                      transition: "width 1.2s cubic-bezier(.2,.8,.2,1)",
                    }}
                  />
                </span>
                <span style={{ fontWeight: 600, textAlign: "right" }}>{v}</span>
              </span>
              {cat.note && <span style={{ fontSize: 12, color: "#4A5675" }}>{cat.note}</span>}
            </li>
          );
        })}
      </ul>

      {report.fixes.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h3 style={subhead}>Your action plan</h3>
          <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 10 }}>
            {report.fixes.map((fx) => {
              const tone = fixTone[fx.s] ?? fixTone.warn;
              return (
                <li key={fx.t} style={{ display: "flex", flexDirection: "column", gap: 4, padding: "12px 14px", borderRadius: 14, background: "#F6F8FB" }}>
                  <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <span style={{ padding: "2px 8px", borderRadius: 999, background: tone.bg, color: tone.fg, font: "600 11px var(--font-body)" }}>{tone.label}</span>
                    <strong style={{ fontSize: 14 }}>{fx.t}</strong>
                  </span>
                  <span style={{ fontSize: 13, lineHeight: 1.5, color: "#4A5675" }}>{fx.d}</span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {report.kw.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h3 style={subhead}>{isMatch ? `Job keywords · ${matched} of ${kwTotal} found` : `Recognized skills · ${matched}`}</h3>
          <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexWrap: "wrap", gap: 8 }}>
            {report.kw.map((k) => (
              <li
                key={k.term}
                style={{
                  padding: "4px 10px",
                  borderRadius: 999,
                  fontSize: 13,
                  border: `1px solid ${k.has ? "#BFE6E1" : "#F3C7C3"}`,
                  background: k.has ? "#EEFAF8" : "#FDF1F0",
                  color: k.has ? "#17766E" : "#B42318",
                }}
              >
                <span aria-hidden="true">{k.has ? "✓ " : "✗ "}</span>
                {k.term}
                <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>{k.has ? " (found)" : " (missing)"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {report.bullets.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h3 style={subhead}>Bullet impact audit</h3>
          <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 }}>
            {report.bullets.map((b, i) => (
              <li key={i} style={{ padding: "10px 12px", borderRadius: 12, border: "1px solid #DDE2EC", fontSize: 13, lineHeight: 1.5 }}>
                <span style={{ display: "block", color: "#0E1B3D" }}>{b.text}</span>
                <span style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                  <Badge tone={b.num ? "success" : "warning"}>{b.num ? "Has a metric" : "Add a number"}</Badge>
                  <Badge tone={b.verb ? "success" : "warning"}>{b.verb ? "Strong verb" : "Lead with an action verb"}</Badge>
                  {b.weak && <Badge tone="danger">{`Replace “${b.weak}”`}</Badge>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {lockedItems.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: 16, borderRadius: 16, background: "#EEF3FC" }}>
          <span style={{ fontSize: 14, color: "#0E1B3D" }}>
            Your full report has <strong>{lockedItems.join(", ")}</strong>.
          </span>
          <button type="button" className="btn btn-p btn-md" onClick={() => onLead(null)} style={{ alignSelf: "flex-start" }}>
            Unlock my full report, free
          </button>
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <button type="button" className="btn btn-p btn-md" onClick={() => onLead("revamp")}>
          Book my resume revamp
        </button>
        <button type="button" className="btn btn-o btn-md" onClick={onReset}>
          Check another resume
        </button>
      </div>
    </div>
  );
}

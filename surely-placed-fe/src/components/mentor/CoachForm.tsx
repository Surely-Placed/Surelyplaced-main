"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Button, Select } from "@/components/ds";
import { Breadcrumb } from "@/components/site/legal";
import { isValidEmail, normalizeWhatsApp } from "@/lib/bookCall";
import { fetchCoachCohorts, fetchCoachDomains, submitCoachApplication, type Option } from "@/lib/coachForm";
import { routes } from "@/lib/site";
import { MentorBookend } from "./Bookend";
import { mentorCriteria } from "./data";
import { IcCheck, IcFile, IcUpload } from "./icons";
import "@/app/styles/mentor.css";

type Fields = {
  name: string;
  email: string;
  phone: string;
  working: "Yes" | "No";
  role: string;
  company: string;
  years: string;
  wemail: string;
  linkedin: string;
  domain: string;
  cohort: string;
};
type Key = Exclude<keyof Fields, "working">;

const empty: Fields = { name: "", email: "", phone: "", working: "Yes", role: "", company: "", years: "", wemail: "", linkedin: "", domain: "", cohort: "" };
const STEPS = ["Personal Info", "Professional Background", "Resume Upload"];
const withScheme = (url: string) => (/^https?:\/\//i.test(url.trim()) ? url.trim() : "https://" + url.trim());
const isUrl = (url: string) => {
  try {
    return !!new URL(withScheme(url)).hostname.includes(".");
  } catch {
    return false;
  }
};

const invalidText: Partial<Record<Key, string>> = {
  email: "Enter a valid email address",
  wemail: "Enter a valid email address",
  phone: "Include your country code, e.g. +1 555 000 0000",
  years: "Enter your years of experience as a number",
  linkedin: "Enter a valid link, e.g. linkedin.com/in/your-name",
};

const fmtSize = (b: number) => (b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");

/** /coach-form: 3-step mentor application (personal info, background, resume upload), sent to the main API's `/become-coach/`. */
export function CoachForm() {
  const [step, setStep] = useState(0);
  const [bad, setBad] = useState<Key[]>([]);
  const [f, setFields] = useState<Fields>(empty);
  const [cvFile, setCvFile] = useState<{ file: File; name: string; size: string } | null>(null);
  const [cvErr, setCvErr] = useState("");
  const [cvOver, setCvOver] = useState(false);
  const [domainOpts, setDomainOpts] = useState<Option[]>([]);
  const [cohortOpts, setCohortOpts] = useState<Option[]>([]);
  const [optsErr, setOptsErr] = useState(false);
  const [sending, setSending] = useState(false);
  const [submitErr, setSubmitErr] = useState("");
  const inFlight = useRef(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchCoachDomains(), fetchCoachCohorts()])
      .then(([domains, cohorts]) => {
        if (cancelled) return;
        setDomainOpts(domains);
        setCohortOpts(cohorts);
      })
      .catch(() => {
        if (!cancelled) setOptsErr(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setF = <K extends keyof Fields>(k: K, v: Fields[K]) => setFields((cur) => ({ ...cur, [k]: v }));

  const invalid = (k: Key) => {
    const v = String(f[k] || "").trim();
    if (!v) return true;
    if (k === "email" || k === "wemail") return !isValidEmail(v);
    if (k === "phone") return !normalizeWhatsApp(v);
    if (k === "years") return !/^\d{1,2}/.test(v);
    if (k === "linkedin") return !isUrl(v);
    return false;
  };
  const check = (keys: Key[]) => {
    const b = keys.filter(invalid);
    setBad(b);
    return b.length === 0;
  };

  const submit = async () => {
    if (inFlight.current) return;
    if (!cvFile) {
      setCvErr("Please enter this field");
      return;
    }
    const mobile = normalizeWhatsApp(f.phone);
    if (!mobile) return;
    setSubmitErr("");
    inFlight.current = true;
    setSending(true);
    try {
      await submitCoachApplication({
        name: f.name,
        personalEmail: f.email,
        mobile: mobile.slice(1),
        isCurrentlyWorking: f.working === "Yes",
        currentRole: f.role,
        company: f.company,
        yearsExperience: parseInt(f.years, 10),
        workEmail: f.wemail,
        linkedinUrl: withScheme(f.linkedin),
        interests: [f.domain],
        preferredCohorts: [f.cohort],
        cv: cvFile.file,
      });
      setStep(3);
    } catch (err) {
      setSubmitErr(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };

  const takeFile = (file: File | null | undefined) => {
    if (!file) return;
    if (!/\.(pdf|docx?|DOCX?|PDF)$/.test(file.name)) {
      setCvErr("Unsupported file format. Please upload a PDF, DOC, or DOCX file.");
      setCvFile(null);
      return;
    }
    if (file.size > 10 * 1048576) {
      setCvErr("PDF file size no more than 10MB");
      setCvFile(null);
      return;
    }
    setCvErr("");
    setCvFile({ file, name: file.name, size: fmtSize(file.size) });
  };

  const back = () => {
    setStep((s) => Math.max(0, s - 1));
    setBad([]);
  };

  const field = (k: Key, label: string, type: string, placeholder: string) => {
    const b = bad.includes(k);
    return (
      <label className="fld">
        <span>{label}</span>
        <input
          className={`fin ${b ? "err" : ""}`}
          type={type}
          placeholder={placeholder}
          value={f[k]}
          onChange={(e) => setF(k, e.target.value)}
          aria-invalid={b ? "true" : "false"}
        />
        {b && (
          <span className="ferr" role="alert">
            {String(f[k] || "").trim() ? invalidText[k] || "Please check this field" : "Please enter this field"}
          </span>
        )}
      </label>
    );
  };

  return (
    <>
      <section style={{ padding: "clamp(48px, 6vw, 88px) 0 clamp(64px, 7vw, 104px)" }}>
        <div className="wrap" style={{ display: "flex", flexDirection: "column", gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 760 }}>
            <Breadcrumb
              items={[
                { href: routes.home, label: "Home" },
                { href: routes.becomeMentor, label: "Become a Mentor" },
              ]}
              current="Mentor Application Form"
            />
            <h1 className="h1">Become a Mentor</h1>
            <p className="lead">
              We’re looking for experienced leaders for career mentorship. Share your details, experience, and interests to join our elite community of
              career coaches.
            </p>
          </div>
          <div className="mt-cfgrid">
            <div className="card" style={{ padding: "clamp(24px, 3.4vw, 48px)", display: "flex", flexDirection: "column", gap: 28 }}>
              <ol
                aria-label="Application steps"
                style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}
              >
                {STEPS.map((l, i) => {
                  const on = i <= step;
                  return (
                    <li key={l} aria-current={step === i ? "step" : "false"} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      <span style={{ height: 4, borderRadius: 4, background: on ? "#2857C4" : "#DDE2EC", transition: "background .4s" }} />
                      <span style={{ display: "flex", alignItems: "center", gap: 8, font: "600 14px var(--font-body)", color: on ? "#0E1B3D" : "#4A5675" }}>
                        <span
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: "50%",
                            background: on ? "#2857C4" : "#C9D1E0",
                            color: "#FFFFFF",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 12,
                          }}
                        >
                          {i + 1}
                        </span>
                        {l}
                      </span>
                    </li>
                  );
                })}
              </ol>

              {step === 0 && (
                <div className="vin" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                  <h2 className="h3" style={{ fontSize: 26 }}>
                    Tell Us About You 👋
                  </h2>
                  {field("name", "Name *", "text", "John Doe")}
                  {field("email", "Email Address *", "email", "k.p.allen@aol.com")}
                  {field("phone", "Phone Number (with country code) *", "tel", "+1 555 000 0000")}
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <Button variant="primary" size="lg" onClick={() => check(["name", "email", "phone"]) && setStep(1)}>
                      Next
                    </Button>
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="vin" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                  <h2 className="h3" style={{ fontSize: 26 }}>
                    Professional Background 🚀
                  </h2>
                  <p className="p" style={{ fontSize: 15 }}>
                    If you’re not currently employed, please provide the details of your most recent job.
                  </p>
                  <fieldset style={{ border: 0, margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
                    <legend style={{ fontSize: "var(--text-sm)", fontWeight: 500, color: "var(--text-secondary)", marginBottom: 8 }}>Are you currently working? *</legend>
                    <div style={{ display: "flex", gap: 10 }}>
                      {(["Yes", "No"] as const).map((l) => (
                        <button key={l} type="button" role="radio" aria-checked={f.working === l} className={`chip ${f.working === l ? "on" : ""}`} onClick={() => setF("working", l)}>
                          {l}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 16 }}>
                    {field("role", "Role *", "text", "Role")}
                    {field("company", "Company *", "text", "Company")}
                    {field("years", "Years of Experience *", "text", "2")}
                  </div>
                  {field("wemail", "Current work email (or your most recent one if you’re not working now) *", "email", "Enter Email")}
                  {field("linkedin", "LinkedIn Profile / Portfolio Link *", "url", "linkedin.com/in/your-name")}
                  <Select
                    label="Domain Expertise (Tech, Design, Management, Aptitude, Communication, etc.) *"
                    placeholder={domainOpts.length ? "Select" : optsErr ? "Unavailable" : "Loading…"}
                    value={f.domain}
                    disabled={!domainOpts.length}
                    onChange={(e: ChangeEvent<HTMLSelectElement>) => setF("domain", e.target.value)}
                    options={domainOpts}
                    error={bad.includes("domain") ? "Please choose your domain" : ""}
                  />
                  <Select
                    label="Preferred Cohorts to Coach *"
                    placeholder={cohortOpts.length ? "Select" : optsErr ? "Unavailable" : "Loading…"}
                    value={f.cohort}
                    disabled={!cohortOpts.length}
                    onChange={(e: ChangeEvent<HTMLSelectElement>) => setF("cohort", e.target.value)}
                    options={cohortOpts}
                    error={bad.includes("cohort") ? "Please choose a cohort" : ""}
                  />
                  {optsErr && (
                    <span className="ferr" role="alert">
                      We couldn’t load the domain and cohort options. Please refresh the page or try again later.
                    </span>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                    <Button variant="outline" size="lg" onClick={back}>
                      Back
                    </Button>
                    <Button variant="primary" size="lg" onClick={() => check(["role", "company", "years", "wemail", "linkedin", "domain", "cohort"]) && setStep(2)}>
                      Next
                    </Button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="vin" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                  <h2 className="h3" style={{ fontSize: 26 }}>
                    Upload Your Resume
                  </h2>
                  <label
                    onDragOver={(e: DragEvent<HTMLLabelElement>) => {
                      e.preventDefault();
                      if (!cvOver) setCvOver(true);
                    }}
                    onDragLeave={() => setCvOver(false)}
                    onDrop={(e: DragEvent<HTMLLabelElement>) => {
                      e.preventDefault();
                      setCvOver(false);
                      takeFile(e.dataTransfer?.files?.[0]);
                    }}
                    style={{
                      position: "relative",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 12,
                      padding: "40px 24px",
                      borderRadius: 24,
                      border: `2px dashed ${cvOver ? "#2857C4" : "#C9D1E0"}`,
                      background: cvOver ? "#EEF3FC" : "#F6F8FB",
                      textAlign: "center",
                      cursor: "pointer",
                      transition: "background .2s, border-color .2s",
                    }}
                  >
                    <span
                      style={{
                        width: 56,
                        height: 56,
                        borderRadius: 18,
                        background: "#EEF3FC",
                        color: "#2857C4",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <IcUpload />
                    </span>
                    <span style={{ font: "600 17px var(--font-body)" }}>Upload Resume / CV *</span>
                    <span style={{ fontSize: 14, color: "#4A5675" }}>PDF, DOC or DOCX · PDF file size no more than 10MB</span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={(e) => {
                        takeFile(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                      style={{ position: "absolute", width: 1, height: 1, opacity: 0, overflow: "hidden" }}
                    />
                  </label>
                  {cvFile && (
                    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", borderRadius: 16, background: "#F6F8FB" }}>
                      <span style={{ color: "#2857C4" }}>
                        <IcFile />
                      </span>
                      <span style={{ flex: 1, fontSize: 15 }}>
                        <strong>{cvFile.name}</strong> · {cvFile.size}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCvFile(null);
                          setCvErr("");
                        }}
                        style={{ border: 0, background: "none", color: "#2857C4", font: "600 14px var(--font-body)", cursor: "pointer", minHeight: 44 }}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                  {cvErr && (
                    <span className="ferr" role="alert">
                      {cvErr}
                    </span>
                  )}
                  {submitErr && (
                    <span className="ferr" role="alert">
                      {submitErr}
                    </span>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                    <Button variant="outline" size="lg" onClick={back} disabled={sending}>
                      Back
                    </Button>
                    <Button variant="primary" size="lg" disabled={sending} onClick={() => void submit()}>
                      {sending ? "Submitting…" : "Submit"}
                    </Button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="vin" role="status" style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 16, padding: "24px 0" }}>
                  <span
                    style={{
                      width: 84,
                      height: 84,
                      borderRadius: "50%",
                      background: "#E6F6F4",
                      color: "#17766E",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <IcCheck size={40} width={2.6} />
                  </span>
                  <h2 className="h2" style={{ fontSize: 34 }}>
                    You’re One Step Closer!
                  </h2>
                  <Link className="btn btn-p btn-lg" href={routes.home}>
                    Go to Homepage
                  </Link>
                </div>
              )}
            </div>
            <aside
              style={{
                position: "sticky",
                top: 104,
                borderRadius: 30,
                background: "#0E1B3D",
                color: "#FFFFFF",
                padding: 32,
                display: "flex",
                flexDirection: "column",
                gap: 20,
                overflow: "hidden",
              }}
            >
              <span style={{ font: "600 22px var(--font-display)" }}>Who We Look For?</span>
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 14 }}>
                {mentorCriteria.map((t) => (
                  <li key={t} style={{ display: "flex", gap: 12, alignItems: "flex-start", fontSize: 16, lineHeight: 1.55, color: "#D6DDEB" }}>
                    <span style={{ flex: "none", color: "#9FE3DC", marginTop: 3 }}>
                      <IcCheck />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </div>
      </section>
      <MentorBookend applyHref="#top" />
    </>
  );
}

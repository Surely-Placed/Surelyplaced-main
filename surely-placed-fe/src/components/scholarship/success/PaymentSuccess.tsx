"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import "@/app/styles/sch-success.css";
import { contact, routes } from "@/lib/site";
import { fees, inr, schConfig, schRoutes } from "@/lib/scholarship/config";
import { createScholarshipAccount } from "@/lib/scholarship/account";
import { useScrollFrame } from "@/components/site/hooks";
import { ArrowIcon, Icon, Lockup, Tbc } from "../ui";
import { SchFooter } from "../SchFooter";

export type ScholarshipApplicant = { firstName: string; email: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const confetti = ["#2857C4", "#38BDB1", "#8B5CF6", "#0E1B3D", "#38BDB1", "#2857C4", "#8B5CF6", "#38BDB1", "#2857C4", "#8B5CF6", "#0E1B3D", "#38BDB1"];

const rulesOf = (p: string) => ({ len: p.length >= 8, num: /\d/.test(p), sym: /[^A-Za-z0-9\s]/.test(p) });

const Check = ({ size = 16, stroke = 2.2 }: { size?: number; stroke?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6L9 17l-5-5" />
  </svg>
);
const Ring = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <circle cx="12" cy="12" r="7" />
  </svg>
);
const Download = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4v11M7 10l5 5 5-5" />
    <path d="M4 18v1a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1" />
  </svg>
);

const inlineLink: CSSProperties = { minHeight: 0, display: "inline" };

export function PaymentSuccess({ token, applicant }: { token: string; applicant: ScholarshipApplicant | null }) {
  const [email, setEmail] = useState(applicant?.email ?? "");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [terms, setTerms] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [tEmail, setTEmail] = useState(false);
  const [tPw, setTPw] = useState(false);
  const [tPw2, setTPw2] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");
  const [formError, setFormError] = useState<"none" | "generic" | "exists" | "invalid">("none");
  const [toast, setToast] = useState("");
  const toastT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [scrolled, setScrolled] = useState(false);
  // The design's header is transparent here; reuse the landing's glass-on-scroll so content never runs under the logo.
  useScrollFrame((y) => setScrolled(y > 8));

  useEffect(() => {
    return () => clearTimeout(toastT.current);
  }, []);

  const r = rulesOf(pw);
  const n = (r.len ? 1 : 0) + (r.num ? 1 : 0) + (r.sym ? 1 : 0);
  const off = "#E3E7EF";
  const col = n >= 3 ? "#17766E" : n === 2 ? "#2857C4" : "#C9353B";
  const seg = {
    a: pw ? col : off,
    b: n >= 2 ? col : off,
    c: n >= 3 ? col : off,
    label: !pw ? "" : n >= 3 ? "Strong" : n === 2 ? "Fair" : "Weak",
  };
  const emailOk = EMAIL_PATTERN.test(email.trim());
  const emailErr = (submitted || tEmail) && !emailOk ? "Enter a valid email address." : "";
  const pwOk = pw.length >= 8;
  const pwErr = (submitted || tPw) && !pwOk;
  let pw2Err = "";
  if ((submitted || tPw2) && pw2 && pw2 !== pw) pw2Err = "Passwords don't match.";
  else if (submitted && !pw2) pw2Err = "Confirm your password.";
  const pw2Ok = !!pw2 && pw2 === pw && pwOk && !pw2Err;
  const termsErr = submitted && !terms;

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    setSubmitted(true);
    setFormError("none");
    if (!emailOk || !pwOk || pw2 !== pw || !terms || status !== "idle" || !applicant) return;
    setStatus("loading");
    const result = await createScholarshipAccount({ token, email: email.trim(), password: pw });
    if (result === "created") {
      setStatus("done");
      return;
    }
    setStatus("idle");
    if (result === "exists") setFormError("exists");
    else if (result === "invalid") setFormError("invalid");
    else setFormError("generic");
  }

  function invoice() {
    setToast("Your invoice downloads here in the live product.");
    clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToast(""), 2600);
  }

  const pwType = show ? "text" : "password";

  if (!applicant || formError === "invalid") {
    return (
      <div className="sch lw" style={{ minHeight: "100vh", overflowX: "clip", position: "relative" }}>
        <a className="sr" href="#main">Skip to content</a>
        <header className={`hdr ${scrolled ? "sc" : ""}`}>
          <div className="wrap" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24, minHeight: 76 }}>
            <Lockup href={schRoutes.landing} />
            <a className="navl hide-sm" href={`mailto:${contact.email}`}>Need help? {contact.email}</a>
          </div>
        </header>
        <main id="main">
          <div className="wrap" style={{ padding: "72px 0 96px", maxWidth: 640 }}>
            <h1 className="h2">This payment link is missing or has expired.</h1>
            <p className="lead" style={{ marginTop: 16 }}>
              <Link className="tlink" href={routes.dubai}>Return to the Dubai programme</Link>
            </p>
          </div>
        </main>
        <SchFooter />
      </div>
    );
  }

  return (
    <div className="sch lw" style={{ minHeight: "100vh", overflowX: "clip", position: "relative" }}>
      <a className="sr" href="#main">Skip to content</a>
      <header className={`hdr ${scrolled ? "sc" : ""}`}>
        <div className="wrap" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24, minHeight: 76 }}>
          <Lockup href={schRoutes.landing} />
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <a className="navl hide-sm" href={`mailto:${contact.email}`}>Need help? {contact.email}</a>
            <a className="navl only-sm" href={`mailto:${contact.email}`} aria-label={`Email ${contact.email} for help`}><Icon name="help" size={22} /></a>
          </div>
        </div>
      </header>

      <main id="main">
        <div className="wrap">
          <section className="succ" aria-labelledby="h1">
            <div className="burst" aria-hidden="true">
              <span className="halo" />
              <span className="orb" />
              {confetti.map((c, i) => (
                <i key={i} className="cf" style={{ background: c, ["--a" as string]: `${i * 30}deg`, ["--d" as string]: `${i % 2 ? 58 : 70}px` }} />
              ))}
              <svg className="ck" width="76" height="76" viewBox="0 0 64 64" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="32" cy="32" r="29" stroke="rgba(255,255,255,.6)" strokeWidth="2" />
                <path d="M20 33l8 8 16-17" />
              </svg>
            </div>
            <h1 id="h1" className="h1" style={{ fontSize: "clamp(34px, 4.4vw, 56px)", maxWidth: 820 }}>
              Payment received. You&apos;re in, {applicant.firstName}.
            </h1>
            <p className="lead" style={{ maxWidth: 620 }}>Your scholarship assessment is booked. Create your login to open your dashboard and start.</p>
          </section>

          <div className="sgrid">
            <section className="card" aria-labelledby="rc-h" style={{ padding: "clamp(22px, 3vw, 36px)", display: "flex", flexDirection: "column", gap: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <h2 id="rc-h" className="h3">Receipt</h2>
                <span className="pill-st" style={{ background: "rgba(56,189,177,.14)", color: "#0F766E" }}><Check size={14} stroke={2.4} /> Paid</span>
              </div>
              <div>
                <div className="rrow"><span>Order ID</span><b className="mono" style={{ fontSize: 15 }}>—</b></div>
                <div className="rrow"><span>Date</span><b>—</b></div>
                <div className="rrow"><span>Billed to</span><b style={{ overflowWrap: "anywhere" }}>{email}</b></div>
                <div className="rrow"><span>Scholarship assessment</span><b>{inr(fees.assessment)}</b></div>
                <div className="rrow"><span>GST at 18%</span><b>{inr(fees.gst)}</b></div>
                <div className="rrow" style={{ fontSize: 18 }}>
                  <span style={{ color: "#0E1B3D", fontWeight: 600 }}>Total paid</span>
                  <b style={{ fontFamily: "var(--font-poppins), sans-serif" }}>{inr(fees.total)}</b>
                </div>
                <div className="rrow"><span>GSTIN</span><b><Tbc value={schConfig.gstin} label="GSTIN" /></b></div>
              </div>
              <button type="button" className="pb pb-ghost" onClick={invoice} style={{ alignSelf: "flex-start" }}><Download /> Download invoice</button>
              <p className="info">
                <span style={{ flex: "none", color: "#2857C4" }}><Icon name="mail" size={20} /></span>
                <span>A copy of this receipt and your GST invoice has been emailed to {email}.</span>
              </p>
            </section>

            <section className="card formc" aria-labelledby="cl-h" style={{ padding: "clamp(22px, 3vw, 40px)" }}>
              <form onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: 22 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <h2 id="cl-h" className="h2" style={{ fontSize: "clamp(26px, 2.6vw, 34px)" }}>Create your login</h2>
                  <p className="p">You&apos;ll use this to sign in before every round.</p>
                </div>

                {formError === "exists" && (
                  <div className="alert" role="alert">
                    <span style={{ flex: "none" }}><Icon name="mail" size={20} /></span>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
                      <b>An account with this email already exists.</b>
                      <Link className="tlink" href={schRoutes.login} style={{ minHeight: 36, color: "#8A1C1F" }}>Log in</Link>
                    </div>
                  </div>
                )}
                {formError === "generic" && (
                  <div className="alert" role="alert">
                    <span style={{ flex: "none" }}><Icon name="wifi" size={20} /></span>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
                      <b>We couldn&apos;t create your login.</b>
                      <span>Check your connection and try again.</span>
                      <button type="button" className="tlink" style={{ minHeight: 36, padding: 0, border: 0, background: "none", color: "#8A1C1F", cursor: "pointer", font: "inherit", fontWeight: 600, textDecoration: "underline" }} onClick={() => submit()}>
                        Try again
                      </button>
                    </div>
                  </div>
                )}

                <label className="fld" htmlFor="uid">
                  <span>Email</span>
                  <div style={{ position: "relative" }}>
                    <span aria-hidden="true" style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "#4A5675", display: "flex" }}><Icon name="mail" size={18} /></span>
                    <input
                      id="uid"
                      className={`inp ${emailErr ? "err" : ""}`}
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => setTEmail(true)}
                      aria-invalid={!!emailErr}
                      aria-describedby={emailErr ? "uid-err" : "uid-h"}
                      style={{ paddingLeft: 42 }}
                    />
                  </div>
                  {emailErr && <p id="uid-err" className="ferr" role="alert">{emailErr}</p>}
                </label>
                <p id="uid-h" style={{ display: "flex", gap: 8, alignItems: "center", marginTop: -14, fontSize: 14, color: "#4A5675" }}>
                  <Icon name="lock" size={16} /> This email is your user ID. You can change it before creating the login.
                </p>

                <div className="fld">
                  <label htmlFor="pw" style={{ fontSize: 14, fontWeight: 600 }}>Password</label>
                  <div className="pwwrap">
                    <input
                      id="pw"
                      className={`inp ${pwErr ? "err" : ""}`}
                      type={pwType}
                      autoComplete="new-password"
                      value={pw}
                      onChange={(e) => { setPw(e.target.value); }}
                      onBlur={() => pw && setTPw(true)}
                      aria-invalid={pwErr}
                      aria-describedby={pwErr ? "pw-rules pw-err" : "pw-rules"}
                    />
                    <button type="button" className="eye" aria-label="Show password" aria-pressed={show} onClick={() => setShow((v) => !v)}>
                      {show ? (
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M3 3l18 18" />
                          <path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.7 8.5 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.5 4.5-1.2" />
                          <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
                        </svg>
                      ) : (
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 4 }}>
                    <div className="seg" style={{ flex: 1 }} aria-hidden="true">
                      <i style={{ background: seg.a }} /><i style={{ background: seg.b }} /><i style={{ background: seg.c }} />
                    </div>
                    <span aria-live="polite" style={{ minWidth: 56, textAlign: "right", fontSize: 14, fontWeight: 600, color: col }}>{seg.label}</span>
                  </div>
                  <div id="pw-rules" style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px" }}>
                    {([["len", "8+ characters"], ["num", "1 number"], ["sym", "1 symbol"]] as const).map(([k, label]) => (
                      <span key={k} className={`rule ${r[k] ? "met" : ""}`}>{r[k] ? <Check /> : <Ring />}{label}</span>
                    ))}
                  </div>
                  {pwErr && <p id="pw-err" className="ferr" role="alert">Use at least 8 characters.</p>}
                </div>

                <div className="fld">
                  <label htmlFor="pw2" style={{ fontSize: 14, fontWeight: 600 }}>Confirm password</label>
                  <div className="pwwrap">
                    <input
                      id="pw2"
                      className={`inp ${pw2Err ? "err" : ""}`}
                      type={pwType}
                      autoComplete="new-password"
                      value={pw2}
                      onChange={(e) => setPw2(e.target.value)}
                      onBlur={() => pw2 && setTPw2(true)}
                      aria-invalid={!!pw2Err}
                      aria-describedby={pw2Err ? "pw2-err" : undefined}
                    />
                  </div>
                  {pw2Err && <p id="pw2-err" className="ferr" role="alert">{pw2Err}</p>}
                  {pw2Ok && <p className="ok" style={{ fontSize: 14, fontWeight: 500, display: "flex", gap: 6, alignItems: "center" }}><Check stroke={2} /> Passwords match</p>}
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label className="cbx">
                    <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} aria-describedby={termsErr ? "terms-err" : undefined} aria-invalid={termsErr} />
                    <span>
                      I agree to the <Link className="tlink" style={inlineLink} href={routes.terms}>Terms of Service</Link> and{" "}
                      <Link className="tlink" style={inlineLink} href={routes.privacy}>Privacy Policy</Link>.
                    </span>
                  </label>
                  {termsErr && <p id="terms-err" className="ferr" role="alert" style={{ paddingLeft: 34 }}>Please accept the terms to continue.</p>}
                </div>

                {schConfig.emailVerificationRequired !== false && (
                  <p className="info">
                    <span style={{ flex: "none", color: "#2857C4" }}><Icon name="mail" size={20} /></span>
                    <span>
                      We&apos;ll send a verification link to {email}.{" "}
                      <Tbc value={schConfig.emailVerificationRequired === null ? null : ""} label="confirm if verification is required" />
                    </span>
                  </p>
                )}

                {status === "idle" && (
                  <button type="submit" className="pb pb-blue" style={{ width: "100%", minHeight: 56, fontSize: 17 }}>
                    Create login &amp; continue <ArrowIcon />
                  </button>
                )}
                {status === "loading" && (
                  <button type="button" className="pb pb-blue" disabled aria-busy="true" style={{ width: "100%", minHeight: 56, fontSize: 17 }}>
                    <span className="spin" aria-hidden="true" />
                    Creating your login…
                  </button>
                )}
                {status === "done" && (
                  <div role="status" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div className="pb" style={{ width: "100%", minHeight: 56, fontSize: 17, background: "#17766E", color: "#FFFFFF" }}>
                      <Check size={20} stroke={2.4} /> Your account is ready.
                    </div>
                    <Link className="pb pb-blue" href={schRoutes.login} style={{ width: "100%", minHeight: 56, fontSize: 17 }}>
                      Log in to Surely Placed <ArrowIcon />
                    </Link>
                  </div>
                )}
                <p style={{ textAlign: "center", fontSize: 15, color: "#4A5675" }}>
                  Already created your login? <Link className="tlink" style={inlineLink} href={schRoutes.login}>Log in</Link>
                </p>
              </form>
            </section>
          </div>
        </div>
      </main>

      <SchFooter />

      {toast && (
        <div className="toast" role="status">
          <Download size={18} /> {toast}
        </div>
      )}
    </div>
  );
}

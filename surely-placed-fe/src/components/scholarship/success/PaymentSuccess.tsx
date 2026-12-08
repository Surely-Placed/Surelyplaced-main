"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import "@/app/styles/sch-success.css";
import { Dialog } from "@/components/ds";
import { contact, routes } from "@/lib/site";
import { inrExact, schConfig, schRoutes } from "@/lib/scholarship/config";
import type { AssessmentPrice } from "@/components/scholarship/landing/data";
import {
  accountEmailOk,
  accountPhoneOk,
  loginCustomerAccount,
  signupCustomerAccount,
  type AccountPrefill,
} from "@/lib/customerAccounts";
import { openPrepnTest, type PrepnHandoffResult } from "@/lib/prepnTests";
import { useScrollFrame } from "@/components/site/hooks";
import { ArrowIcon, Icon, Lockup, Tbc } from "../ui";
import { SchFooter } from "../SchFooter";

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
const textButton: CSSProperties = {
  minHeight: 36,
  padding: 0,
  border: 0,
  background: "none",
  color: "#8A1C1F",
  cursor: "pointer",
  font: "inherit",
  fontWeight: 600,
  textDecoration: "underline",
};

type Mode = "create" | "login";
type FormError = "none" | "generic" | "exists" | "credentials";
type HandoffError = Extract<PrepnHandoffResult, { kind: "failed" }>["reason"] | "none";

const HANDOFF_COPY: Record<Exclude<HandoffError, "none">, string> = {
  payment_pending: "Your account is ready. We're still confirming your payment. Try again in a moment.",
  busy: "Your account is ready. Your test is being set up. Try again in a moment.",
  review: "Your account is ready. We're finishing your test setup by hand and will email you when it's ready.",
  login: "Your sign-in has expired. Log in again to open your test.",
  generic: "Your account is ready, but we couldn't open your test yet. Please try again.",
};

const REGISTERED_NOTICE = "registered";

export function PaymentSuccess({
  token,
  prefill,
  price,
  orderId,
}: {
  token: string;
  prefill: AccountPrefill | null;
  price: Pick<AssessmentPrice, "base" | "gst" | "total"> | null;
  orderId?: string;
}) {
  const [mode, setMode] = useState<Mode>("create");
  const [fullName, setFullName] = useState(prefill?.fullName ?? "");
  const [email, setEmail] = useState(prefill?.email ?? "");
  const [phone, setPhone] = useState(prefill?.phone ?? "");
  const [city, setCity] = useState(prefill?.city ?? "");
  const [role, setRole] = useState(prefill?.role ?? "");
  const [experience, setExperience] = useState(prefill?.experience ?? "");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [terms, setTerms] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [tName, setTName] = useState(false);
  const [tEmail, setTEmail] = useState(false);
  const [tPhone, setTPhone] = useState(false);
  const [tPw, setTPw] = useState(false);
  const [tPw2, setTPw2] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "opening">("idle");
  const [handoffError, setHandoffError] = useState<HandoffError>("none");
  const [formError, setFormError] = useState<FormError>("none");
  const [notice, setNotice] = useState("");
  const [toast, setToast] = useState("");
  const toastT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const busy = useRef(false);
  // Proof of the account email from the last signup or login: the test goes to that email on Prepn.
  const accountProof = useRef("");
  const [scrolled, setScrolled] = useState(false);
  useScrollFrame((y) => setScrolled(y > 8));

  useEffect(() => {
    return () => clearTimeout(toastT.current);
  }, []);

  const creating = mode === "create";
  const showProfile = creating && !!prefill;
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
  const nameOk = fullName.trim().length > 1 && fullName.trim().length <= 255;
  const emailOk = accountEmailOk(email);
  const phoneOk = accountPhoneOk(phone);
  const pwOk = pw.length >= 8 && pw.length <= 128;
  const nameErr = creating && (submitted || tName) && !nameOk ? (fullName.trim().length > 255 ? "Name is too long." : "Enter your full name.") : "";
  const emailErr = (submitted || tEmail) && !emailOk ? "Enter a valid email address." : "";
  const phoneErr = creating && (submitted || tPhone) && !phoneOk ? "Enter a valid WhatsApp number with your country code." : "";
  const pwErr = (submitted || tPw) && !pwOk ? (pw.length > 128 ? "Use 128 characters or fewer." : "Use at least 8 characters.") : "";
  let pw2Err = "";
  if (creating && (submitted || tPw2) && pw2 && pw2 !== pw) pw2Err = "Passwords don't match.";
  else if (creating && submitted && !pw2) pw2Err = "Confirm your password.";
  const pw2Ok = !!pw2 && pw2 === pw && pwOk && !pw2Err;
  const termsErr = creating && submitted && !terms;
  const firstName = (prefill?.fullName || "").trim().split(/\s+/)[0] || "";

  function switchMode(next: Mode) {
    setMode(next);
    setFormError("none");
    setSubmitted(false);
  }

  // After the account exists: the server sets up the paid Prepn test, then the browser goes to Prepn.
  async function openTest() {
    if (!token) {
      setNotice(REGISTERED_NOTICE);
      return;
    }
    busy.current = true;
    setStatus("opening");
    setHandoffError("none");
    const result = await openPrepnTest({ token, orderId, accountProof: accountProof.current });
    if (result.kind === "redirect") {
      window.location.assign(result.url);
      return;
    }
    busy.current = false;
    setStatus("idle");
    if (result.kind === "skipped") setNotice(REGISTERED_NOTICE);
    else if (result.reason === "login") {
      // The proof expired. A fresh login issues a new one; retrying with the old one cannot work.
      accountProof.current = "";
      setMode("login");
      setHandoffError("login");
    } else setHandoffError(result.reason);
  }

  async function retryOpenTest() {
    if (busy.current) return;
    await openTest();
  }

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (busy.current) return;
    if (handoffError !== "none" && handoffError !== "login") return retryOpenTest();
    setSubmitted(true);
    setFormError("none");
    const ready = creating ? nameOk && emailOk && phoneOk && pwOk && pw2 === pw && terms : emailOk && pwOk;
    if (!ready) return;

    busy.current = true;
    setStatus("loading");
    const result = creating
      ? await signupCustomerAccount({
          token,
          fullName,
          email,
          phone,
          password: pw,
          ...(prefill ? { city, role, experience } : {}),
        })
      : await loginCustomerAccount({ email, password: pw });
    busy.current = false;
    setStatus("idle");

    if (result.ok) {
      accountProof.current = result.accountProof;
      setHandoffError("none");
      setPw("");
      setPw2("");
      setSubmitted(false);
      await openTest();
      return;
    }
    if (result.reason === "account_exists") setFormError("exists");
    else if (result.reason === "invalid_credentials") setFormError("credentials");
    else setFormError("generic");
  }

  function invoice() {
    setToast("Your invoice downloads here in the live product.");
    clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToast(""), 2600);
  }

  const pwType = show ? "text" : "password";
  const loading = status !== "idle";
  const opening = status === "opening";
  const baseLabel = price ? inrExact(price.base) : "—";
  const gstLabel = price ? inrExact(price.gst) : "—";
  const totalLabel = price ? inrExact(price.total) : "—";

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
              {firstName ? <>Payment received. You&apos;re in, {firstName}.</> : <>Payment received. You&apos;re in.</>}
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
                <div className="rrow"><span>Order ID</span><b className="mono" style={{ fontSize: 15 }}>{orderId || "—"}</b></div>
                <div className="rrow"><span>Date</span><b>—</b></div>
                <div className="rrow"><span>Billed to</span><b style={{ overflowWrap: "anywhere" }}>{email || "—"}</b></div>
                <div className="rrow"><span>Scholarship assessment</span><b>{baseLabel}</b></div>
                <div className="rrow"><span>GST at 18%</span><b>{gstLabel}</b></div>
                <div className="rrow" style={{ fontSize: 18 }}>
                  <span style={{ color: "#0E1B3D", fontWeight: 600 }}>Total paid</span>
                  <b style={{ fontFamily: "var(--font-poppins), sans-serif" }}>{totalLabel}</b>
                </div>
                <div className="rrow"><span>GSTIN</span><b><Tbc value={schConfig.gstin} label="GSTIN" /></b></div>
              </div>
              <button type="button" className="pb pb-ghost" onClick={invoice} style={{ alignSelf: "flex-start" }}><Download /> Download invoice</button>
              <p className="info">
                <span style={{ flex: "none", color: "#2857C4" }}><Icon name="mail" size={20} /></span>
                <span>A copy of this receipt and your GST invoice has been emailed to {email || "you"}.</span>
              </p>
            </section>

            <section className="card formc" aria-labelledby="cl-h" style={{ padding: "clamp(22px, 3vw, 40px)" }}>
              <form onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: 22 }}>
                <div role="tablist" aria-label="Account" style={{ display: "flex", gap: 8 }}>
                  <button type="button" role="tab" aria-selected={creating} onClick={() => switchMode("create")} style={tabStyle(creating)}>Create account</button>
                  <button type="button" role="tab" aria-selected={!creating} onClick={() => switchMode("login")} style={tabStyle(!creating)}>Log in</button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <h2 id="cl-h" className="h2" style={{ fontSize: "clamp(26px, 2.6vw, 34px)" }}>{creating ? "Create your login" : "Log in"}</h2>
                  <p className="p">{creating ? "You'll use this to sign in before every round." : "Use the email and password for your account."}</p>
                </div>

                {token && !prefill && (
                  <p className="info">This link could not be matched to an application. You can still create an account or log in.</p>
                )}

                {formError === "exists" && (
                  <div className="alert" role="alert">
                    <span style={{ flex: "none" }}><Icon name="mail" size={20} /></span>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
                      <b>An account with this email already exists.</b>
                      <button type="button" className="tlink" style={textButton} onClick={() => switchMode("login")}>Log in</button>
                    </div>
                  </div>
                )}
                {formError === "credentials" && (
                  <div className="alert" role="alert">
                    <span style={{ flex: "none" }}><Icon name="lock" size={20} /></span>
                    <b>Incorrect email or password.</b>
                  </div>
                )}
                {handoffError !== "none" && (
                  <div className="alert" role="alert">
                    <span style={{ flex: "none" }}><Icon name="wifi" size={20} /></span>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
                      <b>{HANDOFF_COPY[handoffError]}</b>
                      {handoffError !== "review" && handoffError !== "login" && (
                        <button type="button" className="tlink" style={textButton} onClick={() => retryOpenTest()}>Try again</button>
                      )}
                    </div>
                  </div>
                )}
                {formError === "generic" && (
                  <div className="alert" role="alert">
                    <span style={{ flex: "none" }}><Icon name="wifi" size={20} /></span>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
                      <b>Something went wrong. Please try again.</b>
                      <button type="button" className="tlink" style={textButton} onClick={() => submit()}>Try again</button>
                    </div>
                  </div>
                )}

                {creating && (
                  <div className="fld">
                    <label htmlFor="full-name" style={{ fontSize: 14, fontWeight: 600 }}>Full name</label>
                    <input
                      id="full-name"
                      className={`inp ${nameErr ? "err" : ""}`}
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      onBlur={() => setTName(true)}
                      aria-invalid={!!nameErr}
                      aria-describedby={nameErr ? "name-err" : undefined}
                    />
                    {nameErr && <p id="name-err" className="ferr" role="alert">{nameErr}</p>}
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
                      aria-describedby={emailErr ? "uid-err" : creating ? "uid-h" : undefined}
                      style={{ paddingLeft: 42 }}
                    />
                  </div>
                  {emailErr && <p id="uid-err" className="ferr" role="alert">{emailErr}</p>}
                </label>
                {creating && (
                  <p id="uid-h" style={{ display: "flex", gap: 8, alignItems: "center", marginTop: -14, fontSize: 14, color: "#4A5675" }}>
                    <Icon name="lock" size={16} /> This email is your user ID. You can change it before creating the login.
                  </p>
                )}

                {creating && (
                  <div className="fld">
                    <label htmlFor="phone" style={{ fontSize: 14, fontWeight: 600 }}>Phone</label>
                    <input
                      id="phone"
                      className={`inp ${phoneErr ? "err" : ""}`}
                      type="tel"
                      autoComplete="tel"
                      inputMode="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      onBlur={() => setTPhone(true)}
                      aria-invalid={!!phoneErr}
                      aria-describedby={phoneErr ? "phone-err" : "phone-h"}
                    />
                    <p id="phone-h" style={{ fontSize: 14, color: "#4A5675" }}>Include your country code, for example +91 98765 43210.</p>
                    {phoneErr && <p id="phone-err" className="ferr" role="alert">{phoneErr}</p>}
                  </div>
                )}

                {showProfile && (
                  <>
                    <ProfileField id="city" label="City" value={city} onChange={setCity} />
                    <ProfileField id="role" label="Role" value={role} onChange={setRole} />
                    <ProfileField id="experience" label="Experience" value={experience} onChange={setExperience} />
                  </>
                )}

                <div className="fld">
                  <label htmlFor="pw" style={{ fontSize: 14, fontWeight: 600 }}>Password</label>
                  <div className="pwwrap">
                    <input
                      id="pw"
                      className={`inp ${pwErr ? "err" : ""}`}
                      type={pwType}
                      autoComplete={creating ? "new-password" : "current-password"}
                      value={pw}
                      onChange={(e) => { setPw(e.target.value); }}
                      onBlur={() => pw && setTPw(true)}
                      aria-invalid={!!pwErr}
                      aria-describedby={pwErr ? "pw-err" : creating ? "pw-rules" : undefined}
                    />
                    <button type="button" className="eye" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} onClick={() => setShow((v) => !v)}>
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
                  {creating && (
                    <>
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
                    </>
                  )}
                  {pwErr && <p id="pw-err" className="ferr" role="alert">{pwErr}</p>}
                </div>

                {creating && (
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
                )}

                {creating && (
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
                )}

                {creating && schConfig.emailVerificationRequired !== false && (
                  <p className="info">
                    <span style={{ flex: "none", color: "#2857C4" }}><Icon name="mail" size={20} /></span>
                    <span>
                      We&apos;ll send a verification link to {email || "you"}.{" "}
                      <Tbc value={schConfig.emailVerificationRequired === null ? null : ""} label="confirm if verification is required" />
                    </span>
                  </p>
                )}

                <button type="submit" className="pb pb-blue" disabled={loading} aria-busy={loading} style={{ width: "100%", minHeight: 56, fontSize: 17, opacity: loading ? 0.7 : 1 }}>
                  {loading ? <span className="spin" aria-hidden="true" /> : null}
                  {opening ? "Opening your test…" : loading ? (creating ? "Creating your account…" : "Logging in…") : creating ? <>Create account <ArrowIcon /></> : <>Log in <ArrowIcon /></>}
                </button>
                <p style={{ textAlign: "center", fontSize: 15, color: "#4A5675" }}>
                  {creating ? (
                    <>Already created your login? <button type="button" className="tlink" style={{ ...inlineLink, ...textButton, color: "#2857C4" }} onClick={() => switchMode("login")}>Log in</button></>
                  ) : (
                    <>New here? <button type="button" className="tlink" style={{ ...inlineLink, ...textButton, color: "#2857C4" }} onClick={() => switchMode("create")}>Create account</button></>
                  )}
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

      <Dialog
        open={!!notice}
        title="You're registered"
        onClose={() => setNotice("")}
        footer={<button type="button" className="pb pb-blue" onClick={() => setNotice("")}>Close</button>}
      >
        Our team will contact you shortly.
      </Dialog>
    </div>
  );
}

function tabStyle(selected: boolean): CSSProperties {
  return {
    minHeight: 40,
    padding: "0 16px",
    borderRadius: 999,
    border: selected ? "1px solid #2857C4" : "1px solid #D5DCEC",
    background: selected ? "#2857C4" : "#FFFFFF",
    color: selected ? "#FFFFFF" : "#0E1B3D",
    font: "inherit",
    fontWeight: 600,
    fontSize: 14,
    cursor: "pointer",
  };
}

function ProfileField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="fld">
      <label htmlFor={id} style={{ fontSize: 14, fontWeight: 600 }}>{label}</label>
      <input id={id} className="inp" type="text" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

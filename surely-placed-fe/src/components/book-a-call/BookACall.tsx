"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Button, Select } from "@/components/ds";
import { SmsConsentField } from "@/components/site/SmsConsentField";
import { useRegion } from "@/components/site/region";
import { callWindowOptions, canonicalTimeZone, detectTimezone, friendlyTimeZoneName, normalizeWhatsApp, validateBookCall, type BookCallFieldErrors, type CallWindow } from "@/lib/bookCall";
import { contact, routes, type RegionId } from "@/lib/site";
import { confirmationNote, useBookCallSubmit } from "@/lib/useBookCallSubmit";
import "@/app/styles/book-a-call.css";

type Fields = { name: string; email: string; cc: string; phone: string; sms: boolean; tz: string; time: CallWindow | ""; msg: string };

const TZL: [string, string][] = [
  ["America/New_York", "Eastern Time (US)"],
  ["America/Chicago", "Central Time (US)"],
  ["America/Denver", "Mountain Time (US)"],
  ["America/Los_Angeles", "Pacific Time (US)"],
  ["America/Toronto", "Eastern Time (Canada)"],
  ["Europe/London", "UK time"],
  ["Asia/Dubai", "Gulf Standard Time (UAE)"],
  ["Asia/Kolkata", "India Standard Time"],
  ["Australia/Sydney", "Australian Eastern Time"],
];
const regionTz: Record<RegionId, string> = {
  us: "America/New_York",
  uk: "Europe/London",
  ca: "America/Toronto",
  au: "Australia/Sydney",
  ae: "Asia/Dubai",
  in: "Asia/Kolkata",
};
const ccOpts = [
  { label: "+1 US/CA", value: "+1" },
  { label: "+91 India", value: "+91" },
  { label: "+971 UAE", value: "+971" },
  { label: "+44 UK", value: "+44" },
  { label: "+61 AU", value: "+61" },
];
const tzOpts = TZL.map((z) => ({ label: z[1], value: z[0] }));

const iconTile = {
  width: 44,
  height: 44,
  flex: "0 0 44px",
  borderRadius: 14,
  background: "#FFFFFF",
  color: "#2857C4",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
} as const;

/** /book-a-call: contact details plus the call-request form and its confirmation state. */
export function BookACall() {
  const { region } = useRegion();
  const req = useBookCallSubmit();
  const [f, setFields] = useState<Fields>({ name: "", email: "", cc: "+1", phone: "", sms: false, tz: "", time: "", msg: "" });
  const [bad, setBad] = useState<BookCallFieldErrors>({});
  // The browser's own zone, offered even when it isn't one of the listed ones.
  const [browserTz, setBrowserTz] = useState("");
  const [narrow, setNarrow] = useState(false);
  const tzTouched = useRef(false);

  const setF = <K extends keyof Fields>(k: K, v: Fields[K]) => setFields((cur) => ({ ...cur, [k]: v }));

  // Default timezone: the browser's own, otherwise the visitor's region.
  useEffect(() => {
    if (tzTouched.current) return;
    const tz = detectTimezone();
    setBrowserTz(tz);
    const canon = canonicalTimeZone(tz);
    const known = TZL.some((z) => z[0] === canon);
    setF("tz", known ? canon : canon || regionTz[region.id] || "America/New_York");
  }, [region.id]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const detected = canonicalTimeZone(browserTz);
  const tzOptions = [
    ...(browserTz && !TZL.some((z) => z[0] === detected) ? [{ label: `${friendlyTimeZoneName(browserTz)} (detected)`, value: detected }] : []),
    ...tzOpts.map((o) => (o.value === detected ? { ...o, label: `${o.label} (detected)` } : o)),
  ];
  const tzl = tzOptions.find((o) => o.value === f.tz)?.label.replace(" (detected)", "") || friendlyTimeZoneName(f.tz);
  const firstName = f.name.trim().split(" ")[0] || "there";
  const windowLabel = callWindowOptions.find((o) => o.value === f.time)?.label || "Your preferred window";
  const slotText = windowLabel + (tzl ? " · " + tzl : "");
  const sending = req.submitting;
  const sent = req.status === "success";
  const errs = { ...bad, ...req.fieldErrors };

  const submit = async () => {
    if (sending) return;
    const request = {
      name: f.name,
      email: f.email,
      mobile: normalizeWhatsApp(f.phone, f.cc) ?? "",
      timezone: f.tz,
      preferredCallWindow: f.time as CallWindow,
      message: f.msg,
      source: routes.bookACall,
      smsConsent: f.sms,
    };
    const errors = validateBookCall(request);
    if (errors.mobile) errors.mobile = "Enter a valid phone number for the selected code";
    setBad(errors);
    if (Object.keys(errors).length) return;
    await req.submit(request);
  };

  const errName = errs.name;
  const errEmail = errs.email;
  const errPhone = errs.mobile;

  return (
    <>
      <section style={{ position: "relative", overflow: "hidden", padding: "clamp(48px, 6vw, 96px) 0 clamp(64px, 7vw, 104px)" }}>
        <div
          aria-hidden="true"
          className="glow"
          style={{
            position: "absolute",
            width: 720,
            height: 720,
            left: -260,
            top: -300,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(56,189,177,.18), rgba(56,189,177,0) 70%)",
          }}
        />
        <div className="wrap bk-grid" style={{ position: "relative" }}>
          <div className="bk-side" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <p className="eyb">Book A Call</p>
            <h1 className="h1">Ready to Get Surely Placed?</h1>
            <p className="lead">
              You’ve got the drive, now get the direction. Book a free call with our team to explore how our programs, analytics, and application
              support can help you move from rejections to results and land offers that fit your goals.
            </p>
            <a className="bk-jump btn btn-p btn-md" href="#call-form">
              Fill the form ↓
            </a>
            <ul style={{ margin: "8px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12, fontSize: 16 }}>
              <li style={{ display: "flex", gap: 14, alignItems: "center" }}>
                <span style={iconTile}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="M3 7l9 6 9-6" />
                  </svg>
                </span>
                <span className="bk-mails">
                  <a href={`mailto:${contact.email}`} style={{ textDecoration: "none" }}>
                    {contact.email}
                  </a>{" "}
                  <span className="sep" style={{ color: "#C9D1E0" }}>|</span>{" "}
                  <a href={`mailto:${contact.support}`} style={{ textDecoration: "none" }}>
                    {contact.support}
                  </a>
                </span>
              </li>
              <li style={{ display: "flex", gap: 14, alignItems: "center" }}>
                <span style={iconTile}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
                  </svg>
                </span>
                <span className="bk-phones">
                  <a href={contact.phoneUsTel} style={{ color: "#0E1B3D", textDecoration: "none" }}>
                    {contact.phoneUs}
                  </a>{" "}
                  <span className="sep" style={{ color: "#C9D1E0" }}>|</span>{" "}
                  <a href={contact.phoneInTel} style={{ color: "#0E1B3D", textDecoration: "none" }}>
                    {contact.phoneIn}
                  </a>
                </span>
              </li>
              <li style={{ display: "flex", gap: 14, alignItems: "center" }}>
                <span style={iconTile}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
                    <circle cx="12" cy="9.5" r="2.5" />
                  </svg>
                </span>
                <span style={{ color: "#0E1B3D" }}>Capital Icon, Sargasan, Gandhinagar, Gujarat 382421.</span>
              </li>
            </ul>
            <a className="btn btn-o btn-md" href={contact.whatsapp} target="_blank" rel="noopener" style={{ alignSelf: "flex-start" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#17766E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.7A8.4 8.4 0 1 1 21 11.5z" />
              </svg>
              WhatsApp us
            </a>
          </div>
          <div id="call-form" className="card" style={{ padding: "clamp(24px, 3vw, 40px)", display: "flex", flexDirection: "column", gap: 20 }}>
            {!sent && (
              <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                <h2 className="h3" style={{ fontSize: 26 }}>
                  Let’s Plan Your Next Move <span aria-hidden="true">👋</span>
                </h2>
                <p style={{ margin: 0, fontSize: 13, color: "#4A5675" }}>* required</p>
                <form
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submit();
                  }}
                  style={{ display: "flex", flexDirection: "column", gap: 18 }}
                >
                <label className="fld">
                  <span>Name *</span>
                  <input
                    className={`fin ${errName ? "err" : ""}`}
                    type="text"
                    name="name"
                    autoComplete="name"
                    placeholder="John Doe"
                    value={f.name}
                    disabled={sending}
                    onChange={(e) => setF("name", e.target.value)}
                    required
                    aria-required="true"
                    aria-invalid={errName ? "true" : "false"}
                    aria-describedby={errName ? "bk-err-name" : undefined}
                  />
                  {errName && (
                    <span id="bk-err-name" className="ferr" role="alert">
                      {errName}
                    </span>
                  )}
                </label>
                <label className="fld">
                  <span>Email *</span>
                  <input
                    className={`fin ${errEmail ? "err" : ""}`}
                    type="email"
                    name="email"
                    autoComplete="email"
                    placeholder="you@email.com"
                    value={f.email}
                    disabled={sending}
                    onChange={(e) => setF("email", e.target.value)}
                    required
                    aria-required="true"
                    aria-invalid={errEmail ? "true" : "false"}
                    aria-describedby={errEmail ? "bk-err-email" : undefined}
                  />
                  {errEmail && (
                    <span id="bk-err-email" className="ferr" role="alert">
                      {errEmail}
                    </span>
                  )}
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "130px 1fr", gap: 12, alignItems: "start" }}>
                  <Select label="Code" name="cc" autoComplete="tel-country-code" value={f.cc} disabled={sending} onChange={(e: ChangeEvent<HTMLSelectElement>) => setF("cc", e.target.value)} options={ccOpts} />
                  <label className="fld">
                    <span>WhatsApp Number *</span>
                    <input
                      className={`fin ${errPhone ? "err" : ""}`}
                      type="tel"
                      name="phone"
                      inputMode="tel"
                      autoComplete="tel-national"
                      placeholder={narrow ? "e.g. 98765 43210" : "Enter WhatsApp Number"}
                      value={f.phone}
                      disabled={sending}
                      onChange={(e) => setF("phone", e.target.value)}
                      required
                      aria-required="true"
                      aria-invalid={errPhone ? "true" : "false"}
                      aria-describedby={errPhone ? "bk-err-phone" : undefined}
                    />
                    {errPhone && (
                      <span id="bk-err-phone" className="ferr" role="alert">
                        {errPhone}
                      </span>
                    )}
                  </label>
                </div>
                <div className="bk-consent">
                  <SmsConsentField checked={f.sms} onChange={(v) => setF("sms", v)} disabled={sending} />
                </div>
                <Select
                  label="Timezone *"
                  name="timezone"
                  required
                  placeholder="Select timezone"
                  value={f.tz}
                  disabled={sending}
                  onChange={(e: ChangeEvent<HTMLSelectElement>) => {
                    tzTouched.current = true;
                    setF("tz", e.target.value);
                  }}
                  options={tzOptions}
                  error={errs.timezone || ""}
                />
                <fieldset aria-describedby={errs.preferred_call_window ? "bk-err-time" : undefined} style={{ border: 0, margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
                  <legend style={{ fontSize: "var(--text-sm)", fontWeight: 500, color: "var(--text-secondary)", marginBottom: 8 }}>Best time to call *</legend>
                  <div className="bk-tgrid" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                    {callWindowOptions.map((t) => {
                      const sel = f.time === t.value;
                      return (
                        <button
                          key={t.value}
                          type="button"
                          aria-pressed={sel}
                          disabled={sending}
                          onClick={() => setF("time", t.value)}
                          className={`chip ${sel ? "on" : ""}`}
                          style={{ justifyContent: "center", padding: "8px", fontSize: 14, height: "auto", minHeight: 44, whiteSpace: "normal", textAlign: "center", borderRadius: 16 }}
                        >
                          <span className="bk-full">{t.label}</span>
                          <span className="bk-split">
                            <span>{t.label.replace(/\s*\(.*\)$/, "")}</span>
                            <span className="bk-range">{(t.label.match(/\((.*)\)/)?.[1] || "").replace(" to ", "\u2013")}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <span style={{ fontSize: 13, color: "#4A5675" }}>An advisor will contact you on WhatsApp or by email to confirm the exact time.</span>
                  <input type="hidden" name="time" value={f.time} />
                  {errs.preferred_call_window && (
                    <span id="bk-err-time" className="ferr" role="alert">
                      {errs.preferred_call_window}
                    </span>
                  )}
                </fieldset>
                <label className="fld">
                  <span>What do you want to discuss? (optional)</span>
                  <textarea
                    className="fin"
                    rows={4}
                    name="message"
                    maxLength={2000}
                    placeholder="Let us know your query"
                    value={f.msg}
                    disabled={sending}
                    onChange={(e) => setF("msg", e.target.value)}
                    style={{ resize: "vertical" }}
                  />
                </label>
                {req.status === "error" && (
                  <span className="ferr" role="alert">
                    {req.error}
                  </span>
                )}
                <Button variant="primary" size="lg" type="submit" disabled={sending}>
                  {sending ? "Sending…" : "Book A Call"}
                </Button>
                </form>
              </div>
            )}
            {sent && (
              <div className="vin" role="status" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 14, padding: "12px 0" }}>
                <span
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: "50%",
                    background: "#E6F6F4",
                    color: "#17766E",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </span>
                <h2 className="h3" style={{ fontSize: 28 }}>
                  Thanks, {firstName}. Your call request is in.
                </h2>
                <p className="p">
                  {slotText}. A Surely Placed advisor will contact you on WhatsApp or by email to confirm a suitable time. {confirmationNote(req.result)}
                </p>
                <Link className="btn btn-o btn-md" href={routes.home}>
                  Back to home
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ============ BOOKEND ============ */}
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
              Your Career: <span style={{ color: "#2857C4" }}>Coached, Tracked,</span> and Transformed
            </h2>
            <p className="lead" style={{ position: "relative", maxWidth: 640 }}>
              Join a network of world-class coaches, share your expertise, and earn while guiding learners’ growth.
            </p>
            <div style={{ position: "relative", display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
              <a className="btn btn-p btn-lg" href="#top">
                Book A Call
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

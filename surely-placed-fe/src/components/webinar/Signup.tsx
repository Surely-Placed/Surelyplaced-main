"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { trackMetaEvent } from "@/components/seo/MetaPixel";
import { SmsConsentField } from "@/components/site/SmsConsentField";
import { buildSmsConsentPayload } from "@/constants/smsConsent";
import { isValidEmail, normalizeWhatsApp } from "@/lib/bookCall";
import { getActiveWebinarPublic, joinWebinarWaitlist, registerForWebinar } from "@/lib/payments";
import { routes } from "@/lib/site";

type PublicWebinar = { active?: boolean; title?: string; datetimeLabel?: string; seatsLeft?: number; seatsTotal?: number };
export type WebinarStatus = { active: boolean; datetimeLabel: string; seatsLeft: number | null };

const COUNTRY_OPTIONS = ["United States", "India", "Canada", "United Kingdom", "Other"];
const STATUS_OPTIONS = ["Student", "Recent graduate", "Working professional", "Between jobs", "Career switcher"];
const VISA_OPTIONS = ["F-1", "OPT", "STEM OPT", "H-1B", "Green Card", "US Citizen", "Other / N/A"];
const EXP_OPTIONS = ["0 (student / fresher)", "1–2 years", "3–5 years", "5+ years"];
const REFRESH_MS = 10_000;

const Ctx = createContext<WebinarStatus>({ active: false, datetimeLabel: "", seatsLeft: null });

/** Polls `GET /api/webinars/active` so the page switches between "notify me" and live registration. */
export function WebinarStatusProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<WebinarStatus>({ active: false, datetimeLabel: "", seatsLeft: null });
  useEffect(() => {
    let cancelled = false;
    const refresh = () =>
      getActiveWebinarPublic()
        .then((data: { webinar?: PublicWebinar }) => {
          const w = data?.webinar;
          if (cancelled || !w) return;
          setStatus({
            active: w.active === true,
            datetimeLabel: w.datetimeLabel && w.datetimeLabel !== "Date TBD" ? w.datetimeLabel : "",
            seatsLeft: typeof w.seatsLeft === "number" ? w.seatsLeft : null,
          });
        })
        .catch(() => {
          /* keep the last known state */
        });
    refresh();
    const timer = window.setInterval(refresh, REFRESH_MS);
    window.addEventListener("focus", refresh);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return <Ctx.Provider value={status}>{children}</Ctx.Provider>;
}

export function useWebinarStatus(): WebinarStatus {
  return useContext(Ctx);
}

function errorText(err: unknown, fallback: string): string {
  if (err instanceof TypeError) return "We couldn't reach our servers. Check your connection and try again.";
  return err instanceof Error && err.message ? err.message : fallback;
}

const lbl = { color: "#D6DDEB" } as const;
const inputBg = { background: "#FFFFFF" } as const;
const errStyle = { fontSize: 13, color: "#FFB4A8" } as const;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="fld">
      <span style={lbl}>{label}</span>
      {children}
    </label>
  );
}

function Choice({ label, name, value, onChange, options, disabled, describedBy }: { label: string; name: string; value: string; onChange: (v: string) => void; options: string[]; disabled: boolean; describedBy?: string }) {
  return (
    <Field label={label}>
      <select className="fin" name={name} required aria-required="true" aria-invalid={describedBy ? "true" : "false"} aria-describedby={describedBy} autoComplete={name === "country" ? "country-name" : undefined} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} style={inputBg}>
        <option value="" disabled>
          Select…
        </option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </Field>
  );
}

/** "Notify me" form: joins the webinar waitlist (`POST /api/webinars/waitlist`). */
export function WaitlistForm({ onDone }: { onDone: (message: string, email: string) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (inFlight.current) return;
    if (name.trim().length < 2) return setErr("Enter your name so we know who to email.");
    if (!isValidEmail(email)) return setErr("Enter a valid email so we can reach you.");
    setErr("");
    inFlight.current = true;
    setSending(true);
    try {
      const res = (await joinWebinarWaitlist({ name: name.trim(), email: email.trim(), contact: undefined })) as { message?: string; alreadyJoined?: boolean };
      if (!res.alreadyJoined) trackMetaEvent("Lead", { content_name: "Webinar Waitlist" });
      onDone(res.message || "", email.trim());
    } catch (error) {
      setErr(errorText(error, "Could not join the list. Please try again."));
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };

  return (
    <form noValidate onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 14, margin: 0 }}>
      <p style={{ margin: 0, fontSize: 13, color: "#D6DDEB" }}>* required</p>
      <Field label="Name *">
        <input className="fin" type="text" name="name" required aria-required="true" autoComplete="name" placeholder="Your name" value={name} disabled={sending} onChange={(e) => setName(e.target.value)} aria-invalid={err ? "true" : "false"} aria-describedby={err ? "wb-wait-err" : undefined} style={inputBg} />
      </Field>
      <Field label="Email *">
        <input
          className={`fin ${err && !isValidEmail(email) ? "err" : ""}`}
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@email.com"
          value={email}
          disabled={sending}
          onChange={(e) => setEmail(e.target.value)}
          required
          aria-required="true"
          aria-invalid={err ? "true" : "false"}
          aria-describedby={err ? "wb-wait-err" : undefined}
          style={inputBg}
        />
      </Field>
      {err && (
        <span id="wb-wait-err" role="alert" style={errStyle}>
          {err}
        </span>
      )}
      <button type="submit" className="btn btn-t btn-lg" style={{ width: "100%" }} disabled={sending}>
        {sending ? "Adding you…" : "Notify me"}
      </button>
      <span style={{ fontSize: 13, color: "#9FB0CF" }}>
        One email when the next date is set. Unsubscribe any time.{" "}
        <Link href={routes.privacy} style={{ color: "#9FE3DC" }}>
          Privacy Policy
        </Link>
      </span>
    </form>
  );
}

/** Live registration (`POST /api/webinars/register`), shown while a webinar is open for sign-ups. */
export function RegisterForm({ onDone }: { onDone: (message: string, email: string) => void }) {
  const [f, setFields] = useState({ name: "", email: "", phone: "", country: "", status: "", visa: "", exp: "", sms: false });
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setFields((cur) => ({ ...cur, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (inFlight.current) return;
    const contact = normalizeWhatsApp(f.phone);
    const problem = !f.name.trim()
      ? "Please enter your full name."
      : !isValidEmail(f.email)
        ? "Please enter a valid email address."
        : !contact
          ? "Phone must include country code, starting with + (e.g. +1 555 000 0000)."
          : !f.country
            ? "Please select your country."
            : !f.status
              ? "Please select your current status."
              : !f.visa
                ? "Please select your visa status."
                : !f.exp
                  ? "Please select your years of experience."
                  : "";
    if (problem) return setErr(problem);
    setErr("");
    inFlight.current = true;
    setSending(true);
    try {
      await registerForWebinar({
        name: f.name.trim(),
        email: f.email.trim(),
        contact,
        registration: { country: f.country, status: f.status, visa: f.visa, experience: f.exp },
        ...buildSmsConsentPayload(f.sms, "/webinar"),
      });
      trackMetaEvent("Lead", { content_name: "Webinar Registration" });
      onDone("Registration successful! Check your email for confirmation.", f.email.trim());
    } catch (error) {
      setErr(errorText(error, "Registration failed. Please try again."));
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };

  return (
    <form noValidate onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 14, margin: 0 }}>
      <p style={{ margin: 0, fontSize: 13, color: "#D6DDEB" }}>* required</p>
      <Field label="Full name *">
        <input className="fin" type="text" name="name" required aria-required="true" autoComplete="name" value={f.name} disabled={sending} onChange={(e) => set("name", e.target.value)} aria-invalid={err ? "true" : "false"} aria-describedby={err ? "wb-reg-err" : undefined} style={inputBg} />
      </Field>
      <Field label="Email *">
        <input className="fin" type="email" name="email" required aria-required="true" autoComplete="email" value={f.email} disabled={sending} onChange={(e) => set("email", e.target.value)} aria-invalid={err ? "true" : "false"} aria-describedby={err ? "wb-reg-err" : undefined} style={inputBg} />
      </Field>
      <Field label="Phone (with country code) *">
        <input className="fin" type="tel" inputMode="tel" name="phone" required aria-required="true" autoComplete="tel" placeholder="+1 555 000 0000" value={f.phone} disabled={sending} onChange={(e) => set("phone", e.target.value)} aria-invalid={err ? "true" : "false"} aria-describedby={err ? "wb-reg-err" : undefined} style={inputBg} />
      </Field>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))", gap: 12 }}>
        <Choice label="Country *" name="country" value={f.country} onChange={(v) => set("country", v)} options={COUNTRY_OPTIONS} disabled={sending} describedBy={err ? "wb-reg-err" : undefined} />
        <Choice label="Current status *" name="status" value={f.status} onChange={(v) => set("status", v)} options={STATUS_OPTIONS} disabled={sending} describedBy={err ? "wb-reg-err" : undefined} />
        <Choice label="Visa status *" name="visa" value={f.visa} onChange={(v) => set("visa", v)} options={VISA_OPTIONS} disabled={sending} describedBy={err ? "wb-reg-err" : undefined} />
        <Choice label="Years of experience *" name="experience" value={f.exp} onChange={(v) => set("exp", v)} options={EXP_OPTIONS} disabled={sending} describedBy={err ? "wb-reg-err" : undefined} />
      </div>
      <SmsConsentField checked={f.sms} onChange={(v) => set("sms", v)} disabled={sending} compact />
      {err && (
        <span id="wb-reg-err" role="alert" style={errStyle}>
          {err}
        </span>
      )}
      <button type="submit" className="btn btn-p btn-lg" style={{ width: "100%" }} disabled={sending}>
        {sending ? "Reserving…" : "Reserve my seat"}
      </button>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, Dialog, Input, Select } from "@/components/ds";
import { SmsConsentField } from "@/components/site/SmsConsentField";
import { useRegion } from "@/components/site/region";
import { callWindowOptions, detectTimezone, friendlyTimeZoneName, validateBookCall, type BookCallFieldErrors, type BookCallRequest, type CallWindow } from "@/lib/bookCall";
import { routes } from "@/lib/site";
import { confirmationNote, useBookCallSubmit } from "@/lib/useBookCallSubmit";
import { phonePlaceholder } from "./data";

export type BookDialogPrefill = { name?: string; email?: string; phone?: string };

/** Book A Call dialog: name, email, WhatsApp number (with country code) and a preferred time. */
export function BookDialog({
  open,
  onClose,
  source = "/",
  prefill,
  details,
}: {
  open: boolean;
  onClose: () => void;
  source?: string;
  prefill?: BookDialogPrefill;
  details?: BookCallRequest["details"];
}) {
  const { region } = useRegion();
  const req = useBookCallSubmit();
  const [err, setErr] = useState<BookCallFieldErrors>({});
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [time, setTime] = useState<CallWindow | "">("");
  const [sms, setSms] = useState(false);
  const [tz, setTz] = useState("");
  const opener = useRef<Element | null>(null);
  const { status, reset } = req;

  useEffect(() => {
    if (!open) return;
    if (status === "success") reset();
    setErr({});
    setTz(detectTimezone());
    if (prefill) {
      setName((v) => v || prefill.name || "");
      setEmail((v) => v || prefill.email || "");
      setPhone((v) => v || prefill.phone || "");
    }
    // Only re-run when the dialog opens; status/prefill changes while open must not reset the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    const t = window.setTimeout(() => {
      document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"] input')?.focus();
    }, 0);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", key);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", key);
      if (opener.current instanceof HTMLElement) opener.current.focus();
    };
  }, [open, onClose]);

  const ph = phonePlaceholder[region.id];
  const fieldErr = { ...err, ...req.fieldErrors };
  const sending = req.submitting;
  const sent = status === "success";

  const submit = async () => {
    if (sending) return;
    const request: BookCallRequest = {
      name,
      email,
      mobile: phone,
      timezone: tz || detectTimezone(),
      preferredCallWindow: time as CallWindow,
      source,
      details,
      smsConsent: sms,
    };
    const errors = validateBookCall(request);
    if (errors.mobile) errors.mobile = "Include your country code, e.g. " + ph;
    setErr(errors);
    if (Object.keys(errors).length) return;
    await req.submit(request);
  };
  const firstName = name.trim().split(" ")[0] || "thanks";

  return (
    <Dialog open={open} title="Book A Call" onClose={onClose} sheet>
      {!sent && (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 4 }}
        >
          <p style={{ margin: 0 }}>Tell us where to reach you. A Surely Placed advisor will confirm a time by WhatsApp or email.</p>
          <Input
            label="Full name"
            placeholder="Your name"
            name="name"
            autoComplete="name"
            required
            value={name}
            disabled={sending}
            onChange={(e) => setName(e.target.value)}
            error={fieldErr.name || ""}
          />
          <Input
            label="Email"
            type="email"
            placeholder="you@email.com"
            name="email"
            autoComplete="email"
            required
            value={email}
            disabled={sending}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErr.email || ""}
          />
          <Input
            label="WhatsApp number (with country code)"
            type="tel"
            inputMode="tel"
            placeholder={ph}
            name="phone"
            autoComplete="tel"
            required
            value={phone}
            disabled={sending}
            onChange={(e) => setPhone(e.target.value)}
            error={fieldErr.mobile || ""}
          />
          <Select
            label="Best time to call"
            placeholder="Choose a time"
            name="time"
            required
            value={time}
            disabled={sending}
            onChange={(e) => setTime(e.target.value as CallWindow)}
            options={callWindowOptions}
            error={fieldErr.preferred_call_window || fieldErr.timezone || ""}
          />
          {tz && <p style={{ margin: "-6px 0 0", fontSize: 12 }}>Times are in your local timezone ({friendlyTimeZoneName(tz)}).</p>}
          <p style={{ margin: "0 0 -6px", fontSize: 13, fontWeight: 500, color: "#4A5675" }}>(optional)</p>
          <SmsConsentField checked={sms} onChange={setSms} disabled={sending} compact />
          <p style={{ margin: 0, fontSize: 12, lineHeight: 1.5 }}>
            By requesting a call you agree to be contacted by Surely Placed about your request. See our <Link href={routes.privacy}>Privacy Policy</Link>.
          </p>
          {req.status === "error" && (
            <p role="alert" style={{ margin: 0, fontSize: 13, color: "var(--color-danger)" }}>
              {req.error}
            </p>
          )}
          <div className="sp-dialog-foot" style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={sending}>
              {sending ? "Sending…" : "Request call"}
            </Button>
          </div>
        </form>
      )}
      {sent && (
        <div role="status" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 14, marginTop: 4 }}>
          <span style={{ width: 48, height: 48, borderRadius: "50%", background: "#E6F6F4", color: "#17766E", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 6L9 17l-5-5" />
            </svg>
          </span>
          <p style={{ margin: 0, fontSize: 16, color: "#0E1B3D" }}>Request received, {firstName}. We’ll confirm your call time by WhatsApp or email.</p>
          <p style={{ margin: 0 }}>{confirmationNote(req.result)}</p>
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </div>
      )}
    </Dialog>
  );
}

"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ds";
import { SmsConsentField } from "@/components/site/SmsConsentField";
import { SMS_DISCLOSURE_VERSION } from "@/constants/smsConsent";
import { normalizeWhatsApp } from "@/lib/bookCall";
import { submitSmsConsent } from "@/lib/payments";

type Field = "name" | "phone";

/** SMS opt-in card (`POST /api/sms-consent`): name, mobile number and the SMS consent box, then a saved confirmation. */
export function SmsConsentForm() {
  const [f, setF] = useState({ name: "", phone: "", sms: false });
  const [bad, setBad] = useState<Field[]>([]);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);

  const isBad = (k: Field) => bad.includes(k);

  const submit = async () => {
    if (inFlight.current) return;
    const next: Field[] = [];
    const mobile = normalizeWhatsApp(f.phone);
    if (f.name.trim().length < 2) next.push("name");
    if (!mobile) next.push("phone");
    setBad(next);
    setError("");
    if (next.length) return;
    if (!f.sms) {
      setError("Please select the SMS consent checkbox to save an opt-in preference.");
      return;
    }
    inFlight.current = true;
    setSending(true);
    try {
      await submitSmsConsent({
        full_name: f.name.trim(),
        mobile_number: mobile,
        sms_consent: true,
        consent_source: "/sms-consent",
        disclosure_version: SMS_DISCLOSURE_VERSION,
      });
      setSent(true);
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "We couldn't reach our servers. Check your connection and try again."
          : err instanceof Error && err.message
            ? err.message
            : "Could not save your SMS preference. Please try again.",
      );
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };

  if (sent) {
    return (
      <div className="vin" role="status" style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-start" }}>
        <span
          style={{
            width: 64,
            height: 64,
            borderRadius: "50%",
            background: "#E6F6F4",
            color: "#17766E",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </span>
        <h2 className="h3" style={{ fontSize: 26 }}>
          SMS preference saved.
        </h2>
        <p className="p">
          You have agreed to receive SMS from Surely Placed. Reply STOP at any time to unsubscribe.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <p style={{ margin: 0, fontSize: 13, color: "#4A5675" }}>* required</p>
      <label className="fld">
        <span>Full Name *</span>
        <input
          className={`fin ${isBad("name") ? "err" : ""}`}
          type="text"
          name="name"
          required
          aria-required="true"
          autoComplete="name"
          placeholder="Full Name"
          value={f.name}
          disabled={sending}
          onChange={(e) => setF({ ...f, name: e.target.value })}
          aria-invalid={isBad("name") ? "true" : "false"}
          aria-describedby={isBad("name") ? "sms-err-name" : undefined}
        />
        {isBad("name") && (
          <span id="sms-err-name" className="ferr" role="alert">
            Please enter this field
          </span>
        )}
      </label>
      <label className="fld">
        <span>Mobile Number (with country code) *</span>
        <input
          className={`fin ${isBad("phone") ? "err" : ""}`}
          type="tel"
          name="phone"
          required
          aria-required="true"
          autoComplete="tel"
          inputMode="tel"
          placeholder="+1 555 123 4567"
          value={f.phone}
          disabled={sending}
          onChange={(e) => setF({ ...f, phone: e.target.value })}
          aria-invalid={isBad("phone") ? "true" : "false"}
          aria-describedby={isBad("phone") ? "sms-err-phone" : undefined}
        />
        {isBad("phone") && (
          <span id="sms-err-phone" className="ferr" role="alert">
            Enter your mobile number with country code, e.g. +1 332 234 0367
          </span>
        )}
      </label>
      <SmsConsentField emphasize checked={f.sms} onChange={(v) => setF({ ...f, sms: v })} disabled={sending} />
      {error && (
        <span className="ferr" role="alert">
          {error}
        </span>
      )}
      <Button variant="primary" size="lg" onClick={() => void submit()} disabled={sending}>
        {sending ? "Saving…" : "Save SMS Preference"}
      </Button>
    </div>
  );
}

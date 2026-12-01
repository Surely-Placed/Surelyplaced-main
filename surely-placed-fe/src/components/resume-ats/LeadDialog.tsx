"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Checkbox, Dialog, Input, Select } from "@/components/ds";
import { SmsConsentField } from "@/components/site/SmsConsentField";
import { buildSmsConsentPayload } from "@/constants/smsConsent";
import { submitAtsLead } from "@/lib/atsScan";
import { isValidEmail, normalizeWhatsApp } from "@/lib/bookCall";
import { atsErrorMessage, type AtsReport, type LeadPick } from "./report";

const VISA_OPTIONS = ["F-1 (job searching)", "OPT", "STEM OPT", "Day-1 CPT", "H-1B", "H-4 EAD", "US citizen / green card", "Other"].map((v) => ({ label: v, value: v }));

/** "Unlock my full report" form: posts the lead to `/api/ats/lead` and hands back the full report. */
export function LeadDialog({
  open,
  pick,
  report,
  onClose,
  onUnlocked,
}: {
  open: boolean;
  pick: LeadPick;
  report: AtsReport | null;
  onClose: () => void;
  onUnlocked: (full: AtsReport) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [visa, setVisa] = useState("");
  const [review, setReview] = useState(false);
  const [revamp, setRevamp] = useState(false);
  const [consent, setConsent] = useState(false);
  const [sms, setSms] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);
  const doneTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    setError("");
    setOk("");
    setReview(pick === "review");
    setRevamp(pick === "revamp");
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open, pick, onClose]);

  useEffect(() => () => clearTimeout(doneTimer.current), []);

  const submit = async () => {
    if (inFlight.current || !report?.scanId) return;
    setError("");
    if (!name.trim() || !isValidEmail(email)) {
      setError("Add your name and a valid email so we can send your report.");
      return;
    }
    const mobile = phone.trim() ? normalizeWhatsApp(phone) : "";
    if (mobile === null) {
      setError("Include your country code in your WhatsApp number, e.g. +1 555 000 0000.");
      return;
    }
    if (sms && !mobile) {
      setError("Add your WhatsApp number so we can send the SMS updates you opted into.");
      return;
    }
    if (!consent) {
      setError("Tick the consent box so we can contact you.");
      return;
    }
    const addons = [review && "expert_review", revamp && "full_revamp"].filter(Boolean) as string[];
    const payload = {
      name: name.trim(),
      email: email.trim(),
      phone: mobile,
      visa,
      addons,
      consent: true,
      scanId: report.scanId,
      source: "resume-ats",
      ...buildSmsConsentPayload(sms, "/resume-ats"),
    };
    inFlight.current = true;
    setSending(true);
    try {
      const full = (await submitAtsLead(payload)) as AtsReport;
      window.dispatchEvent(new CustomEvent("sp:lead", { detail: payload }));
      setOk("Your full report is unlocked." + (addons.length ? " Our team will follow up with pricing for the service you selected." : ""));
      doneTimer.current = setTimeout(() => {
        onUnlocked({ ...full, scanId: report.scanId });
        onClose();
      }, 1400);
    } catch (err) {
      setError(atsErrorMessage(err, "Something went wrong. Try again."));
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };

  const title = pick === "revamp" ? "Book my resume revamp" : "Get my full report";

  return (
    <Dialog open={open} title={title} onClose={onClose}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 4 }}
      >
        <p style={{ margin: 0 }}>Free with your email: every missing keyword ranked by priority, a bullet-by-bullet impact audit and your complete action plan.</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: 14, borderRadius: 12, background: "#F6F8FB" }}>
          <span style={{ fontWeight: 600, color: "#0E1B3D" }}>Want a person on it too?</span>
          <Checkbox checked={review} onChange={setReview} disabled={sending} label="Expert human review: a resume expert reviews it line by line and sends a written fix list." />
          <Checkbox checked={revamp} onChange={setRevamp} disabled={sending} label="Full resume revamp: rebuilt with an expert until it’s ATS-ready for your target roles." />
          <span style={{ fontSize: 12 }}>Our team shares pricing before anything is charged.</span>
        </div>
        <Input label="Full name" name="name" autoComplete="name" value={name} disabled={sending} onChange={(e) => setName(e.target.value)} />
        <Input label="Email" type="email" name="email" autoComplete="email" value={email} disabled={sending} onChange={(e) => setEmail(e.target.value)} />
        <Input
          label="WhatsApp / phone (optional, with country code)"
          type="tel"
          inputMode="tel"
          name="phone"
          autoComplete="tel"
          placeholder="+1 or +91"
          value={phone}
          disabled={sending}
          onChange={(e) => setPhone(e.target.value)}
        />
        <Select label="Current status" placeholder="Select" name="visa" value={visa} disabled={sending} onChange={(e) => setVisa(e.target.value)} options={VISA_OPTIONS} />
        <SmsConsentField checked={sms} onChange={setSms} disabled={sending} compact />
        <Checkbox checked={consent} onChange={setConsent} disabled={sending} label="I agree that Surely Placed can contact me about my report and any service I selected." />
        {error && (
          <p role="alert" style={{ margin: 0, fontSize: 13, color: "var(--color-danger)" }}>
            {error}
          </p>
        )}
        {ok && (
          <p role="status" style={{ margin: 0, fontSize: 14, color: "#17766E", fontWeight: 600 }}>
            {ok}
          </p>
        )}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={sending || !!ok}>
            {sending ? "Unlocking…" : "Unlock my full report"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

"use client";

import Link from "next/link";
import { SMS_CALL_CONFIRMATION_NOTE, SMS_CONSENT_LABEL_BEFORE_LINKS } from "@/constants/smsConsent";
import { routes } from "@/lib/site";

/** Optional SMS opt-in (unchecked by default). Wording is versioned server-side as `sms_v1`; keep it in sync. */
export function SmsConsentField({
  checked,
  onChange,
  disabled = false,
  compact = false,
  emphasize = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  compact?: boolean;
  emphasize?: boolean;
}) {
  const text = { fontSize: emphasize ? 16 : compact ? 12 : 13, lineHeight: emphasize ? 1.5 : 1.55, color: emphasize ? "#0E1B3D" : "#4A5675" } as const;
  const stop = "Reply STOP to unsubscribe or HELP for assistance.";
  const at = SMS_CONSENT_LABEL_BEFORE_LINKS.indexOf(stop);
  const consentCopy =
    emphasize && at >= 0 ? (
      <>
        {SMS_CONSENT_LABEL_BEFORE_LINKS.slice(0, at)}
        <strong>{stop}</strong>
        {SMS_CONSENT_LABEL_BEFORE_LINKS.slice(at + stop.length)}
      </>
    ) : (
      SMS_CONSENT_LABEL_BEFORE_LINKS
    );
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: compact ? 12 : 16, borderRadius: compact ? 12 : 16, background: "#F6F8FB" }}>
      <label style={{ display: "flex", gap: 12, alignItems: "flex-start", cursor: disabled ? "not-allowed" : "pointer" }}>
        <input
          type="checkbox"
          name="sms_consent"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          style={{ flex: "none", width: 20, height: 20, marginTop: 2, accentColor: "#2857C4" }}
        />
        <span style={text}>
          {consentCopy}
          <Link href={routes.privacy}>Privacy Policy</Link> and <Link href={routes.smsTerms}>SMS Terms</Link>.
        </span>
      </label>
      <span style={{ ...text, paddingLeft: 32 }}>{SMS_CALL_CONFIRMATION_NOTE}</span>
    </div>
  );
}

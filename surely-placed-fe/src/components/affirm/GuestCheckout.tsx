"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Checkbox, Input } from "@/components/ds";
import { affirmApi, AffirmRequestError, createRequestKey, validateGuest, type AffirmProduct, type GuestDetails, type GuestErrors } from "@/lib/affirm/api";
import { PayCard, PayShell } from "./PayShell";
import { ErrorNote, PayHeading, PaymentSummary, Spinner } from "./PaymentParts";
import { phaseLabel, useAffirmCheckout } from "./useAffirmCheckout";

const empty: GuestDetails = { first_name: "", last_name: "", email: "", phone: "", terms_accepted: false };

/** Flow A: guest checkout for a configured service. No account or login is needed. */
export function GuestCheckout({ slug }: { slug: string }) {
  const [product, setProduct] = useState<AffirmProduct | null>(null);
  const [sandbox, setSandbox] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState<GuestDetails>(empty);
  const [errors, setErrors] = useState<GuestErrors>({});
  const requestKey = useRef("");
  const { phase, error, run, busy } = useAffirmCheckout();

  useEffect(() => {
    let alive = true;
    Promise.all([affirmApi.product(slug), affirmApi.config()])
      .then(([p, cfg]) => {
        if (!alive) return;
        setProduct(p.product);
        setSandbox(cfg.environment === "sandbox");
      })
      .catch((e) => alive && setLoadError(e instanceof AffirmRequestError && e.status === 404 ? "This service is not available for Affirm checkout." : e.message));
    return () => {
      alive = false;
    };
  }, [slug]);

  const update = (key: keyof GuestDetails, value: string | boolean) => {
    setForm((f) => ({ ...f, [key]: value }));
    requestKey.current = "";
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !product) return;
    const v = validateGuest(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    requestKey.current ||= createRequestKey();
    try {
      await run(() => affirmApi.startProductCheckout(slug, form, requestKey.current));
    } catch (err) {
      if (err instanceof AffirmRequestError && err.details) setErrors(err.details as GuestErrors);
    }
  }

  if (loadError) {
    return (
      <PayShell>
        <PayCard>
          <PayHeading title="Checkout unavailable" subtitle={loadError} />
          <a href="/pay/affirm" style={{ color: "var(--brand-primary)" }}>See available services</a>
        </PayCard>
      </PayShell>
    );
  }
  if (!product) {
    return (
      <PayShell>
        <PayCard>
          <Spinner label="Loading…" />
        </PayCard>
      </PayShell>
    );
  }

  return (
    <PayShell sandbox={sandbox}>
      <PayCard>
        <PayHeading title="Pay with Affirm" subtitle="Enter your details, then complete your purchase in the secure Affirm window." />
        <PaymentSummary serviceName={product.name} description={product.description} amountCents={product.amount_cents} />
        <form onSubmit={submit} noValidate style={{ display: "grid", gap: 14 }}>
          <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
            <Input label="First name" name="first_name" autoComplete="given-name" value={form.first_name} onChange={(e) => update("first_name", e.target.value)} error={errors.first_name} disabled={busy} required />
            <Input label="Last name" name="last_name" autoComplete="family-name" value={form.last_name} onChange={(e) => update("last_name", e.target.value)} error={errors.last_name} disabled={busy} required />
          </div>
          <Input label="Email" name="email" type="email" inputMode="email" autoComplete="email" value={form.email} onChange={(e) => update("email", e.target.value)} error={errors.email} disabled={busy} required helperText="Your confirmation will be sent here." />
          <Input label="US mobile number (optional)" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" value={form.phone} onChange={(e) => update("phone", e.target.value)} error={errors.phone} disabled={busy} />
          <div>
            <Checkbox
              checked={form.terms_accepted}
              disabled={busy}
              onChange={(v) => update("terms_accepted", v)}
              label={
                <>
                  I agree to the <a href="/terms-and-conditions" target="_blank" rel="noopener">terms</a> and{" "}
                  <a href="/refund-cancellation-policy" target="_blank" rel="noopener">refund policy</a>.
                </>
              }
            />
            {errors.terms_accepted ? <span style={{ display: "block", marginTop: 4, fontSize: "var(--text-xs)", color: "var(--color-danger)" }}>{errors.terms_accepted}</span> : null}
          </div>
          <p style={{ margin: 0, fontSize: "var(--text-xs)", color: "var(--text-tertiary)", lineHeight: 1.5 }}>
            Affirm will ask for any information it needs in its own secure window. Surely Placed never asks for your card, Social Security number or Affirm password.
          </p>
          <ErrorNote>{error}</ErrorNote>
          {busy ? <Spinner label={phaseLabel[phase]} /> : null}
          <Button type="submit" size="lg" disabled={busy} style={{ width: "100%" }}>
            {busy ? "Please wait…" : "Continue with Affirm"}
          </Button>
        </form>
      </PayCard>
    </PayShell>
  );
}

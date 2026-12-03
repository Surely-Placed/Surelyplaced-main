"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ds";
import { affirmApi, AffirmRequestError, type InvoiceView } from "@/lib/affirm/api";
import { PayCard, PayShell } from "./PayShell";
import { ErrorNote, PayHeading, PaymentSummary, Spinner, StatusPanel } from "./PaymentParts";
import { phaseLabel, useAffirmCheckout } from "./useAffirmCheckout";

/** Flow B: pay an invoice from a secure link. The link token stays in the URL only; it is never logged. */
export function InvoiceCheckout({ token }: { token: string }) {
  const [invoice, setInvoice] = useState<InvoiceView | null>(null);
  const [loadError, setLoadError] = useState("");
  const { phase, error, run, busy } = useAffirmCheckout();

  useEffect(() => {
    let alive = true;
    affirmApi
      .invoice(token)
      .then((r) => alive && setInvoice(r.invoice))
      .catch((e) => alive && setLoadError(e instanceof AffirmRequestError ? e.message : "This payment link could not be opened."));
    return () => {
      alive = false;
    };
  }, [token]);

  if (loadError) {
    return (
      <PayShell>
        <PayCard>
          <PayHeading title="Payment link unavailable" subtitle={loadError} />
        </PayCard>
      </PayShell>
    );
  }
  if (!invoice) {
    return (
      <PayShell>
        <PayCard>
          <Spinner label="Loading your invoice…" />
        </PayCard>
      </PayShell>
    );
  }

  return (
    <PayShell sandbox={invoice.sandbox}>
      <PayCard>
        <PayHeading title={`Hi ${invoice.customer_first_name}, here is your invoice`} subtitle="Review the details below, then pay securely with Affirm." />
        <PaymentSummary serviceName={invoice.service_name} description={invoice.service_description} amountCents={invoice.amount_cents} reference={invoice.invoice_number} />
        {invoice.payable ? (
          <>
            <ErrorNote>{error}</ErrorNote>
            {busy ? <Spinner label={phaseLabel[phase]} /> : null}
            <Button size="lg" disabled={busy} style={{ width: "100%" }} onClick={() => run(() => affirmApi.startInvoiceCheckout(token)).catch(() => undefined)}>
              {busy ? "Please wait…" : "Pay with Affirm"}
            </Button>
            {invoice.expires_at ? (
              <p style={{ margin: "12px 0 0", fontSize: "var(--text-xs)", color: "var(--text-tertiary)" }}>
                This link expires {new Date(invoice.expires_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}.
              </p>
            ) : null}
          </>
        ) : (
          <StatusPanel status={invoice.payment_status} />
        )}
      </PayCard>
    </PayShell>
  );
}

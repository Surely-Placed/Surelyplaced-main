"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { affirmApi, isSessionRef, type InvoiceView, type PaymentStatus } from "@/lib/affirm/api";
import { PayCard, PayShell } from "./PayShell";
import { ErrorNote, PayHeading, PaymentSummary, Spinner, StatusPanel } from "./PaymentParts";

const ERROR_COPY: Record<string, string> = {
  checkout_mismatch: "We could not verify the payment details with Affirm, so nothing was charged. Please start again.",
  authorization_mismatch: "We could not verify the payment amount with Affirm, so the authorization was cancelled. Nothing was charged.",
  authorization_failed: "Affirm could not complete this payment. Nothing was charged.",
  checkout_invalid: "Affirm could not verify this checkout. Nothing was charged. Please try again.",
  session_expired: "This checkout expired before it was completed. Nothing was charged. Please start again.",
  invoice_not_payable: "This invoice can no longer be paid. Nothing was charged.",
  payment_in_progress: "A payment for this invoice is already being processed. Please do not pay again.",
  verification_unavailable: "We could not reach Affirm to verify your checkout yet. We will keep checking.",
};

const POLL_STATES: PaymentStatus[] = ["PROCESSING"];

/** Confirmation page. Status always comes from the backend, never from the URL. */
export function ConfirmationView() {
  const params = useSearchParams();
  const ref = params.get("ref");
  const errorCode = params.get("error") || "";
  const [status, setStatus] = useState<InvoiceView | null>(null);
  const [loadError, setLoadError] = useState("");
  const failed = isSessionRef(ref) ? loadError : "We could not find this checkout.";

  useEffect(() => {
    if (!isSessionRef(ref)) return;
    let alive = true;
    let attempts = 0;
    let timer: number | undefined;
    const tick = async () => {
      try {
        const r = await affirmApi.status(ref);
        if (!alive) return;
        setStatus(r.status);
        attempts += 1;
        if (POLL_STATES.includes(r.status.payment_status) && attempts < 40) timer = window.setTimeout(tick, Math.min(1500 * attempts, 10_000));
      } catch (e) {
        if (alive) setLoadError(e instanceof Error ? e.message : "We could not load your payment status.");
      }
    };
    tick();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [ref]);

  return (
    <PayShell sandbox={status?.sandbox}>
      <PayCard>
        <PayHeading title="Payment status" />
        {failed ? <ErrorNote>{failed}</ErrorNote> : null}
        {!status && !failed ? <Spinner label="Checking your payment with Affirm…" /> : null}
        {status ? (
          <>
            {errorCode && ERROR_COPY[errorCode] && !["PAID", "AWAITING_CAPTURE"].includes(status.payment_status) ? <ErrorNote>{ERROR_COPY[errorCode]}</ErrorNote> : null}
            <StatusPanel status={status.payment_status} />
            <PaymentSummary serviceName={status.service_name} amountCents={status.amount_cents} reference={status.invoice_number} />
            {status.payment_status === "PROCESSING" ? <Spinner label="Still confirming…" /> : null}
            <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--text-secondary)" }}>
              Need help? Email <a href={`mailto:${status.support_email}`} style={{ color: "var(--brand-primary)" }}>{status.support_email}</a> and mention reference {status.invoice_number}.
            </p>
          </>
        ) : null}
      </PayCard>
    </PayShell>
  );
}

export function CancelledView() {
  const params = useSearchParams();
  const ref = params.get("ref");
  const [status, setStatus] = useState<InvoiceView | null>(null);

  useEffect(() => {
    if (!isSessionRef(ref)) return;
    let alive = true;
    affirmApi
      .cancel(ref)
      .then((r) => alive && setStatus(r.status))
      .catch(() => affirmApi.status(ref).then((r) => alive && setStatus(r.status)).catch(() => undefined));
    return () => {
      alive = false;
    };
  }, [ref]);

  const paid = status && ["PAID", "AWAITING_CAPTURE", "PROCESSING"].includes(status.payment_status);
  return (
    <PayShell sandbox={status?.sandbox}>
      <PayCard>
        <PayHeading title={paid ? "Payment status" : "Checkout cancelled"} />
        <StatusPanel status={status?.payment_status ?? "CHECKOUT_CANCELLED"} />
        {status ? <PaymentSummary serviceName={status.service_name} amountCents={status.amount_cents} reference={status.invoice_number} /> : null}
        {!paid ? (
          <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "var(--text-sm)", lineHeight: 1.6 }}>
            You can return to your payment link or the service page to try again whenever you are ready.
          </p>
        ) : null}
      </PayCard>
    </PayShell>
  );
}

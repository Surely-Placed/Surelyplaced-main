import { AFFIRM_DISCLOSURE, formatUsd } from "@/lib/affirm/api";

/**
 * Reusable "Pay with Affirm" entry point. It only links to the Affirm checkout page; it carries no
 * price, so a page cannot change what the customer is charged. The amount shown is display-only and
 * should come from the backend product when available.
 */
export function AffirmPayCta({
  productSlug,
  invoiceToken,
  amountCents,
  label = "Pay with Affirm",
  showDisclosure = true,
}: {
  productSlug?: string;
  invoiceToken?: string;
  amountCents?: number;
  label?: string;
  showDisclosure?: boolean;
}) {
  const href = invoiceToken
    ? `/pay/affirm/invoice/${encodeURIComponent(invoiceToken)}`
    : productSlug
      ? `/pay/affirm/service/${encodeURIComponent(productSlug)}`
      : "/pay/affirm";
  return (
    <div style={{ display: "grid", gap: 8, justifyItems: "start" }}>
      <a
        href={href}
        rel="nofollow"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          padding: "11px 20px",
          borderRadius: "var(--radius-md, 12px)",
          background: "var(--brand-primary)",
          color: "var(--text-on-brand, #fff)",
          fontWeight: 600,
          textDecoration: "none",
          fontFamily: "var(--font-body)",
        }}
      >
        {label}
        {typeof amountCents === "number" ? <span style={{ opacity: 0.85, fontWeight: 500 }}>· {formatUsd(amountCents)}</span> : null}
      </a>
      {showDisclosure ? <small style={{ fontSize: "var(--text-xs)", color: "var(--text-tertiary)", lineHeight: 1.5, maxWidth: 520 }}>{AFFIRM_DISCLOSURE}</small> : null}
    </div>
  );
}

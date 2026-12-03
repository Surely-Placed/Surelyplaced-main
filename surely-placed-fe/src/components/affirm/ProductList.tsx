"use client";

import { useEffect, useState } from "react";
import { affirmApi, type AffirmProduct } from "@/lib/affirm/api";
import { PayCard, PayShell } from "./PayShell";
import { PayHeading, Spinner } from "./PaymentParts";
import { AffirmPayCta } from "./AffirmPayCta";

export function ProductList() {
  const [products, setProducts] = useState<AffirmProduct[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    affirmApi
      .products()
      .then((r) => setProducts(r.products))
      .catch(() => setUnavailable(true));
  }, []);

  return (
    <PayShell>
      <PayCard>
        <PayHeading title="Pay with Affirm" subtitle="Choose a service to pay over time with Affirm." />
        {unavailable || (products && products.length === 0) ? (
          <p style={{ margin: 0, color: "var(--text-secondary)" }}>Affirm payments are not available for any services right now. If you received an invoice, please use the link in your email.</p>
        ) : null}
        {!products && !unavailable ? <Spinner label="Loading services…" /> : null}
        <div style={{ display: "grid", gap: 14 }}>
          {products?.map((p) => (
            <div key={p.slug} style={{ border: "1px solid var(--border-subtle, #E5E7EB)", borderRadius: "var(--radius-md, 12px)", padding: 18 }}>
              <strong style={{ display: "block", fontSize: "var(--text-lg)", marginBottom: 4 }}>{p.name}</strong>
              {p.description ? <p style={{ margin: "0 0 12px", color: "var(--text-secondary)", fontSize: "var(--text-sm)", lineHeight: 1.55 }}>{p.description}</p> : null}
              <AffirmPayCta productSlug={p.slug} amountCents={p.amount_cents} />
            </div>
          ))}
        </div>
      </PayCard>
    </PayShell>
  );
}

"use client";

import type { ReactNode } from "react";
import { formatUsd, statusCopy, type PaymentStatus } from "@/lib/affirm/api";

export function PaymentSummary({ serviceName, description, amountCents, reference }: { serviceName: string; description?: string; amountCents: number; reference?: string }) {
  return (
    <div style={{ display: "grid", gap: 6, padding: "16px 18px", borderRadius: "var(--radius-md, 12px)", background: "var(--surface-sunken, #F6F7F9)", marginBottom: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "baseline", flexWrap: "wrap" }}>
        <strong style={{ fontSize: "var(--text-lg)" }}>{serviceName}</strong>
        <strong style={{ fontSize: "var(--text-xl, 1.4rem)" }} data-testid="affirm-amount">
          {formatUsd(amountCents)}
        </strong>
      </div>
      {description ? <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "var(--text-sm)", lineHeight: 1.55 }}>{description}</p> : null}
      {reference ? <span style={{ fontSize: "var(--text-xs)", color: "var(--text-tertiary)" }}>Reference {reference}</span> : null}
    </div>
  );
}

const toneColors = {
  success: { bg: "var(--teal-50)", fg: "var(--color-success)" },
  info: { bg: "var(--blue-50)", fg: "var(--blue-700)" },
  warning: { bg: "oklch(96% 0.04 75)", fg: "oklch(40% 0.13 75)" },
  danger: { bg: "oklch(95% 0.03 25)", fg: "var(--color-danger)" },
};

export function StatusPanel({ status, extra }: { status: PaymentStatus; extra?: ReactNode }) {
  const copy = statusCopy[status] ?? statusCopy.UNPAID;
  const c = toneColors[copy.tone];
  return (
    <div role="status" aria-live="polite" data-testid="affirm-status" data-status={status} style={{ borderRadius: "var(--radius-md, 12px)", background: c.bg, color: c.fg, padding: "16px 18px", marginBottom: 20 }}>
      <strong style={{ display: "block", fontSize: "var(--text-lg)", marginBottom: 4 }}>{copy.title}</strong>
      <span style={{ fontSize: "var(--text-sm)", lineHeight: 1.55, color: "var(--text-primary)" }}>{copy.body}</span>
      {extra}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" style={{ margin: "0 0 16px", padding: "12px 14px", borderRadius: "var(--radius-sm, 8px)", background: "oklch(95% 0.03 25)", color: "var(--color-danger)", fontSize: "var(--text-sm)", lineHeight: 1.5 }}>
      {children}
    </p>
  );
}

export function PayHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <h1 style={{ margin: "0 0 6px", fontSize: "clamp(1.5rem, 4vw, 2rem)", lineHeight: 1.2 }}>{title}</h1>
      {subtitle ? <p style={{ margin: 0, color: "var(--text-secondary)", lineHeight: 1.55 }}>{subtitle}</p> : null}
    </div>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--text-secondary)", padding: "12px 0" }}>
      <span aria-hidden="true" style={{ width: 18, height: 18, borderRadius: "50%", border: "2px solid var(--border-default)", borderTopColor: "var(--brand-primary)", animation: "affirm-spin 0.8s linear infinite" }} />
      {label}
      <style>{"@keyframes affirm-spin{to{transform:rotate(360deg)}}"}</style>
    </div>
  );
}

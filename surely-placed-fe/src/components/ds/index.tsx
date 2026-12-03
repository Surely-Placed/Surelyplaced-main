"use client";

/**
 * Surely Placed Design System components, ported from the design's
 * `_ds_bundle.js` (SurelyPlacedDesignSystem). Keep the look identical to the
 * bundle: same tokens, sizes and states.
 */

import { useEffect, useId, type ChangeEvent, type CSSProperties, type MouseEvent, type ReactNode } from "react";

/* ---------------- Badge ---------------- */
const badgeTones = {
  neutral: { background: "var(--neutral-100)", color: "var(--text-secondary)" },
  blue: { background: "var(--blue-50)", color: "var(--blue-700)" },
  teal: { background: "var(--teal-50)", color: "var(--teal-700)" },
  success: { background: "var(--teal-50)", color: "var(--color-success)" },
  warning: { background: "oklch(96% 0.04 75)", color: "oklch(45% 0.13 75)" },
  danger: { background: "oklch(95% 0.03 25)", color: "var(--color-danger)" },
} as const;
export type BadgeTone = keyof typeof badgeTones;

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: BadgeTone }) {
  const t = badgeTones[tone] ?? badgeTones.neutral;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        fontFamily: "var(--font-body)",
        fontSize: "var(--text-xs)",
        fontWeight: 600,
        letterSpacing: "var(--tracking-wide)",
        padding: "3px 10px",
        borderRadius: "var(--radius-pill)",
        background: t.background,
        color: t.color,
      }}
    >
      {children}
    </span>
  );
}

/* ---------------- Button ---------------- */
const btnSizes = {
  sm: { padding: "8px 14px", fontSize: "var(--text-sm)", radius: "var(--radius-sm)" },
  md: { padding: "11px 20px", fontSize: "var(--text-base)", radius: "var(--radius-md)" },
  lg: { padding: "14px 26px", fontSize: "var(--text-lg)", radius: "var(--radius-md)" },
};
const btnVariants = {
  primary: { background: "var(--brand-primary)", color: "var(--text-on-brand)", border: "1px solid transparent" },
  secondary: { background: "var(--brand-accent)", color: "var(--text-on-brand)", border: "1px solid transparent" },
  outline: { background: "transparent", color: "var(--text-primary)", border: "1px solid var(--border-default)" },
  ghost: { background: "transparent", color: "var(--text-primary)", border: "1px solid transparent" },
};
export type ButtonProps = {
  children: ReactNode;
  variant?: keyof typeof btnVariants;
  size?: keyof typeof btnSizes;
  disabled?: boolean;
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  type?: "button" | "submit" | "reset";
  style?: CSSProperties;
  "aria-label"?: string;
};

export function Button({ children, variant = "primary", size = "md", disabled = false, onClick, type = "button", style, ...rest }: ButtonProps) {
  const s = btnSizes[size] ?? btnSizes.md;
  const v = btnVariants[variant] ?? btnVariants.primary;
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      aria-label={rest["aria-label"]}
      style={{
        fontFamily: "var(--font-body)",
        fontWeight: 600,
        padding: s.padding,
        fontSize: s.fontSize,
        borderRadius: s.radius,
        background: v.background,
        color: v.color,
        border: v.border,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.45 : 1,
        transition: "filter var(--duration-fast) var(--ease-standard), transform var(--duration-fast) var(--ease-standard)",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        gap: "8px",
        ...style,
      }}
      onMouseOver={(e) => {
        if (!disabled) e.currentTarget.style.filter = "brightness(0.92)";
      }}
      onMouseOut={(e) => {
        e.currentTarget.style.filter = "none";
      }}
      onMouseDown={(e) => {
        if (!disabled) e.currentTarget.style.transform = "scale(0.97)";
      }}
      onMouseUp={(e) => {
        e.currentTarget.style.transform = "scale(1)";
      }}
    >
      {children}
    </button>
  );
}

/* ---------------- Checkbox ---------------- */
export function Checkbox({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label?: ReactNode;
  checked: boolean;
  onChange?: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        fontFamily: "var(--font-body)",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        position: "relative",
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.checked)}
        style={{ position: "absolute", opacity: 0, width: 20, height: 20, margin: 0 }}
      />
      <span
        aria-hidden="true"
        style={{
          width: 20,
          height: 20,
          borderRadius: "var(--radius-sm)",
          border: `1.5px solid ${checked ? "var(--brand-primary)" : "var(--border-default)"}`,
          background: checked ? "var(--brand-primary)" : "var(--surface-card)",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "all var(--duration-fast) var(--ease-standard)",
          flexShrink: 0,
        }}
      >
        {checked && (
          <svg width="12" height="10" viewBox="0 0 12 10" fill="none">
            <path d="M1 5L4.5 8.5L11 1" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      {label && <span style={{ fontSize: "var(--text-sm)", color: "var(--text-primary)" }}>{label}</span>}
    </label>
  );
}

/* ---------------- Input ---------------- */
export type InputProps = {
  label?: ReactNode;
  placeholder?: string;
  value?: string;
  onChange?: (e: ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  error?: string | false;
  disabled?: boolean;
  helperText?: ReactNode;
  name?: string;
  autoComplete?: string;
  required?: boolean;
  inputMode?: "text" | "email" | "tel" | "numeric" | "url" | "search" | "decimal" | "none";
};

export function Input({ label, placeholder, value, onChange, type = "text", error, disabled = false, helperText, required, ...rest }: InputProps) {
  const errId = useId();
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6, fontFamily: "var(--font-body)", width: "100%" }}>
      {label && <span style={{ fontSize: "var(--text-sm)", fontWeight: 500, color: "var(--text-secondary)" }}>{label}</span>}
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        onChange={onChange}
        required={required}
        aria-required={required ? true : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errId : undefined}
        {...rest}
        style={{
          fontFamily: "var(--font-body)",
          fontSize: "var(--text-base)",
          padding: "10px 14px",
          borderRadius: "var(--radius-sm)",
          border: `1px solid ${error ? "var(--color-danger)" : "var(--border-default)"}`,
          background: disabled ? "var(--surface-sunken)" : "var(--surface-card)",
          color: "var(--text-primary)",
          outline: "none",
          transition: "border-color var(--duration-fast) var(--ease-standard), box-shadow var(--duration-fast) var(--ease-standard)",
        }}
        onFocus={(e) => {
          e.currentTarget.style.borderColor = "var(--brand-primary)";
          e.currentTarget.style.boxShadow = "var(--shadow-focus)";
        }}
        onBlur={(e) => {
          e.currentTarget.style.borderColor = error ? "var(--color-danger)" : "var(--border-default)";
          e.currentTarget.style.boxShadow = "none";
        }}
      />
      {(helperText || error) && (
        <span id={error ? errId : undefined} style={{ fontSize: "var(--text-xs)", color: error ? "var(--color-danger)" : "var(--text-tertiary)" }}>
          {error || helperText}
        </span>
      )}
    </label>
  );
}

/* ---------------- Select ---------------- */
export type SelectOption = { value: string; label: string };
export function Select({
  label,
  value,
  onChange,
  options = [],
  disabled = false,
  placeholder = "Select…",
  name,
  error,
  required,
  autoComplete,
}: {
  label?: ReactNode;
  value?: string;
  onChange?: (e: ChangeEvent<HTMLSelectElement>) => void;
  options?: SelectOption[];
  disabled?: boolean;
  placeholder?: string;
  name?: string;
  error?: string | false;
  required?: boolean;
  autoComplete?: string;
}) {
  const errId = useId();
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6, fontFamily: "var(--font-body)", width: "100%" }}>
      {label && <span style={{ fontSize: "var(--text-sm)", fontWeight: 500, color: "var(--text-secondary)" }}>{label}</span>}
      <select
        value={value ?? ""}
        disabled={disabled}
        onChange={onChange}
        name={name}
        required={required}
        autoComplete={autoComplete}
        aria-required={required ? true : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errId : undefined}
        style={{
          fontFamily: "var(--font-body)",
          fontSize: "var(--text-base)",
          padding: "10px 14px",
          borderRadius: "var(--radius-sm)",
          border: `1px solid ${error ? "var(--color-danger)" : "var(--border-default)"}`,
          backgroundColor: disabled ? "var(--surface-sunken)" : "var(--surface-card)",
          color: "var(--text-primary)",
          outline: "none",
          appearance: "none",
          backgroundImage:
            "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='10' height='6'><path d='M0 0l5 6 5-6z' fill='%23767676'/></svg>\")",
          backgroundRepeat: "no-repeat",
          backgroundPosition: "right 14px center",
        }}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error && (
        <span id={errId} style={{ fontSize: "var(--text-xs)", color: "var(--color-danger)" }}>
          {error}
        </span>
      )}
    </label>
  );
}

/* ---------------- Dialog ---------------- */
export function Dialog({
  open,
  title,
  children,
  onClose,
  footer,
  sheet = false,
}: {
  open: boolean;
  title?: ReactNode;
  children?: ReactNode;
  onClose?: () => void;
  footer?: ReactNode;
  /** Phone layout: full-screen sheet with a sticky footer (booking modal). */
  sheet?: boolean;
}) {
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    document.body.classList.add("sp-modal-open");
    return () => document.body.classList.remove("sp-modal-open");
  }, [open]);
  if (!open) return null;
  return (
    <div
      className={sheet ? "sp-dlg-overlay sp-dlg-sheet-overlay" : "sp-dlg-overlay"}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(13,13,13,0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 100,
        padding: 16,
      }}
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={sheet ? "sp-dlg sp-dlg-sheet" : "sp-dlg"}
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "relative",
          background: "var(--surface-card)",
          borderRadius: "var(--radius-lg)",
          boxShadow: "var(--shadow-lg)",
          padding: "28px",
          width: sheet ? 480 : 400,
          maxWidth: "100%",
          maxHeight: "calc(100dvh - 32px)",
          overflowY: "auto",
          fontFamily: "var(--font-body)",
        }}
      >
        {onClose && (
          <button type="button" className="sp-dlg-x" aria-label="close" onClick={onClose}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
        {title && (
          <div
            id={titleId}
            style={{ fontFamily: "var(--font-display)", fontSize: "var(--text-xl)", fontWeight: 700, marginBottom: 12, paddingRight: 48, color: "var(--text-primary)" }}
          >
            {title}
          </div>
        )}
        <div className="sp-dialog-body" style={{ color: "var(--text-secondary)", fontSize: "var(--text-sm)", lineHeight: "var(--leading-relaxed)" }}>
          {children}
        </div>
        {footer && <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 20 }}>{footer}</div>}
      </div>
    </div>
  );
}

/**
 * Browser client for the Affirm endpoints on the payments API. Amounts are only ever displayed here;
 * the backend decides every price, and the public Affirm key arrives from the backend at runtime.
 */

const API_URL = (process.env.NEXT_PUBLIC_PAYMENTS_API_URL || "http://localhost:8080").replace(/\/$/, "");

export const AFFIRM_SDK_URLS = ["https://cdn1-sandbox.affirm.com/js/v2/affirm.js", "https://cdn1.affirm.com/js/v2/affirm.js"] as const;

export type PaymentStatus =
  | "PAID"
  | "REFUNDED"
  | "CANCELLED"
  | "EXPIRED"
  | "VERIFICATION_REQUIRED"
  | "AWAITING_CAPTURE"
  | "PROCESSING"
  | "CHECKOUT_CANCELLED"
  | "FAILED"
  | "UNPAID";

export type AffirmProduct = { slug: string; name: string; description: string; payment_purpose: string; amount_cents: number; currency: "USD" };

export type InvoiceView = {
  invoice_number: string;
  customer_first_name: string;
  service_name: string;
  service_description: string;
  amount_cents: number;
  currency: "USD";
  payment_status: PaymentStatus;
  payable: boolean;
  expires_at: string | null;
  paid_at: string | null;
  sandbox: boolean;
  support_email: string;
  session_status?: string;
};

export type AffirmCheckoutObject = Record<string, unknown> & { total: number; order_id: string };

export type CheckoutStart = {
  session_ref: string;
  environment: "sandbox" | "production";
  sdk_url: string;
  public_api_key: string;
  checkout: AffirmCheckoutObject;
  session_expires_at: string;
  invoice: InvoiceView;
};

export type GuestDetails = { first_name: string; last_name: string; email: string; phone: string; terms_accepted: boolean };
export type GuestErrors = Partial<Record<keyof GuestDetails | "form", string>>;

export class AffirmRequestError extends Error {
  status: number;
  code: string;
  details?: Record<string, string>;
  retryable: boolean;
  constructor(status: number, code: string, message: string, details?: Record<string, string>, retryable = false) {
    super(message);
    this.name = "AffirmRequestError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryable = retryable;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T & { _status: number }> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/affirm${path}`, {
      ...init,
      cache: "no-store",
      credentials: "omit",
      headers: { "Content-Type": "application/json", ...(init.headers || {}) },
    });
  } catch {
    throw new AffirmRequestError(0, "network_error", "We could not reach Surely Placed. Check your connection and try again.", undefined, true);
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new AffirmRequestError(
      res.status,
      String(data.code || "request_failed"),
      String(data.error || "Something went wrong. Please try again."),
      data.details as Record<string, string> | undefined,
      Boolean(data.retryable) || res.status >= 500
    );
  }
  return { ...(data as T), _status: res.status };
}

export const affirmApi = {
  config: () => request<{ enabled: boolean; environment: string; public_checkout_enabled: boolean; invoice_checkout_enabled: boolean }>("/config"),
  products: () => request<{ products: AffirmProduct[] }>("/products"),
  product: (slug: string) => request<{ product: AffirmProduct }>(`/products/${encodeURIComponent(slug)}`),
  startProductCheckout: (slug: string, guest: GuestDetails, requestKey: string) =>
    request<CheckoutStart>(`/products/${encodeURIComponent(slug)}/checkout`, {
      method: "POST",
      headers: { "Idempotency-Key": requestKey },
      body: JSON.stringify(guestPayload(guest)),
    }),
  invoice: (token: string) => request<{ invoice: InvoiceView }>(`/invoices/${encodeURIComponent(token)}`),
  startInvoiceCheckout: (token: string) => request<CheckoutStart>(`/invoices/${encodeURIComponent(token)}/checkout`, { method: "POST" }),
  confirm: (sessionRef: string, checkoutToken: string) =>
    request<InvoiceView>("/checkout/confirm", { method: "POST", body: JSON.stringify({ session_ref: sessionRef, checkout_token: checkoutToken }) }),
  opened: (sessionRef: string) => request<{ ok: boolean }>("/checkout/opened", { method: "POST", body: JSON.stringify({ session_ref: sessionRef }) }),
  cancel: (sessionRef: string) => request<{ status: InvoiceView }>("/checkout/cancel", { method: "POST", body: JSON.stringify({ session_ref: sessionRef }) }),
  status: (sessionRef: string) => request<{ status: InvoiceView }>(`/checkout/status?ref=${encodeURIComponent(sessionRef)}`),
};

/** Only the fields the backend accepts; never an amount or currency. */
export function guestPayload(guest: GuestDetails) {
  const body: Record<string, unknown> = {
    first_name: guest.first_name.trim(),
    last_name: guest.last_name.trim(),
    email: guest.email.trim(),
    terms_accepted: guest.terms_accepted === true,
  };
  if (guest.phone.trim()) body.phone = guest.phone.trim();
  return body;
}

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;

export function validateGuest(guest: GuestDetails): GuestErrors {
  const errors: GuestErrors = {};
  if (!guest.first_name.trim()) errors.first_name = "Enter your first name";
  if (!guest.last_name.trim()) errors.last_name = "Enter your last name";
  if (!EMAIL.test(guest.email.trim())) errors.email = "Enter a valid email address";
  if (guest.phone.trim()) {
    const digits = guest.phone.replace(/\D/g, "");
    const national = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
    if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(national)) errors.phone = "Enter a valid US mobile number, or leave it blank";
  }
  if (!guest.terms_accepted) errors.terms_accepted = "Please accept the payment terms to continue";
  return errors;
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export function createRequestKey(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.randomUUID === "function") return `affirm-${c.randomUUID()}`;
  return `affirm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
}

/** Guards against loading any script other than Affirm's official SDK. */
export function isOfficialSdkUrl(url: string): boolean {
  return (AFFIRM_SDK_URLS as readonly string[]).includes(url);
}

export function isSessionRef(value: string | null | undefined): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{32,128}$/.test(value);
}

export const statusCopy: Record<PaymentStatus, { title: string; body: string; tone: "success" | "info" | "warning" | "danger" }> = {
  PAID: { title: "Payment complete", body: "Your payment through Affirm is complete. A confirmation email is on its way.", tone: "success" },
  AWAITING_CAPTURE: {
    title: "Affirm approved your purchase",
    body: "Your Affirm purchase is approved. We will confirm your service shortly; you will receive an email once the payment is finalized.",
    tone: "info",
  },
  PROCESSING: { title: "We are confirming your payment", body: "This usually takes a few seconds. Please keep this page open; do not start a new payment.", tone: "info" },
  VERIFICATION_REQUIRED: {
    title: "We are verifying your payment",
    body: "Our team needs to verify this payment before it is complete. No additional payment is needed. We will contact you shortly.",
    tone: "warning",
  },
  CHECKOUT_CANCELLED: { title: "Checkout cancelled", body: "You closed Affirm before completing your purchase. No payment was taken.", tone: "warning" },
  FAILED: { title: "Payment not completed", body: "Affirm could not complete this payment and no payment was taken. You can try again.", tone: "danger" },
  UNPAID: { title: "Payment not completed", body: "This payment has not been completed. No payment was taken.", tone: "warning" },
  REFUNDED: { title: "Payment refunded", body: "This payment has been refunded through Affirm.", tone: "info" },
  CANCELLED: { title: "Invoice cancelled", body: "This invoice was cancelled. Please contact us if you believe this is a mistake.", tone: "warning" },
  EXPIRED: { title: "Invoice expired", body: "This invoice has expired. Please contact us for a new payment link.", tone: "warning" },
};

export const AFFIRM_DISCLOSURE =
  "Payment options through Affirm are subject to eligibility, may not be available in all states, and are provided by these lending partners: affirm.com/lenders.";

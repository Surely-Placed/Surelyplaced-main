import { cache } from "react";
import type { AccountPrefill } from "@/lib/customerAccounts";

export type RazorpayPrice = { base: number; gst: number; total: number; gstRate: number; amount: number; currency: string };

export type RazorpayLead = {
  name: string;
  email: string;
  phone: string;
  city: string;
  role: string;
  experience: string;
};

export type RazorpayQuote = {
  price: RazorpayPrice;
  paid: boolean;
  gatewayOrderId: string;
  lead: RazorpayLead | null;
};

export type RazorpayCheckout =
  | { ok: true; gatewayOrderId: string; amount: number; currency: string; keyId: string; lead: RazorpayLead | null }
  | { ok: false; reason: "already_paid"; gatewayOrderId: string; lead: RazorpayLead | null }
  | { ok: false; reason: "lead_not_found" | "invalid_token" | "generic"; lead: null };

type RazorpayHandlerResponse = {
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
};

type RazorpayCheckoutInstance = {
  open: () => void;
  on: (event: "payment.failed", handler: (response: unknown) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckoutInstance;
  }
}

function apiBase(): string {
  return (process.env.NEXT_PUBLIC_PAYMENTS_API_URL || "http://localhost:8080").replace(/\/$/, "");
}

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function readLead(value: unknown): RazorpayLead | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const name = str(record.name);
  const email = str(record.email);
  if (!name || !email) return null;
  return {
    name,
    email,
    phone: str(record.phone),
    city: str(record.city),
    role: str(record.role),
    experience: str(record.experience),
  };
}

export function readQuote(body: unknown): RazorpayQuote | null {
  if (!body || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;
  const base = num(record.base_inr);
  const gst = num(record.gst_inr);
  const total = num(record.total_inr);
  const gstRate = num(record.gst_rate);
  const amount = num(record.amount);
  const currency = str(record.currency);
  if (base === null || gst === null || total === null || gstRate === null || amount === null || !currency) return null;
  return {
    price: { base, gst, total, gstRate, amount, currency },
    paid: record.paid === true,
    gatewayOrderId: str(record.gateway_order_id),
    lead: readLead(record.lead),
  };
}

export function mergeLeadPrefill(lead: RazorpayLead | null, account: AccountPrefill | null): AccountPrefill | null {
  const fullName = lead?.name || account?.fullName || "";
  const email = lead?.email || account?.email || "";
  if (!fullName || !email) return account;
  return {
    fullName,
    email,
    phone: lead?.phone || account?.phone || "",
    city: lead?.city || account?.city || "",
    role: lead?.role || account?.role || "",
    experience: lead?.experience || account?.experience || "",
  };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export const loadRazorpayQuote = cache(async (token: string): Promise<RazorpayQuote | null> => {
  const query = token ? `?token=${encodeURIComponent(token)}` : "";
  try {
    const response = await fetch(`${apiBase()}/api/razorpay/quote${query}`, { cache: "no-store" });
    if (!response.ok) return null;
    return readQuote(await readJson(response));
  } catch {
    console.error("Scholarship price lookup failed");
    return null;
  }
});

export async function createRazorpayOrder(input: { token?: string; email?: string; phone?: string }): Promise<RazorpayCheckout> {
  let response: Response;
  try {
    response = await fetch(`${apiBase()}/api/razorpay/create-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: input.token || undefined,
        email: input.email || undefined,
        phone: input.phone || undefined,
      }),
    });
  } catch {
    return { ok: false, reason: "generic", lead: null };
  }
  const body = await readJson(response);
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const lead = readLead(record.prefill);
  if (response.status === 201) {
    const gatewayOrderId = str(record.gateway_order_id);
    const amount = num(record.amount);
    const currency = str(record.currency);
    const keyId = str(record.key_id);
    if (!gatewayOrderId || amount === null || !currency || !keyId) return { ok: false, reason: "generic", lead: null };
    return { ok: true, gatewayOrderId, amount, currency, keyId, lead };
  }
  if (response.status === 409 && record.error === "already_paid") {
    return { ok: false, reason: "already_paid", gatewayOrderId: str(record.gateway_order_id), lead };
  }
  if (response.status === 404) return { ok: false, reason: "lead_not_found", lead: null };
  if (response.status === 401) return { ok: false, reason: "invalid_token", lead: null };
  return { ok: false, reason: "generic", lead: null };
}

export async function verifyRazorpayPayment(response: RazorpayHandlerResponse): Promise<boolean> {
  if (!response.razorpay_order_id || !response.razorpay_payment_id || !response.razorpay_signature) return false;
  try {
    const res = await fetch(`${apiBase()}/api/razorpay/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        razorpay_order_id: response.razorpay_order_id,
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_signature: response.razorpay_signature,
      }),
    });
    if (!res.ok) return false;
    const body = await readJson(res);
    return Boolean(body && typeof body === "object" && "success" in body && (body as { success?: unknown }).success === true);
  } catch {
    return false;
  }
}

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

export function loadRazorpayCheckout(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("browser"));
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const finish = () => (window.Razorpay ? resolve() : reject(new Error("razorpay_script")));
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${CHECKOUT_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", finish, { once: true });
      existing.addEventListener("error", () => reject(new Error("razorpay_script")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = CHECKOUT_SRC;
    script.async = true;
    script.onload = finish;
    script.onerror = () => reject(new Error("razorpay_script"));
    document.body.appendChild(script);
  });
}

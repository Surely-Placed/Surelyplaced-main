import type { Metadata } from "next";
import { PaymentSuccess } from "@/components/scholarship/success/PaymentSuccess";
import { loadAccountPrefill } from "@/lib/customerAccounts";
import { loadRazorpayQuote, mergeLeadPrefill } from "@/lib/scholarship/razorpay";

export const metadata: Metadata = {
  title: { absolute: "Payment received | Surely Placed × Prepn.ai" },
  description: "Your scholarship assessment is booked. Create your login to open your dashboard and start.",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  const [prefill, quote] = await Promise.all([loadAccountPrefill(token), loadRazorpayQuote(token)]);
  return (
    <PaymentSuccess
      token={token}
      prefill={mergeLeadPrefill(quote?.lead ?? null, prefill)}
      price={quote?.price ?? null}
      orderId={quote?.gatewayOrderId || undefined}
    />
  );
}

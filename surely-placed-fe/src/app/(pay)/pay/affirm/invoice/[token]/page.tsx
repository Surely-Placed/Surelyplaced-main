import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvoiceCheckout } from "@/components/affirm/InvoiceCheckout";

export const metadata: Metadata = { title: "Your invoice" };

export default async function AffirmInvoicePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(token)) notFound();
  return <InvoiceCheckout token={token} />;
}

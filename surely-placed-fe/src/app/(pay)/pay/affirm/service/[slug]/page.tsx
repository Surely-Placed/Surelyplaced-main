import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuestCheckout } from "@/components/affirm/GuestCheckout";

export const metadata: Metadata = { title: "Pay with Affirm" };

export default async function AffirmServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 80) notFound();
  return <GuestCheckout slug={slug} />;
}

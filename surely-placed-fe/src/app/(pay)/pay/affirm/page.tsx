import type { Metadata } from "next";
import { ProductList } from "@/components/affirm/ProductList";

export const metadata: Metadata = { title: "Pay with Affirm" };

export default function AffirmIndexPage() {
  return <ProductList />;
}

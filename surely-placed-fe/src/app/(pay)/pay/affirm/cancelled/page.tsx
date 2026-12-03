import type { Metadata } from "next";
import { Suspense } from "react";
import { CancelledView } from "@/components/affirm/ResultViews";

export const metadata: Metadata = { title: "Checkout cancelled" };

export default function AffirmCancelledPage() {
  return (
    <Suspense fallback={null}>
      <CancelledView />
    </Suspense>
  );
}

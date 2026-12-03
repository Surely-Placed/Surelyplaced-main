import type { Metadata } from "next";
import { Suspense } from "react";
import { ConfirmationView } from "@/components/affirm/ResultViews";

export const metadata: Metadata = { title: "Payment status" };

export default function AffirmConfirmationPage() {
  return (
    <Suspense fallback={null}>
      <ConfirmationView />
    </Suspense>
  );
}

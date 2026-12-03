"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { affirmApi, AffirmRequestError, type CheckoutStart } from "@/lib/affirm/api";
import { loadAffirm, openAffirmCheckout } from "@/lib/affirm/sdk";

export type CheckoutPhase = "idle" | "starting" | "loading_affirm" | "in_affirm" | "confirming" | "redirecting";

/**
 * Drives one checkout: create the server session, open Affirm, send the checkout_token back for
 * server-side verification, then go to the confirmation page. Re-entry is blocked while running.
 */
export function useAffirmCheckout() {
  const [phase, setPhase] = useState<CheckoutPhase>("idle");
  const [error, setError] = useState("");
  const busy = useRef(false);
  const router = useRouter();

  const run = useCallback(async (start: () => Promise<CheckoutStart>) => {
    if (busy.current) return;
    busy.current = true;
    setError("");
    try {
      setPhase("starting");
      const session = await start();
      setPhase("loading_affirm");
      const affirm = await loadAffirm({ publicKey: session.public_api_key, sdkUrl: session.sdk_url });
      setPhase("in_affirm");
      const result = await openAffirmCheckout(affirm, session.checkout, () => {
        affirmApi.opened(session.session_ref).catch(() => undefined);
      });
      if (result.type === "cancelled") {
        await affirmApi.cancel(session.session_ref).catch(() => undefined);
        setPhase("redirecting");
        router.replace(`/pay/affirm/cancelled?ref=${encodeURIComponent(session.session_ref)}`);
        return;
      }
      if (result.type === "validation_error") {
        await affirmApi.cancel(session.session_ref).catch(() => undefined);
        throw new AffirmRequestError(400, "affirm_validation", result.message);
      }
      setPhase("confirming");
      let errorCode = "";
      try {
        await affirmApi.confirm(session.session_ref, result.checkoutToken);
      } catch (e) {
        errorCode = e instanceof AffirmRequestError ? e.code : "internal_error";
      }
      setPhase("redirecting");
      const params = new URLSearchParams({ ref: session.session_ref });
      if (errorCode) params.set("error", errorCode);
      router.replace(`/pay/affirm/confirmation?${params}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setPhase("idle");
      busy.current = false;
      throw e;
    }
  }, [router]);

  return { phase, error, setError, run, busy: phase !== "idle" };
}

export const phaseLabel: Record<CheckoutPhase, string> = {
  idle: "",
  starting: "Preparing your checkout…",
  loading_affirm: "Loading Affirm…",
  in_affirm: "Complete your purchase in the Affirm window…",
  confirming: "Confirming your payment with Affirm. Please don’t close this page…",
  redirecting: "Almost done…",
};

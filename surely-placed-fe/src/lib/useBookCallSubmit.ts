"use client";

import { useCallback, useRef, useState } from "react";
import { trackMetaEvent } from "@/components/seo/MetaPixel";
import { BookCallError, createIdempotencyKey, submitBookCall, type BookCallFieldErrors, type BookCallRequest, type BookCallResult } from "./bookCall";

type State =
  | { status: "idle" | "submitting"; result?: undefined; error?: undefined; fieldErrors: BookCallFieldErrors }
  | { status: "success"; result: BookCallResult; error?: undefined; fieldErrors: BookCallFieldErrors }
  | { status: "error"; result?: undefined; error: string; fieldErrors: BookCallFieldErrors };

const IDLE: State = { status: "idle", fieldErrors: {} };

/**
 * Submit state for a Book A Call form: blocks double submits, and reuses one idempotency key
 * while the request is unchanged so retries after a timeout or network error never duplicate it.
 */
export function useBookCallSubmit() {
  const [state, setState] = useState<State>(IDLE);
  const inFlight = useRef(false);
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);

  const submit = useCallback(async (req: BookCallRequest, resume?: File | null): Promise<BookCallResult | null> => {
    if (inFlight.current) return null;
    inFlight.current = true;
    const fingerprint = JSON.stringify(req) + (resume ? `|${resume.name}:${resume.size}:${resume.lastModified}` : "");
    if (!attempt.current || attempt.current.fingerprint !== fingerprint) {
      attempt.current = { fingerprint, key: createIdempotencyKey() };
    }
    setState({ status: "submitting", fieldErrors: {} });
    try {
      const result = await submitBookCall(req, { idempotencyKey: attempt.current.key, resume });
      setState({ status: "success", result, fieldErrors: {} });
      if (!result.replayed) trackMetaEvent("Lead", { content_name: "Book A Call", content_category: req.source });
      return result;
    } catch (err) {
      const e = err instanceof BookCallError ? err : new BookCallError("Something went wrong and your request was not sent. Please try again.", { retryable: true });
      setState({ status: "error", error: e.message, fieldErrors: e.fieldErrors });
      return null;
    } finally {
      inFlight.current = false;
    }
  }, []);

  const reset = useCallback(() => {
    if (inFlight.current) return;
    attempt.current = null;
    setState(IDLE);
  }, []);

  return { ...state, submitting: state.status === "submitting", submit, reset };
}

/** Customer-facing confirmation, honest about whether the acknowledgement email went out. */
export function confirmationNote(result: BookCallResult | undefined): string {
  if (result?.acknowledgementEmail === "sent") return "We’ve emailed you a confirmation.";
  return "We couldn’t send a confirmation email just now, but your request is saved and our team has it.";
}

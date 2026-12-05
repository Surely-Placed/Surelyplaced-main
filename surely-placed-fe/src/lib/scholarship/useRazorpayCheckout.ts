"use client";

import { useRef, useState } from "react";
import type { AccountPrefill } from "@/lib/customerAccounts";
import { createRazorpayOrder, loadRazorpayCheckout, mergeLeadPrefill, verifyRazorpayPayment, type RazorpayLead } from "./razorpay";

type ManualIdentity = { email: string; phone: string };

export function useRazorpayCheckout({
  token,
  initialPaid,
  initialPrefill,
  initialOrderId,
}: {
  token: string;
  initialPaid: boolean;
  initialPrefill: AccountPrefill | null;
  initialOrderId: string;
}) {
  const [paid, setPaid] = useState(initialPaid);
  const [prefill, setPrefill] = useState<AccountPrefill | null>(initialPrefill);
  const [orderId, setOrderId] = useState(initialOrderId);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const settled = useRef(false);

  function remember(lead: RazorpayLead | null, gatewayOrderId: string) {
    setPrefill(mergeLeadPrefill(lead, initialPrefill));
    if (gatewayOrderId) setOrderId(gatewayOrderId);
  }

  async function pay(manual?: ManualIdentity) {
    if (lock.current || paid) return;
    setError("");
    setNotFound(false);
    lock.current = true;
    setBusy(true);
    let opened = false;
    try {
      const order = await createRazorpayOrder({
        token: token || undefined,
        email: manual?.email,
        phone: manual?.phone,
      });
      if (!order.ok) {
        if (order.reason === "already_paid") {
          remember(order.lead, order.gatewayOrderId);
          setPaid(true);
          return;
        }
        if (order.reason === "lead_not_found") {
          setNotFound(true);
          return;
        }
        setError(
          order.reason === "invalid_token"
            ? "This payment link is missing or has expired."
            : "Payment couldn't be started. You can try again.",
        );
        return;
      }
      remember(order.lead, order.gatewayOrderId);
      await loadRazorpayCheckout();
      const Razorpay = window.Razorpay;
      if (!Razorpay) {
        setError("Payment couldn't be started. You can try again.");
        return;
      }
      settled.current = false;
      const checkout = new Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        order_id: order.gatewayOrderId,
        name: "Surely Placed",
        description: "Scholarship assessment",
        prefill: {
          name: order.lead?.name || "",
          email: order.lead?.email || "",
          contact: order.lead?.phone || "",
        },
        handler: async (response: { razorpay_order_id?: string; razorpay_payment_id?: string; razorpay_signature?: string }) => {
          settled.current = true;
          const ok = await verifyRazorpayPayment(response);
          if (ok) {
            if (response.razorpay_order_id) setOrderId(response.razorpay_order_id);
            setPaid(true);
          } else {
            setError("We couldn't confirm this payment. You can try again.");
          }
          lock.current = false;
          setBusy(false);
        },
        modal: {
          ondismiss: () => {
            if (settled.current) return;
            setError("Payment was not completed. You can try again.");
            lock.current = false;
            setBusy(false);
          },
        },
      });
      checkout.on("payment.failed", () => {
        settled.current = true;
        setError("Payment failed. You can try again.");
        lock.current = false;
        setBusy(false);
      });
      checkout.open();
      opened = true;
    } catch {
      setError("Payment couldn't be started. You can try again.");
    } finally {
      if (!opened) {
        lock.current = false;
        setBusy(false);
      }
    }
  }

  return { paid, prefill, orderId, error, notFound, busy, pay };
}

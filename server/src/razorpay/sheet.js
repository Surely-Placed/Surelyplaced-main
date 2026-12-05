import { config } from '../config.js';
import { formatPaymentDate, formatPaymentTimestamp, paymentInstant } from './core.js';

/**
 * Appends the payment to the Payments spreadsheet through its own Apps Script.
 * orderId is the Order ID on the customer's receipt (order_…).
 * transactionId is the Razorpay payment id (pay_…) and stays in the transaction column.
 * Fire-and-forget: a sheet failure is logged and never fails the payment.
 */
export function recordScholarshipPayment({ name, amountInr, orderId, transactionId, paidAt }) {
  const url = config.paymentsSheet.webhookUrl;
  if (!url) {
    console.error('[razorpay] PAYMENTS_SHEET_WEBHOOK_URL is not set; captured payment was not written to the sheet');
    return;
  }
  const when = paymentInstant(paidAt);
  const receiptOrderId = String(orderId || '').slice(0, 64);
  if (!receiptOrderId) {
    console.error('[razorpay] captured payment is missing the receipt order id; the sheet row will not have it');
  }
  const body = JSON.stringify({
    action: 'recordPayment',
    name: String(name || '').slice(0, 255),
    amount: Number(Number(amountInr).toFixed(2)),
    date: formatPaymentDate(when),
    orderId: receiptOrderId,
    transactionId: String(transactionId || '').slice(0, 64),
    timestamp: formatPaymentTimestamp(when),
  });
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    redirect: 'follow',
    body,
  })
    .then(async (res) => {
      const text = await res.text().catch(() => '');
      if (!res.ok || /"ok"\s*:\s*false/.test(text)) {
        console.error(`[razorpay] Payments sheet write failed: HTTP ${res.status} ${text.slice(0, 200)}`);
      }
    })
    .catch((err) => console.error('[razorpay] Payments sheet write failed:', err?.message || err));
}

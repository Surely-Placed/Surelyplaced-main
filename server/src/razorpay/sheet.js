import { config } from '../config.js';
import { formatPaymentDate } from './core.js';

/**
 * Appends the payment to the Payments spreadsheet through its own Apps Script.
 * Columns are full name, email, phone, Razorpay payment id, amount in INR, and time (IST).
 * Fire-and-forget: a sheet failure is logged and never fails the payment.
 */
export function recordScholarshipPayment({ name, email, phone, transactionId, amountInr }) {
  const url = config.paymentsSheet.webhookUrl;
  if (!url) {
    console.error('[razorpay] PAYMENTS_SHEET_WEBHOOK_URL is not set; captured payment was not written to the sheet');
    return;
  }
  const when = formatPaymentDate(new Date());
  const body = JSON.stringify({
    action: 'recordPayment',
    name: String(name || '').slice(0, 255),
    email: String(email || '').slice(0, 255),
    phone: String(phone || '').slice(0, 50),
    transactionId: String(transactionId || '').slice(0, 64),
    amount: Number(Number(amountInr).toFixed(2)),
    time: when,
    // Kept so a sheet script that still expects the earlier Date column is not left blank.
    date: when,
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

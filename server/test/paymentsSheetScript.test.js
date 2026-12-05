import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import vm from 'vm';

const source = fs.readFileSync(new URL('../scripts/payments-sheet-apps-script.js', import.meta.url), 'utf8');
const context = { console };
vm.createContext(context);
vm.runInContext(source, context);

const { withOrderHeader, paymentRow, findHeader } = context;

const payment = {
  name: 'Asha',
  amount: 1.18,
  date: '06 Dec 2026, 03:07 IST',
  orderId: 'order_Receipt1234',
  transactionId: 'pay_Transaction1',
  timestamp: '2026-12-06 03:07:13 +05:30',
};

function same(actual, expected) {
  assert.equal(JSON.stringify(actual), JSON.stringify(expected));
}

test('an older sheet gains an Order ID column without moving the transaction id', () => {
  const headers = ['Full name', 'Email', 'Phone', 'Razorpay transaction id', 'Amount (INR)', 'Time'];
  const next = withOrderHeader(headers);
  same(next, [...headers, 'Order ID']);
  assert.equal(findHeader(next, ['Razorpay transaction id']), 3);

  const row = paymentRow(next, payment);
  same(row, ['Asha', '', '', 'pay_Transaction1', 1.18, '2026-12-06 03:07:13 +05:30', 'order_Receipt1234']);
});

test('the receipt layout keeps Order ID and Transaction ID in their columns', () => {
  const headers = ['Name', 'Amount', 'Date', 'Order ID', 'Transaction ID', 'Timestamp'];
  same(withOrderHeader(headers), headers);
  const row = paymentRow(headers, payment);
  same(row, [
    'Asha',
    1.18,
    '06 Dec 2026, 03:07 IST',
    'order_Receipt1234',
    'pay_Transaction1',
    '2026-12-06 03:07:13 +05:30',
  ]);
});

test('a blank order id is not replaced with the transaction id', () => {
  const headers = ['Name', 'Amount', 'Date', 'Order ID', 'Transaction ID', 'Timestamp'];
  const row = paymentRow(headers, { ...payment, orderId: '', order_id: '' });
  assert.equal(row[3], '');
  assert.equal(row[4], 'pay_Transaction1');
});

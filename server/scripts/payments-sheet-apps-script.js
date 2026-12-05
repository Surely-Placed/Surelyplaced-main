/**
 * Code.gs for the Payments spreadsheet only.
 * https://docs.google.com/spreadsheets/d/1ud82UUxVkMq_u2OGJFs6QeAfa-W9L-14Jp0O7zwCsAQ/edit
 *
 * This script records scholarship payments. It does not touch Dubai programme leads or resumes.
 *
 * Deploy (first time):
 *   1. Open that spreadsheet.
 *   2. Extensions > Apps Script. Delete any sample code and paste this whole file into Code.gs.
 *   3. Deploy > New deployment > Select type: Web app.
 *        Execute as: Me
 *        Who has access: Anyone
 *   4. Copy the Web app URL (the one ending in /exec).
 *   5. Put that URL in server/fly.toml as PAYMENTS_SHEET_WEBHOOK_URL.
 *      The next production deploy picks it up. Do not set a Fly secret for it.
 *
 * Later edits: Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy.
 * That keeps the same /exec URL. Saving the editor does not update the live web app.
 *
 * POST JSON { action: "recordPayment", name, amount, date, orderId, transactionId, timestamp }.
 * orderId is the Order ID on the customer's receipt (order_…).
 * transactionId is the Razorpay payment id (pay_…). It stays in the transaction column.
 * timestamp is IST to the second, with offset, for example 2026-12-06 02:48:13 +05:30.
 *
 * A new sheet uses: Name, Amount, Date, Order ID, Transaction ID, Timestamp.
 * An existing sheet keeps its headers. If Order ID is missing, that column is added
 * at the end. The Razorpay transaction id column is not renamed or moved.
 * Existing payment rows are left as they are.
 * Order ID and Timestamp are written as plain text so Sheets cannot reinterpret them.
 */
var SPREADSHEET_ID = '1ud82UUxVkMq_u2OGJFs6QeAfa-W9L-14Jp0O7zwCsAQ';
var HEADERS = ['Name', 'Amount', 'Date', 'Order ID', 'Transaction ID', 'Timestamp'];
var ORDER_HEADERS = ['Order ID', 'Order Id'];
var TRANSACTION_HEADERS = ['Transaction ID', 'Razorpay transaction id'];

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.action !== 'recordPayment') return json({ ok: false, error: 'unknown_action' });
    return recordPayment(body);
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

function recordPayment(body) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheets()[0];
    var headers = ensureOrderColumn(sheet);
    var values = paymentRow(headers, body);
    appendPayment(sheet, values);
    return json({ ok: true, row: sheet.getLastRow(), orderColumn: findHeader(headers, ORDER_HEADERS) + 1 });
  } finally {
    lock.releaseLock();
  }
}

function ensureOrderColumn(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    return HEADERS.slice();
  }
  var headers = headerLabels(sheet);
  var next = withOrderHeader(headers);
  if (next.length === headers.length) return headers;
  sheet.getRange(1, next.length).setNumberFormat('@');
  sheet.getRange(1, next.length).setValue('Order ID');
  sheet.setFrozenRows(1);
  return next;
}

function headerLabels(sheet) {
  var width = sheet.getLastColumn();
  if (width < 1) return [];
  var raw = sheet.getRange(1, 1, 1, width).getValues()[0];
  var headers = [];
  for (var i = 0; i < raw.length; i++) headers.push(String(raw[i] || '').trim());
  while (headers.length && !headers[headers.length - 1]) headers.pop();
  return headers;
}

function findHeader(headers, names) {
  var wanted = {};
  for (var n = 0; n < names.length; n++) wanted[String(names[n]).toLowerCase()] = true;
  for (var i = 0; i < headers.length; i++) {
    if (wanted[String(headers[i] || '').toLowerCase()]) return i;
  }
  return -1;
}

function withOrderHeader(headers) {
  if (findHeader(headers, ORDER_HEADERS) >= 0) return headers.slice();
  var next = headers.slice();
  next.push('Order ID');
  return next;
}

function paymentRow(headers, body) {
  var row = [];
  for (var i = 0; i < headers.length; i++) row.push(paymentCell(headers[i], body || {}));
  return row;
}

function paymentCell(header, body) {
  var key = String(header || '').toLowerCase();
  var amount = body.amount === undefined || body.amount === null || body.amount === '' ? '' : body.amount;
  var orderId = body.orderId || body.order_id || '';
  var transactionId = body.transactionId || body.transaction_id || '';
  if (key === 'name' || key === 'full name') return body.name || '';
  if (key === 'email') return body.email || '';
  if (key === 'phone') return body.phone || '';
  if (key === 'amount' || key === 'amount (inr)') return amount;
  if (key === 'date') return body.date || '';
  if (key === 'time') return body.time || body.timestamp || body.date || '';
  if (key === 'timestamp') return body.timestamp || '';
  if (key === 'order id') return orderId;
  if (key === 'transaction id' || key === 'razorpay transaction id') return transactionId;
  return '';
}

function appendPayment(sheet, values) {
  var row = sheet.getLastRow() + 1;
  var range = sheet.getRange(row, 1, 1, values.length);
  var formats = [];
  for (var i = 0; i < values.length; i++) formats.push(typeof values[i] === 'number' ? 'General' : '@');
  range.setNumberFormats([formats]);
  range.setValues([values]);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

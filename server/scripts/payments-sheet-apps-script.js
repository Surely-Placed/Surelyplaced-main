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
 * That keeps the same /exec URL.
 *
 * POST JSON { action: "recordPayment", name, amount, date, orderId, transactionId, timestamp }.
 * orderId is the Razorpay order id shown on the receipt (order_…).
 * transactionId is the Razorpay payment id (pay_…).
 * timestamp is IST to the second, with offset, for example 2026-12-06 02:48:13 +05:30.
 * Columns: Name, Amount, Date, Order ID, Transaction ID, Timestamp.
 * An older header is extended in place. Existing payment rows are left as they are.
 * Timestamp is written as plain text so Sheets cannot shift the clock time.
 */
var SPREADSHEET_ID = '1ud82UUxVkMq_u2OGJFs6QeAfa-W9L-14Jp0O7zwCsAQ';
var HEADERS = ['Name', 'Amount', 'Date', 'Order ID', 'Transaction ID', 'Timestamp'];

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
    ensureHeaders(sheet);
    appendPayment(sheet, [
      body.name || '',
      body.amount === undefined || body.amount === null ? '' : body.amount,
      body.date || '',
      body.orderId || '',
      body.transactionId || '',
      body.timestamp || '',
    ]);
    return json({ ok: true, row: sheet.getLastRow() });
  } finally {
    lock.releaseLock();
  }
}

function appendPayment(sheet, values) {
  var row = sheet.getLastRow() + 1;
  var range = sheet.getRange(row, 1, 1, values.length);
  var formats = [];
  for (var i = 0; i < values.length; i++) formats.push(i === 1 ? 'General' : '@');
  range.setNumberFormats([formats]);
  range.setValues([values]);
}

function ensureHeaders(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    return;
  }
  var current = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  var same = true;
  for (var i = 0; i < HEADERS.length; i++) {
    if (String(current[i] || '') !== HEADERS[i]) same = false;
  }
  if (!same) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

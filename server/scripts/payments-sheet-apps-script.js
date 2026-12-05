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
 * POST JSON { action: "recordPayment", name, email, phone, transactionId, amount, time }.
 * Columns: Full name, Email, Phone, Razorpay transaction id, Amount (INR), Time.
 * An empty sheet gets that header row. A sheet that still has Name, Amount, Date
 * keeps those values and inserts Email, Phone and Razorpay transaction id after the name.
 */
var SPREADSHEET_ID = '1ud82UUxVkMq_u2OGJFs6QeAfa-W9L-14Jp0O7zwCsAQ';
var HEADERS = ['Full name', 'Email', 'Phone', 'Razorpay transaction id', 'Amount (INR)', 'Time'];

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.action !== 'recordPayment') return json({ ok: false, error: 'unknown_action' });
    return recordPayment(body);
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

function headerRow(sheet) {
  var width = Math.max(sheet.getLastColumn(), HEADERS.length);
  return sheet.getRange(1, 1, 1, width).getValues()[0].map(function (value) {
    return String(value || '');
  });
}

function headersMatch(current) {
  return HEADERS.every(function (header, index) {
    return current[index] === header;
  });
}

function ensureHeaders(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    return;
  }
  var current = headerRow(sheet);
  if (headersMatch(current)) return;
  var legacy = current[0] === 'Name' && current[1] === 'Amount' && current[2] === 'Date';
  if (legacy) {
    sheet.getRange(1, 1).setValue(HEADERS[0]);
    sheet.insertColumnsAfter(1, 3);
    sheet.getRange(1, 2, 1, 3).setValues([[HEADERS[1], HEADERS[2], HEADERS[3]]]);
    sheet.getRange(1, 5).setValue(HEADERS[4]);
    sheet.getRange(1, 6).setValue(HEADERS[5]);
    sheet.setFrozenRows(1);
    return;
  }
  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  sheet.setFrozenRows(1);
}

function recordPayment(body) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheets()[0];
    ensureHeaders(sheet);
    var amount = body.amount === undefined || body.amount === null ? '' : body.amount;
    sheet.appendRow([
      body.name || '',
      body.email || '',
      body.phone || '',
      body.transactionId || '',
      amount,
      body.time || body.date || '',
    ]);
    return json({ ok: true, row: sheet.getLastRow() });
  } finally {
    lock.releaseLock();
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

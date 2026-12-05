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
 * POST JSON { action: "recordPayment", name, amount, date }.
 * The first row written is Name, Amount, Date when the sheet is empty.
 */
var SPREADSHEET_ID = '1ud82UUxVkMq_u2OGJFs6QeAfa-W9L-14Jp0O7zwCsAQ';
var HEADERS = ['Name', 'Amount', 'Date'];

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
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.setFrozenRows(1);
    }
    sheet.appendRow([
      body.name || '',
      body.amount === undefined || body.amount === null ? '' : body.amount,
      body.date || '',
    ]);
    return json({ ok: true, row: sheet.getLastRow() });
  } finally {
    lock.releaseLock();
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

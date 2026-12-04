/**
 * Google Apps Script (Code.gs) for the "Surelyplaced Dubai Programme Leads" sheet, tab "Leads".
 * Paste into Extensions > Apps Script, then Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 *
 * The server POSTs { lead } after each /dubai eligibility step. Rows are upserted by lead id,
 * so step 2 updates the row written by step 1.
 */
var SHEET_NAME = 'Leads';
var HEADERS = [
  'lead id', 'timestamp', 'step',
  'name', 'email', 'country_code', 'phone', 'mobile',
  'city', 'role', 'experience', 'linkedin_url', 'notice_period', 'heard_from',
  'contact_consent', 'fee_ack', 'sms_consent', 'resume_filename',
  'source', 'created_at', 'updated_at',
];

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var lead = body.lead || {};
    if (!lead.id) return json({ ok: false, error: 'missing_id' });

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.setFrozenRows(1);
    }

    var row = HEADERS.map(function (h) {
      if (h === 'lead id') return lead.id;
      if (h === 'timestamp') return new Date();
      if (h === 'step') return lead.step_completed;
      var v = lead[h];
      return v === null || v === undefined ? '' : v;
    });

    var last = sheet.getLastRow();
    var found = 0;
    if (last > 1) {
      var ids = sheet.getRange(2, 1, last - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) {
        if (String(ids[i][0]) === String(lead.id)) { found = i + 2; break; }
      }
    }
    if (found) sheet.getRange(found, 1, 1, row.length).setValues([row]);
    else sheet.appendRow(row);

    return json({ ok: true, row: found || sheet.getLastRow() });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

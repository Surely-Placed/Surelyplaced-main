/**
 * Google Apps Script (Code.gs) for the "Surelyplaced Dubai Programme Leads" sheet, tab "Leads".
 * Paste into Extensions > Apps Script, then Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 *
 * Drive access must be granted once by the script owner, or every resume upload fails with
 * "You do not have permission to call DriveApp.getFolderById":
 *   1. In the Apps Script editor, pick the function "authorizeDrive" and click Run; approve the Drive permission.
 *   2. Deploy > Manage deployments > edit (pencil) > Version: New version > Deploy (keeps the same /exec URL).
 * The owner must be able to add files to the Drive folder RESUME_FOLDER_ID.
 *
 * Every POST carries { action }:
 * - action "uploadResume" { fileName, mimeType, content (base64) }: saves the resume to the Dubai Drive folder,
 *   shares it as "anyone with the link can view" and returns { ok, url }.
 * - otherwise { lead }: rows are upserted by lead id, so step 2 updates the row written by step 1.
 */
var SHEET_NAME = 'Leads';
var RESUME_FOLDER_ID = '1i938bR-lLP4RlmtOoPtWQpYNIIb01gqE';
var HEADERS = [
  'lead id', 'timestamp', 'step',
  'name', 'email', 'country_code', 'phone', 'mobile',
  'city', 'role', 'experience', 'linkedin_url', 'notice_period', 'heard_from',
  'contact_consent', 'fee_ack', 'sms_consent', 'resume_filename',
  'source', 'created_at', 'updated_at',
  'Resume Link',
];
var HEADER_FIELDS = { 'Resume Link': 'resume_url' };

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.action === 'uploadResume') return uploadResume(body);
    return syncLead(body.lead || {});
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

function uploadResume(body) {
  if (!body.content || !body.fileName) return json({ ok: false, error: 'missing_file' });
  var blob = Utilities.newBlob(
    Utilities.base64Decode(body.content),
    body.mimeType || 'application/octet-stream',
    String(body.fileName)
  );
  var file = DriveApp.getFolderById(RESUME_FOLDER_ID).createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (err) {
    // Link sharing can be blocked by Drive policy; the file is still saved and its link works for folder members.
  }
  return json({ ok: true, url: file.getUrl(), id: file.getId() });
}

/**
 * Run once from the editor to grant full Drive access (see the header). It writes and trashes a test file,
 * so Google asks for the write permission uploads need, not just read access.
 */
function authorizeDrive() {
  var folder = DriveApp.getFolderById(RESUME_FOLDER_ID);
  var probe = folder.createFile('drive-access-check.txt', 'ok');
  probe.setTrashed(true);
  Logger.log('Drive write access OK. Resume folder: ' + folder.getName());
}

function syncLead(lead) {
  if (!lead.id) return json({ ok: false, error: 'missing_id' });

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.setFrozenRows(1);
    } else if (sheet.getLastColumn() < HEADERS.length) {
      // Existing sheet: add any new header (e.g. "Resume Link") without touching existing columns.
      sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    }

    var row = HEADERS.map(function (h) {
      if (h === 'lead id') return lead.id;
      if (h === 'timestamp') return new Date();
      if (h === 'step') return lead.step_completed;
      var v = lead[HEADER_FIELDS[h] || h];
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
  } finally {
    lock.releaseLock();
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

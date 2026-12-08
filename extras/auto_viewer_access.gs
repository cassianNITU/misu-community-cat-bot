/**
 * Optional Helper: Auto-configure Google Sheets Viewer access for community transparency.
 * Drop into the same Apps Script project alongside Code.gs (no duplicate global symbols).
 * License: MIT (2026)
 */

/**
 * Sets the Spreadsheet sharing to "Anyone with the link -> Viewer" (read-only)
 * and updates `Link_Sheet_Public` in the `Config` tab.
 */
function configurePublicViewerAccess() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Open this script from a container-bound Google Spreadsheet.');
  }

  const file = DriveApp.getFileById(ss.getId());
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  const viewerUrl = 'https://docs.google.com/spreadsheets/d/' + ss.getId() + '/edit?usp=sharing';
  updateConfigLink_(ss, viewerUrl);
  Logger.log('Public Viewer access enabled: ' + viewerUrl);
  return viewerUrl;
}

/**
 * Alternative privacy-first mode: keep the sheet private and add specific
 * neighbor email addresses as read-only Viewers.
 *
 * @param {string[]} emails Array of neighbor Google email addresses
 */
function grantNeighborViewerAccess(emails) {
  if (!Array.isArray(emails) || emails.length === 0) {
    throw new Error('Provide a non-empty array of email addresses.');
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Open this script from a container-bound Google Spreadsheet.');
  }

  const cleanEmails = emails
    .map(function(e) { return String(e || '').trim(); })
    .filter(function(e) { return e.indexOf('@') !== -1; });

  if (cleanEmails.length > 0) {
    ss.addViewers(cleanEmails);
  }

  const viewerUrl = ss.getUrl();
  updateConfigLink_(ss, viewerUrl);
  Logger.log('Added ' + cleanEmails.length + ' read-only viewers.');
  return cleanEmails.length;
}

function updateConfigLink_(ss, url) {
  const cfgSheet = ss.getSheetByName('Config');
  if (!cfgSheet || cfgSheet.getLastRow() <= 1) return;

  const data = cfgSheet.getDataRange().getValues();
  for (let r = 1; r < data.length; r++) {
    if (String(data[r][0] || '').trim().toLowerCase() === 'link_sheet_public') {
      cfgSheet.getRange(r + 1, 2).setValue(url);
      return;
    }
  }
  cfgSheet.appendRow(['Link_Sheet_Public', url, 'Link public Viewer către acest Spreadsheet']);
}

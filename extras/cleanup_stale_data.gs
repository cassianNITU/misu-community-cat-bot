/**
 * Optional Helper: Scheduled cleanup wrapper and stale-data maintenance.
 * Delegates to curataDateNerelevante() in Code.gs when present, or runs an
 * equivalent standalone cleanup with hard safety guards preserving Donatii_Bani and Vizite_Vet.
 * License: MIT (2026)
 */

/**
 * Runs stale-data cleanup with minimum safety floors and preserves
 * Donatii_Bani (financial history) and Vizite_Vet (medical history).
 */
function runStaleDataCleanup() {
  if (typeof curataDateNerelevante === 'function') {
    return curataDateNerelevante();
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Open this script from a container-bound Google Spreadsheet.');
  }

  const now = new Date();
  const retentieZile = Math.max(getExtrasConfigNumber_(ss, 'retentie_jurnal_zile', 60), 7);
  const stergeNeconfirmateZile = Math.max(getExtrasConfigNumber_(ss, 'sterge_neconfirmate_zile', 7), 1);

  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const summary = { deletedFeeding: 0, deletedLimits: 0, deletedProactive: 0 };

    summary.deletedFeeding = pruneSheetByAge_(ss.getSheetByName('Jurnal_Hranire'), now, retentieZile, function(row, ageDays) {
      const confirmed = String(row[6]).toUpperCase() === 'TRUE';
      return (!confirmed && ageDays > stergeNeconfirmateZile) || ageDays > retentieZile;
    });

    const limitDays = Math.max(Math.min(retentieZile, 30), 2);
    summary.deletedLimits = pruneSheetByAge_(ss.getSheetByName('Limite_Zi'), now, limitDays, function(_, ageDays) {
      return ageDays > limitDays;
    });

    summary.deletedProactive = pruneSheetByAge_(ss.getSheetByName('Jurnal_Proactiv'), now, retentieZile, function(_, ageDays) {
      return ageDays > retentieZile;
    });

    // Hard safety guard: Donatii_Bani, Vizite_Vet, and Tratamente_Vet are NEVER purged here.
    Logger.log('Standalone cleanup finished (Donatii_Bani & Vizite_Vet preserved): ' + JSON.stringify(summary));
    return summary;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Installs a weekly Sunday 03:00 trigger for runStaleDataCleanup (idempotent).
 */
function installCleanupTrigger() {
  const existing = ScriptApp.getProjectTriggers();
  for (let i = 0; i < existing.length; i++) {
    if (existing[i].getHandlerFunction() === 'runStaleDataCleanup') {
      ScriptApp.deleteTrigger(existing[i]);
    }
  }

  ScriptApp.newTrigger('runStaleDataCleanup')
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.SUNDAY)
    .atHour(3)
    .create();

  Logger.log('Weekly cleanup trigger installed for runStaleDataCleanup.');
}

function pruneSheetByAge_(sheet, now, maxDays, shouldDeleteFn) {
  if (!sheet || sheet.getLastRow() <= 1) return 0;
  const data = sheet.getDataRange().getValues();
  let deleted = 0;
  for (let r = data.length - 1; r >= 1; r--) {
    const dt = data[r][0] instanceof Date ? data[r][0] : new Date(data[r][0]);
    if (isNaN(dt.getTime())) continue;
    const ageDays = (now.getTime() - dt.getTime()) / 86400000;
    if (shouldDeleteFn(data[r], ageDays)) {
      sheet.deleteRow(r + 1);
      deleted++;
    }
  }
  return deleted;
}

function getExtrasConfigNumber_(ss, keyLower, fallback) {
  const cfgSheet = ss.getSheetByName('Config');
  if (!cfgSheet || cfgSheet.getLastRow() <= 1) return fallback;
  const data = cfgSheet.getDataRange().getValues();
  for (let r = 1; r < data.length; r++) {
    if (String(data[r][0] || '').trim().toLowerCase() === keyLower) {
      const n = Number(data[r][1]);
      return isNaN(n) ? fallback : n;
    }
  }
  return fallback;
}

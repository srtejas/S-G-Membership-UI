/**
 * Slide & Glide - Kids Play & Party Area, Nagarbhavi
 * Daily Automatic Membership Expiry Script (Google Apps Script)
 *
 * SETUP:
 * 1. Open your Google Sheet -> Extensions -> Apps Script.
 * 2. Delete any placeholder code and paste this entire file.
 * 3. Click Save, choose "autoExpireMembers" in the toolbar, and click Run once
 *    to authorize Google Sheets access and verify it runs cleanly.
 * 4. Choose "setupDailyTrigger" in the toolbar and click Run once to schedule
 *    it automatically every night at 12:15 AM IST (Asia/Kolkata).
 */

var TIMEZONE = 'Asia/Kolkata';

function findSheetByKeyword_(ss, preferredName, keyword) {
  var sheets = ss.getSheets();
  var lowerPref = preferredName.toLowerCase();
  for (var i = 0; i < sheets.length; i++) {
    if (sheets[i].getName().trim().toLowerCase() === lowerPref) {
      return sheets[i];
    }
  }
  var lowerKey = keyword.toLowerCase();
  for (var j = 0; j < sheets.length; j++) {
    if (sheets[j].getName().toLowerCase().indexOf(lowerKey) !== -1) {
      return sheets[j];
    }
  }
  return null;
}

function normalizeHeader_(h) {
  return String(h || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function findCol_(headers, patterns, fallback) {
  for (var i = 0; i < headers.length; i++) {
    var h = normalizeHeader_(headers[i]);
    if (!h) continue;
    for (var p = 0; p < patterns.length; p++) {
      if (patterns[p].test(h)) return i;
    }
  }
  return fallback;
}

function toISODateIST_(value) {
  if (value === null || value === undefined || value === '') return '';
  if (Object.prototype.toString.call(value) === '[object Date]') {
    if (isNaN(value.getTime())) return '';
    return Utilities.formatDate(value, TIMEZONE, 'yyyy-MM-dd');
  }
  var str = String(value).trim();
  if (!str) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  // Handle DD/MM/YYYY or DD-MM-YYYY (India format)
  var dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    var first = Number(dmy[1]);
    var second = Number(dmy[2]);
    var year = Number(dmy[3]);
    var day = second > 12 ? second : first;
    var month = second > 12 ? first : second;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return (
        year +
        '-' +
        String(month).padStart(2, '0') +
        '-' +
        String(day).padStart(2, '0')
      );
    }
  }

  var parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, TIMEZONE, 'yyyy-MM-dd');
  }
  return '';
}

function formatIndianPhoneText_(val) {
  var str = String(val || '').trim();
  if (!str) return '';
  var digits = str.replace(/[^0-9]/g, '');
  if (digits.indexOf('0091') === 0 && digits.length >= 14) {
    digits = digits.slice(4);
  } else if (digits.indexOf('91') === 0 && digits.length >= 12) {
    digits = digits.slice(2);
  } else if (digits.indexOf('0') === 0 && digits.length === 11) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    // Prefix with apostrophe so Google Sheets keeps it as plain text
    return "'+91 " + digits.slice(0, 5) + ' ' + digits.slice(5);
  }
  return str.indexOf('+') === 0 ? "'" + str : str;
}

function autoExpireMembers() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    Logger.log('Another auto-expire run is already in progress. Skipping.');
    return;
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var activeSheet = findSheetByKeyword_(ss, 'Active Members', 'active');
    var expiredSheet = findSheetByKeyword_(ss, 'Expired Members', 'expired');
    var logSheet = findSheetByKeyword_(ss, 'Session Log', 'log');

    if (!activeSheet || !expiredSheet) {
      Logger.log('Missing Active Members or Expired Members tab.');
      return;
    }

    var lastRow = activeSheet.getLastRow();
    var lastCol = activeSheet.getLastColumn();
    if (lastRow < 2 || lastCol < 1) {
      Logger.log('No active member rows to check.');
      return;
    }

    var allValues = activeSheet.getRange(1, 1, lastRow, lastCol).getValues();
    var headers = allValues[0];

    var col = {
      id: findCol_(headers, [/memberid/, /^id$/, /cardid/, /passid/], 0),
      name: findCol_(headers, [/fullname/, /membername/, /childname/, /kidname/, /^name$/], 1),
      phone: findCol_(headers, [/whatsapp/, /^wa/, /phone/, /mobile/, /mob/, /^ph/, /tel/, /contact/], 2),
      planSlot: findCol_(headers, [/planslot/, /slot/, /tier/], 3),
      planName: findCol_(headers, [/planname/, /membership/, /^plan$/, /package/], 4),
      sessionsUsed: findCol_(headers, [/sessionsused/, /hoursused/, /^used$/, /completed/], 6),
      startDate: findCol_(headers, [/startdate/, /joined/, /issued/, /^start$/, /^from$/], 8),
      expiryDate: findCol_(headers, [/expiry/, /enddate/, /validtill/, /validuntil/, /^end$/, /^expires/], 9),
      notes: findCol_(headers, [/note/, /remark/, /comment/], 11),
    };

    var todayIST = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
    var timestampIST = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm');
    var rowsToDelete = [];
    var expiredAppendRows = [];
    var logAppendRows = [];

    for (var r = 1; r < allValues.length; r++) {
      var row = allValues[r];
      var id = String(row[col.id] || '').trim();
      var name = String(row[col.name] || '').trim();
      if (!id && !name) continue;

      var expiryISO = toISODateIST_(row[col.expiryDate]);
      // Only move rows with a valid expiry date strictly BEFORE today (IST)
      if (!expiryISO || expiryISO >= todayIST) continue;

      var startISO = toISODateIST_(row[col.startDate]);
      var planName = String(row[col.planName] || row[col.planSlot] || '').trim();
      var sessionsCompleted = Number(row[col.sessionsUsed] || 0) || 0;
      var notes = String(row[col.notes] || '').trim();

      expiredAppendRows.push([
        id,
        name,
        formatIndianPhoneText_(row[col.phone]),
        planName,
        sessionsCompleted,
        startISO,
        expiryISO,
        'End date passed (auto-moved)',
        notes,
      ]);

      logAppendRows.push([
        timestampIST,
        id,
        name,
        planName,
        'Auto-moved to Expired (ended ' + expiryISO + ')',
        'Apps Script (Daily)',
      ]);

      // 1-indexed sheet row number
      rowsToDelete.push(r + 1);
    }

    if (rowsToDelete.length === 0) {
      Logger.log('No past-date active members found for ' + todayIST + '.');
      return;
    }

    // Append to Expired Members
    var expLastRow = expiredSheet.getLastRow();
    expiredSheet
      .getRange(expLastRow + 1, 1, expiredAppendRows.length, 9)
      .setValues(expiredAppendRows);

    // Append audit entries to Session Log if available
    if (logSheet && logAppendRows.length > 0) {
      var logLastRow = logSheet.getLastRow();
      logSheet
        .getRange(logLastRow + 1, 1, logAppendRows.length, 6)
        .setValues(logAppendRows);
    }

    // Delete from bottom to top so row numbers stay accurate
    for (var d = rowsToDelete.length - 1; d >= 0; d--) {
      activeSheet.deleteRow(rowsToDelete[d]);
    }

    Logger.log('Auto-moved ' + rowsToDelete.length + ' expired member(s) on ' + todayIST + '.');
  } finally {
    lock.releaseLock();
  }
}

/**
 * Run this function ONCE to install a daily midnight (12:15 AM IST) trigger.
 * Re-running safely replaces any previous trigger for autoExpireMembers.
 */
function setupDailyTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'autoExpireMembers') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger('autoExpireMembers')
    .timeBased()
    .everyDays(1)
    .atHour(0)
    .nearMinute(15)
    .inTimezone(TIMEZONE)
    .create();
  Logger.log('Daily trigger created for autoExpireMembers at ~12:15 AM IST.');
}

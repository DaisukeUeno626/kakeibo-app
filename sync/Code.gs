const SPREADSHEET_ID = 'YOUR_SPREADSHEET_ID';
const SHEET_NAME = '支出記録';
const HEADERS = ['id', 'date', 'category', 'description', 'amount', 'createdAt'];
const MAX_DESCRIPTION = 50;
const MAX_CATEGORY = 30;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CATEGORIES = ['食費', '日用品', '交通費', '趣味・娯楽', '住まい', '光熱費', '通信費', '医療', 'その他'];
const FAVICON_URL = 'https://cdnjs.cloudflare.com/ajax/libs/twemoji/14.0.2/72x72/1f4d2.png';

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('ちいさな家計簿')
    .setFaviconUrl(FAVICON_URL);
}

function getEntries() {
  const sheet = getLedgerSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  return sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues()
    .map(rowToEntry_)
    .filter(Boolean)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
}

function addEntry(input) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const entry = validateEntry_(input);
    const sheet = getLedgerSheet_();
    const id = Utilities.getUuid();
    const createdAt = new Date().toISOString();
    // Guard formula-like input explicitly as well as setting the cell format.
    const safeDescription = /^[=+\-@]/.test(entry.description) ? "'" + entry.description : entry.description;
    sheet.getRange(sheet.getLastRow() + 1, 1, 1, 4).setNumberFormat('@');
    sheet.getRange(sheet.getLastRow() + 1, 1, 1, HEADERS.length).setValues([[id, entry.date, entry.category, safeDescription, entry.amount, createdAt]]);
    return { id: id, date: entry.date, category: entry.category, description: entry.description, amount: entry.amount, createdAt: createdAt };
  } finally {
    lock.releaseLock();
  }
}

function deleteEntry(id) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const cleanId = requireText_(id, 'id', 80);
    const sheet = getLedgerSheet_();
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) throw new Error('指定された記録が見つかりません。');
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
    for (let i = 0; i < ids.length; i++) {
      if (ids[i][0] === cleanId) {
        sheet.deleteRow(i + 2);
        return { deleted: true, id: cleanId };
      }
    }
    throw new Error('指定された記録が見つかりません。');
  } finally {
    lock.releaseLock();
  }
}

function getLedgerSheet_() {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);
  if (sheet.getMaxColumns() < HEADERS.length) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), HEADERS.length - sheet.getMaxColumns());
  }
  const headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
  const current = headerRange.getDisplayValues()[0];
  if (current.some((value, index) => value !== HEADERS[index])) headerRange.setValues([HEADERS]);
  // Keep all user-controlled columns plain text; amount remains numeric for reliable aggregation.
  sheet.getRange(1, 1, Math.max(sheet.getMaxRows(), 1), 4).setNumberFormat('@');
  sheet.getRange(1, 6, Math.max(sheet.getMaxRows(), 1), 1).setNumberFormat('@');
  return sheet;
}

function validateEntry_(input) {
  if (!input || typeof input !== 'object') throw new Error('入力が不正です。');
  const date = requireText_(input.date, '日付', 10);
  const category = requireText_(input.category, 'カテゴリ', MAX_CATEGORY);
  const description = requireText_(input.description, '内容', MAX_DESCRIPTION);
  if (!DATE_RE.test(date)) throw new Error('日付の形式が不正です。');
  const parsed = new Date(date + 'T00:00:00Z');
  if (isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) throw new Error('実在する日付を入力してください。');
  if (CATEGORIES.indexOf(category) === -1) throw new Error('カテゴリが不正です。');
  const amount = Number(input.amount);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 999999999) throw new Error('金額は1円以上999,999,999円以下の整数で入力してください。');
  return { date: date, category: category, description: description, amount: amount };
}

function requireText_(value, label, maxLength) {
  if (typeof value !== 'string') throw new Error(label + 'が不正です。');
  const text = value.trim();
  if (!text || text.length > maxLength || /[\u0000-\u001f\u007f]/.test(text)) throw new Error(label + 'を正しく入力してください。');
  return text;
}

function rowToEntry_(row) {
  const id = String(row[0] || '').trim();
  const date = String(row[1] || '').trim();
  const category = String(row[2] || '').trim();
  const description = String(row[3] || '').trim();
  const amount = Number(row[4]);
  const createdAt = String(row[5] || '').trim();
  if (!id || !DATE_RE.test(date) || !description || !Number.isSafeInteger(amount) || amount < 1) return null;
  return { id: id, date: date, category: category || 'その他', description: description, amount: amount, createdAt: createdAt };
}

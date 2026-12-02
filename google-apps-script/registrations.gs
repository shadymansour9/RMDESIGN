/**
 * RM Design Studio — course registrations report (Google Sheets)
 * ---------------------------------------------------------------
 * Receives the website's course form (doPost — the same URL the site already uses)
 * and keeps a designed, lean CRM-style report:
 *
 *   הרשמות  — title band + live KPI strip, one row per lead (12 columns):
 *             date · name · phone (click → WhatsApp) · email · course · group · status ·
 *             price · payment 1 · payment 2 · balance (✓ paid / ₪ missing) · notes
 *   סיכום   — per course & group: leads, contacted, enrolled, paid ₪, missing ₪, conversion
 *   הגדרות  — per course: currently open group + course price (filled into new leads)
 *
 * The old tab (Sheet1) is NEVER modified or deleted. "ייבא מהגיליון הישן" only reads it.
 * The website sends: name, email, phone, course, course_label, message (+ subject/title…).
 * Nothing on the website needs to change. Setup: see README.md in this folder.
 */

const CFG = {
  SHEET: "הרשמות",
  SUMMARY: "סיכום",
  SETTINGS: "הגדרות",
  OLD_SHEET: "Sheet1",
  // Leave empty when this script is opened from the sheet itself (Extensions → Apps Script).
  SPREADSHEET_ID: "",
  // Rows prepared up front with dropdowns / formats (also covers rows typed by hand).
  PREPARED_ROWS: 400,
};

const THEME = {
  title: "דוח הרשמות לקורסים · RM Design Studio",
  ink: "#1A1A1A",
  header: "#8E6A3F",
  soft: "#F3EADF",
  band: "#FAF7F2",
  line: "#E2DACE",
  mute: "#8A857E",
};

const HEADER_ROW = 4;
const FIRST = HEADER_ROW + 1;

const COLS = [
  { key: "date", title: "תאריך פנייה", width: 130 },
  { key: "name", title: "שם מלא", width: 165 },
  { key: "phone", title: "טלפון  (לחיצה = וואטסאפ)", width: 135 },
  { key: "email", title: "אימייל", width: 215 },
  { key: "course", title: "קורס", width: 165 },
  { key: "group", title: "קבוצה", width: 70 },
  { key: "status", title: "סטטוס", width: 130 },
  { key: "price", title: "מחיר ₪", width: 90 },
  { key: "pay1", title: "תשלום 1", width: 90 },
  { key: "pay2", title: "תשלום 2", width: 90 },
  { key: "balance", title: "יתרה", width: 105 },
  { key: "notes", title: "הערות", width: 330 },
];

const C = {};
COLS.forEach((c, i) => { C[c.key] = i + 1; });
const N_COLS = COLS.length;

const STATUS = {
  NEW: "חדש",
  CONTACTED: "נוצר קשר",
  WAIT_PAY: "ממתין לתשלום",
  ENROLLED: "רשום ✓",
  NOT_RELEVANT: "לא רלוונטי",
};
const STATUS_LIST = [STATUS.NEW, STATUS.CONTACTED, STATUS.WAIT_PAY, STATUS.ENROLLED, STATUS.NOT_RELEVANT];
const STATUS_COLORS = {
  [STATUS.NEW]: ["#FFF4D6", "#6B5310"],
  [STATUS.CONTACTED]: ["#E6EEFB", "#1F4483"],
  [STATUS.WAIT_PAY]: ["#FDE8D2", "#83470F"],
  [STATUS.ENROLLED]: ["#C6E8CD", "#11461B"],
  [STATUS.NOT_RELEVANT]: ["#EEEEEE", "#8A8A8A"],
};
const PAID_LABEL = "✓ שולם";

/* =========================================================
   Website → sheet
   ========================================================= */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const p = (e && e.parameter) || {};
    const ss = getSs_();
    const sh = ensureMainSheet_(ss);
    const course = String(p.course_label || p.course || "").trim();
    ensureCourseInSettings_(ss, course);
    const settings = courseSettings_(ss, course);
    const message = String(p.message || "").trim();

    const r = lastDataRow_(sh) + 1;
    writeLead_(sh, r, {
      date: new Date(),
      name: p.name,
      phone: p.phone,
      email: p.email,
      course,
      group: settings.group,
      price: settings.price,
      notes: message ? "מהאתר: " + message : "",
    });
    prepareRows_(sh, r, 1);
    refreshSummary_(ss);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return json_({ ok: true, service: "RM registrations" });
}

/** Writes one complete lead row (values + per-row formulas). */
function writeLead_(sh, r, d) {
  const row = new Array(N_COLS).fill("");
  row[C.date - 1] = d.date || "";
  row[C.name - 1] = safe_(d.name);
  row[C.phone - 1] = phoneCell_(d.phone);
  row[C.email - 1] = safe_(d.email);
  row[C.course - 1] = safe_(d.course);
  row[C.group - 1] = d.group === undefined ? "" : d.group;
  row[C.status - 1] = d.status || STATUS.NEW;
  row[C.price - 1] = d.price === undefined ? "" : d.price;
  row[C.notes - 1] = safe_(d.notes);
  row[C.balance - 1] = balanceFormula_(r);
  sh.getRange(r, 1, 1, N_COLS).setValues([row]);
}

/** "✓ שולם" when fully paid, otherwise the missing amount (blank if no price and nothing paid). */
function balanceFormula_(r) {
  const L = (k) => columnLetter_(C[k]) + r;
  const paid = `SUM(${L("pay1")}:${L("pay2")})`;
  return `=IF(${L("price")}="",IF(${paid}>0,"${PAID_LABEL}",""),IF(${paid}>=${L("price")},"${PAID_LABEL}",${L("price")}-${paid}))`;
}

/** Phone shown as the number itself, clickable → WhatsApp chat. */
function phoneCell_(raw) {
  const phone = normalizePhone_(raw);
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 9) return "'" + phone;
  const intl = digits.startsWith("972") ? digits : digits.startsWith("0") ? "972" + digits.slice(1) : digits;
  return `=HYPERLINK("https://wa.me/${intl}","${phone.replace(/"/g, "")}")`;
}

/* =========================================================
   Manual edits: formulas, status and summary update themselves
   ========================================================= */
function onEdit(e) {
  if (!e || !e.range) return;
  const sh = e.range.getSheet();
  const ss = e.source;
  if (sh.getName() !== CFG.SHEET) return;

  const r0 = Math.max(FIRST, e.range.getRow());
  const r1 = e.range.getLastRow();
  if (r1 < FIRST) return;
  const c0 = e.range.getColumn();
  const c1 = e.range.getLastColumn();
  const touches = (col) => col >= c0 && col <= c1;

  const values = sh.getRange(r0, 1, r1 - r0 + 1, N_COLS).getValues();
  values.forEach((vals, i) => {
    const r = r0 + i;
    const v = (k) => vals[C[k] - 1];
    if (!v("name") && !v("phone") && !v("email")) return;

    // A row typed by hand: give it the balance formula, a status and a date.
    if (!sh.getRange(r, C.balance).getFormula()) {
      sh.getRange(r, C.balance).setFormula(balanceFormula_(r));
      if (!v("status")) sh.getRange(r, C.status).setValue(STATUS.NEW);
      if (!v("date")) sh.getRange(r, C.date).setValue(new Date());
    }
    // Phone typed by hand → make it clickable again.
    if (touches(C.phone) && v("phone") && !sh.getRange(r, C.phone).getFormula()) {
      const cell = phoneCell_(v("phone"));
      if (cell.charAt(0) === "=") sh.getRange(r, C.phone).setFormula(cell);
    }
    // Course typed by hand → group and price from settings.
    if (touches(C.course) && v("course")) {
      ensureCourseInSettings_(ss, String(v("course")));
      const s = courseSettings_(ss, String(v("course")));
      if (v("group") === "" && s.group !== "") sh.getRange(r, C.group).setValue(s.group);
      if (v("price") === "" && s.price !== "") sh.getRange(r, C.price).setValue(s.price);
    }
    // A payment means the student registered.
    if ((touches(C.pay1) || touches(C.pay2)) && (Number(v("pay1")) || 0) + (Number(v("pay2")) || 0) > 0) {
      const cur = v("status");
      if (!cur || cur === STATUS.NEW || cur === STATUS.CONTACTED || cur === STATUS.WAIT_PAY) {
        sh.getRange(r, C.status).setValue(STATUS.ENROLLED);
      }
    }
  });

  const summaryCols = [C.name, C.phone, C.email, C.course, C.group, C.status, C.price, C.pay1, C.pay2];
  if (summaryCols.some(touches)) refreshSummary_(ss);
}

/* =========================================================
   Menu
   ========================================================= */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("RM הרשמות")
    .addItem("סדר / עצב את הדוח", "setup")
    .addItem("עדכן סיכום", "refreshSummaryMenu")
    .addSeparator()
    .addItem("ייבא פניות מהגיליון הישן…", "importOldSheet")
    .addToUi();
}

function refreshSummaryMenu() {
  refreshSummary_(getSs_());
  SpreadsheetApp.getActive().toast("הסיכום עודכן ✓", "RM הרשמות", 4);
}

/* =========================================================
   Setup (safe to run again any time — never touches Sheet1)
   ========================================================= */
function setup() {
  const ss = getSs_();
  const sh = ensureMainSheet_(ss);
  ensureSettingsSheet_(ss);
  const last = lastDataRow_(sh);
  if (last >= FIRST) {
    sh.getRange(FIRST, C.course, last - FIRST + 1, 1).getValues()
      .forEach(([c]) => ensureCourseInSettings_(ss, String(c || "").trim()));
  }
  prepareRows_(sh, FIRST, Math.max(CFG.PREPARED_ROWS, last - FIRST + 1));
  applyDesign_(sh);
  refreshSummary_(ss);
  try { SpreadsheetApp.getActive().toast("הדוח מסודר ✓", "RM הרשמות", 4); } catch (err) { /* run from editor */ }
}

/* =========================================================
   Main sheet
   ========================================================= */
function getSs_() {
  return CFG.SPREADSHEET_ID ? SpreadsheetApp.openById(CFG.SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
}

function ensureMainSheet_(ss) {
  const titles = COLS.map((c) => c.title);
  let sh = ss.getSheetByName(CFG.SHEET);

  // An earlier layout of this tab: rebuild it. Empty → replace; with data → keep it aside, renamed.
  if (sh) {
    const width = Math.max(N_COLS + 1, sh.getLastColumn() || 1);
    const current = sh.getRange(HEADER_ROW, 1, 1, width).getValues()[0];
    const same = current.slice(0, N_COLS).join("|") === titles.join("|") &&
      current.slice(N_COLS).every((x) => !String(x).trim());
    if (!same) {
      const hasData = sh.getLastRow() >= FIRST &&
        sh.getRange(FIRST, 1, sh.getLastRow() - FIRST + 1, 3).getValues().some((r) => r.some((x) => String(x).trim()));
      if (hasData) {
        sh.setName(CFG.SHEET + " (גרסה קודמת) " + Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), "dd-MM HH:mm"));
      } else {
        ss.deleteSheet(sh);
      }
      sh = null;
    }
  }

  if (!sh) {
    sh = ss.insertSheet(CFG.SHEET, 0);
    sh.getRange(HEADER_ROW, 1, 1, N_COLS).setValues([titles]);
    if (sh.getMaxColumns() > N_COLS) sh.deleteColumns(N_COLS + 1, sh.getMaxColumns() - N_COLS);
    prepareRows_(sh, FIRST, CFG.PREPARED_ROWS);
    applyDesign_(sh);
  }
  return sh;
}

function applyDesign_(sh) {
  sh.setRightToLeft(true);
  sh.setHiddenGridlines(true);
  sh.setTabColor(THEME.header);
  sh.setFrozenColumns(0); // merged title rows can't be split by frozen columns

  // Row 1 — title band
  sh.getRange(1, 1, 1, N_COLS).breakApart().merge().setValue(THEME.title)
    .setBackground(THEME.ink).setFontColor("#FFFFFF").setFontSize(16).setFontWeight("bold")
    .setHorizontalAlignment("center").setVerticalAlignment("middle");
  sh.setRowHeight(1, 48);

  // Row 2 — "updated" line (written by refreshSummary_)
  sh.getRange(2, 1, 1, N_COLS).breakApart().merge()
    .setFontColor(THEME.mute).setFontSize(10).setHorizontalAlignment("center").setVerticalAlignment("middle")
    .setBackground("#FFFFFF");
  sh.setRowHeight(2, 26);

  // Row 3 — live KPI strip
  const L = (k) => columnLetter_(C[k]);
  const rng = (k) => `${L(k)}${FIRST}:${L(k)}`;
  const kpi =
    `="פניות: "&COUNTA(${rng("name")})` +
    `&"     ·     נרשמו: "&COUNTIF(${rng("status")},"${STATUS.ENROLLED}")` +
    `&"     ·     שולם: ₪"&TEXT(SUM(${rng("pay1")})+SUM(${rng("pay2")}),"#,##0")` +
    `&"     ·     חסר לגבות: ₪"&TEXT(SUMIF(${rng("balance")},">0"),"#,##0")`;
  sh.getRange(3, 1, 1, N_COLS).breakApart().merge().setFormula(kpi)
    .setBackground(THEME.soft).setFontColor(THEME.ink).setFontSize(12).setFontWeight("bold")
    .setHorizontalAlignment("center").setVerticalAlignment("middle");
  sh.setRowHeight(3, 36);

  // Row 4 — column headers
  sh.getRange(HEADER_ROW, 1, 1, N_COLS)
    .setBackground(THEME.header).setFontColor("#FFFFFF").setFontWeight("bold").setFontSize(10)
    .setHorizontalAlignment("center").setVerticalAlignment("middle").setWrap(true);
  sh.setRowHeight(HEADER_ROW, 40);
  sh.setFrozenRows(HEADER_ROW);
  COLS.forEach((c, i) => sh.setColumnWidth(i + 1, c.width));

  // Alternating rows + thin borders
  sh.getBandings().forEach((b) => b.remove());
  const body = sh.getRange(HEADER_ROW, 1, sh.getMaxRows() - HEADER_ROW + 1, N_COLS);
  body.applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, true, false)
    .setHeaderRowColor(THEME.header).setFirstRowColor("#FFFFFF").setSecondRowColor(THEME.band);
  body.setBorder(true, true, true, true, true, true, THEME.line, SpreadsheetApp.BorderStyle.SOLID);

  applyConditionalColors_(sh);
  if (!sh.getFilter()) sh.getRange(HEADER_ROW, 1, sh.getMaxRows() - HEADER_ROW + 1, N_COLS).createFilter();
}

/** Dropdowns and number formats for rows [from, from + count). */
function prepareRows_(sh, from, count) {
  if (count < 1) return;
  const need = from + count - 1;
  if (sh.getMaxRows() < need) sh.insertRowsAfter(sh.getMaxRows(), need - sh.getMaxRows());
  const col = (k) => sh.getRange(from, C[k], count, 1);

  col("status").setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(STATUS_LIST, true).setAllowInvalid(false).build());
  col("group").setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberGreaterThan(0).setAllowInvalid(true)
      .setHelpText("מספר הקבוצה / המחזור, לדוגמה 3").build());
  const money = SpreadsheetApp.newDataValidation().requireNumberGreaterThanOrEqualTo(0).setAllowInvalid(false).build();
  ["price", "pay1", "pay2"].forEach((k) => col(k).setDataValidation(money).setNumberFormat("₪#,##0"));
  col("balance").setNumberFormat("₪#,##0");
  col("date").setNumberFormat("dd/MM/yyyy HH:mm");

  sh.getRange(from, 1, count, N_COLS).setVerticalAlignment("middle").setHorizontalAlignment("center").setFontSize(10);
  ["name", "course", "notes"].forEach((k) => col(k).setHorizontalAlignment("right"));
  col("email").setHorizontalAlignment("left");
  col("notes").setWrap(true);
  col("name").setFontWeight("bold");
  col("balance").setFontWeight("bold");
}

function applyConditionalColors_(sh) {
  const rows = sh.getMaxRows() - FIRST + 1;
  const L = (k) => columnLetter_(C[k]);
  const colRange = (k) => sh.getRange(FIRST, C[k], rows, 1);
  const rule = (formula, range, bg, fg, bold) => {
    const b = SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied(formula).setRanges([range]);
    if (bg) b.setBackground(bg);
    if (fg) b.setFontColor(fg);
    if (bold) b.setBold(true);
    return b.build();
  };
  const bal = `$${L("balance")}${FIRST}`;

  const rules = [];
  STATUS_LIST.forEach((s) => {
    rules.push(rule(`=$${L("status")}${FIRST}="${s}"`, colRange("status"), STATUS_COLORS[s][0], STATUS_COLORS[s][1], true));
  });
  rules.push(rule(`=${bal}="${PAID_LABEL}"`, colRange("balance"), "#DFF1E2", "#1E6B30", true));
  rules.push(rule(`=AND(ISNUMBER(${bal}),${bal}>0)`, colRange("balance"), "#FBE2E0", "#B3261E", true));
  rules.push(rule(`=$${L("status")}${FIRST}="${STATUS.NOT_RELEVANT}"`, sh.getRange(FIRST, 1, rows, N_COLS), null, "#A8A8A8", false));
  sh.setConditionalFormatRules(rules);
}

function lastDataRow_(sh) {
  const last = sh.getLastRow();
  if (last < FIRST) return HEADER_ROW;
  const vals = sh.getRange(FIRST, 1, last - FIRST + 1, C.email).getValues();
  for (let i = vals.length - 1; i >= 0; i--) {
    const v = vals[i];
    if (String(v[C.name - 1]).trim() || String(v[C.phone - 1]).trim() || String(v[C.email - 1]).trim()) return FIRST + i;
  }
  return HEADER_ROW;
}

function normalizePhone_(raw) {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) return "";
  const digits = s.replace(/\D/g, "");
  // Numbers saved as numbers lost their leading 0 (e.g. 546398285 → 0546398285).
  if (/^5\d{8}$/.test(digits)) return "0" + digits;
  if (/^0\d{8,9}$/.test(digits)) return digits;
  if (/^972\d{8,9}$/.test(digits)) return "0" + digits.slice(3);
  return s.replace(/^[=+\-@]+/, "+");
}

/* =========================================================
   Settings: open group + price per course
   ========================================================= */
function ensureSettingsSheet_(ss) {
  let sh = ss.getSheetByName(CFG.SETTINGS);
  if (!sh) {
    sh = ss.insertSheet(CFG.SETTINGS);
    sh.getRange(1, 1, 1, 4).setValues([["קורס", "קבוצה פתוחה כרגע", "מחיר הקורס ₪", "הסבר"]]);
    sh.getRange(2, 4).setValue(
      "פנייה חדשה מהאתר מקבלת אוטומטית את מספר הקבוצה ואת המחיר שכתובים כאן לקורס שלה.\n" +
      "כשנפתח מחזור חדש — מעדכנים כאן את המספר. שינוי כאן לא משנה שורות קיימות.");
    sh.setRightToLeft(true);
    sh.setHiddenGridlines(true);
    sh.getRange(1, 1, 1, 4).setBackground(THEME.ink).setFontColor("#FFFFFF").setFontWeight("bold")
      .setHorizontalAlignment("center");
    sh.setRowHeight(1, 34);
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 200);
    sh.setColumnWidth(2, 140);
    sh.setColumnWidth(3, 130);
    sh.setColumnWidth(4, 440);
    sh.getRange("D2").setWrap(true).setFontColor(THEME.mute).setVerticalAlignment("top");
    sh.getRange("C2:C200").setNumberFormat("₪#,##0");
    sh.getRange("B2:C200").setHorizontalAlignment("center");
    sh.setTabColor(THEME.mute);
  }
  return sh;
}

function ensureCourseInSettings_(ss, course) {
  if (!course) return;
  const sh = ensureSettingsSheet_(ss);
  const last = sh.getLastRow();
  const names = last >= 2 ? sh.getRange(2, 1, last - 1, 1).getValues().map(([n]) => norm_(n)) : [];
  if (names.indexOf(norm_(course)) >= 0) return;
  let r = 2;
  while (r <= last && String(sh.getRange(r, 1).getValue()).trim()) r++;
  sh.getRange(r, 1, 1, 2).setValues([[course, 1]]);
}

function courseSettings_(ss, course) {
  const sh = ss.getSheetByName(CFG.SETTINGS);
  const none = { group: "", price: "" };
  if (!sh || !course) return none;
  const last = sh.getLastRow();
  if (last < 2) return none;
  const hit = sh.getRange(2, 1, last - 1, 3).getValues().find(([n]) => norm_(n) === norm_(course));
  return hit ? { group: hit[1], price: hit[2] } : none;
}

/* =========================================================
   Summary per course & group
   ========================================================= */
function refreshSummary_(ss) {
  const main = ss.getSheetByName(CFG.SHEET);
  if (!main) return;
  const tz = ss.getSpreadsheetTimeZone();
  const stamp = Utilities.formatDate(new Date(), tz, "dd/MM/yyyy HH:mm");
  main.getRange(2, 1).setValue("עודכן " + stamp + "   ·   מתעדכן אוטומטית מהטופס באתר");

  let sh = ss.getSheetByName(CFG.SUMMARY);
  if (!sh) sh = ss.insertSheet(CFG.SUMMARY, 1);

  const last = lastDataRow_(main);
  const data = last >= FIRST ? main.getRange(FIRST, 1, last - FIRST + 1, N_COLS).getValues() : [];
  const blank = () => ({ leads: 0, contacted: 0, enrolled: 0, notRelevant: 0, paid: 0, missing: 0 });
  const groups = {};
  const totals = blank();

  data.forEach((row) => {
    const v = (k) => row[C[k] - 1];
    if (!v("name") && !v("phone") && !v("email")) return;
    const course = String(v("course") || "ללא קורס").trim();
    const group = v("group") === "" ? "—" : v("group");
    const key = course + "\u0000" + group;
    const g = groups[key] || (groups[key] = Object.assign({ course, group }, blank()));
    const status = v("status");
    const paid = (Number(v("pay1")) || 0) + (Number(v("pay2")) || 0);
    const price = Number(v("price")) || 0;
    const isStudent = status === STATUS.ENROLLED || paid > 0;
    [g, totals].forEach((t) => {
      t.leads += 1;
      if (status === STATUS.CONTACTED || status === STATUS.WAIT_PAY || status === STATUS.ENROLLED) t.contacted += 1;
      if (status === STATUS.ENROLLED) t.enrolled += 1;
      if (status === STATUS.NOT_RELEVANT) t.notRelevant += 1;
      t.paid += paid;
      if (isStudent && price > paid) t.missing += price - paid;
    });
  });

  const rows = Object.keys(groups).map((k) => groups[k]).sort((a, b) =>
    a.course === b.course
      ? String(a.group).localeCompare(String(b.group), "he", { numeric: true })
      : a.course.localeCompare(b.course, "he"));

  const header = ["קורס", "קבוצה", "פניות", "נוצר קשר", "נרשמו ✓", "לא רלוונטי", "שולם ₪", "חסר לגבות ₪", "% נרשמו"];
  const body = rows.map((g) => [g.course, g.group, g.leads, g.contacted, g.enrolled, g.notRelevant, g.paid, g.missing, g.leads ? g.enrolled / g.leads : 0]);
  const total = ["סה\"כ", "", totals.leads, totals.contacted, totals.enrolled, totals.notRelevant, totals.paid, totals.missing, totals.leads ? totals.enrolled / totals.leads : 0];
  const w = header.length;

  sh.clear();
  sh.getBandings().forEach((b) => b.remove());
  sh.setRightToLeft(true);
  sh.setHiddenGridlines(true);
  sh.setTabColor(THEME.ink);

  sh.getRange(1, 1, 1, w).breakApart().merge().setValue("סיכום הרשמות לפי קורס וקבוצה · RM Design Studio")
    .setBackground(THEME.ink).setFontColor("#FFFFFF").setFontSize(15).setFontWeight("bold")
    .setHorizontalAlignment("center").setVerticalAlignment("middle");
  sh.setRowHeight(1, 46);
  sh.getRange(2, 1, 1, w).breakApart().merge().setValue("עודכן " + stamp)
    .setFontColor(THEME.mute).setHorizontalAlignment("center");
  sh.getRange(3, 1, 1, w).breakApart().merge()
    .setValue(`פניות ${totals.leads}     ·     נרשמו ${totals.enrolled}     ·     שולם ₪${totals.paid.toLocaleString("en-US")}     ·     חסר לגבות ₪${totals.missing.toLocaleString("en-US")}`)
    .setBackground(THEME.soft).setFontWeight("bold").setFontSize(12).setHorizontalAlignment("center").setVerticalAlignment("middle");
  sh.setRowHeight(3, 34);

  sh.getRange(HEADER_ROW, 1, 1, w).setValues([header])
    .setBackground(THEME.header).setFontColor("#FFFFFF").setFontWeight("bold")
    .setHorizontalAlignment("center").setVerticalAlignment("middle").setWrap(true);
  sh.setRowHeight(HEADER_ROW, 36);
  sh.setFrozenRows(HEADER_ROW);

  const n = body.length;
  if (n) {
    sh.getRange(FIRST, 1, n, w).setValues(body).setHorizontalAlignment("center").setVerticalAlignment("middle");
    sh.getRange(FIRST, 1, n, 1).setHorizontalAlignment("right").setFontWeight("bold");
    sh.getRange(HEADER_ROW, 1, n + 1, w).applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, true, false)
      .setHeaderRowColor(THEME.header).setFirstRowColor("#FFFFFF").setSecondRowColor(THEME.band);
    sh.getRange(FIRST, 7, n, 1).setFontColor("#1E6B30").setFontWeight("bold");
    sh.getRange(FIRST, 8, n, 1).setFontColor("#B3261E").setFontWeight("bold");
  }
  const tr = FIRST + n;
  sh.getRange(tr, 1, 1, w).setValues([total])
    .setBackground(THEME.ink).setFontColor("#FFFFFF").setFontWeight("bold").setHorizontalAlignment("center");
  sh.setRowHeight(tr, 34);
  sh.getRange(FIRST, 7, n + 1, 2).setNumberFormat("₪#,##0");
  sh.getRange(FIRST, 9, n + 1, 1).setNumberFormat("0%");
  sh.getRange(HEADER_ROW, 1, n + 2, w).setBorder(true, true, true, true, true, true, THEME.line, SpreadsheetApp.BorderStyle.SOLID);
  sh.setColumnWidth(1, 200);
  for (let c = 2; c <= w; c++) sh.setColumnWidth(c, 105);
}

/* =========================================================
   Import from the old tab (read-only) — Sheet1 layout (the old doPost):
   A = date · B = name · C = email · D = phone · E = course · F = message
   ========================================================= */
function importOldSheet() {
  const ui = SpreadsheetApp.getUi();
  const ss = getSs_();
  const res = ui.prompt("ייבוא פניות מהגיליון הישן",
    `שם הלשונית הישנה (ברירת מחדל: ${CFG.OLD_SHEET}). הלשונית הישנה לא משתנה.`, ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const name = res.getResponseText().trim() || CFG.OLD_SHEET;
  const old = ss.getSheetByName(name);
  if (!old) { ui.alert(`לא נמצאה לשונית בשם "${name}".`); return; }

  const sh = ensureMainSheet_(ss);
  const existing = new Set();
  const lastNow = lastDataRow_(sh);
  if (lastNow >= FIRST) {
    sh.getRange(FIRST, 1, lastNow - FIRST + 1, C.email).getValues()
      .forEach((v) => existing.add(dupKey_(v[C.email - 1], v[C.phone - 1], v[C.name - 1])));
  }

  const values = old.getRange(1, 1, old.getLastRow(), 6).getValues();
  const leads = [];
  const skipped = [];
  values.forEach((r, i) => {
    const [date, nm, email, phone, course, message] = r;
    const hasEmail = String(email).indexOf("@") > 0;
    const hasPhone = String(phone).replace(/\D/g, "").length >= 8;
    if (!hasEmail && !hasPhone) {
      if (i > 0 && r.some((x) => String(x).trim())) skipped.push(i + 1);
      return;
    }
    const key = dupKey_(email, normalizePhone_(phone), nm);
    if (existing.has(key)) return;
    existing.add(key);
    leads.push({ date, name: nm, email, phone, course: String(course || "").trim(), message: String(message || "").trim(), row: i + 1 });
  });

  if (!leads.length) {
    ui.alert("לא נמצאו פניות חדשות לייבוא (אולי כבר יובאו).");
    return;
  }

  let r = lastDataRow_(sh) + 1;
  prepareRows_(sh, r, leads.length);
  leads.forEach((l) => {
    ensureCourseInSettings_(ss, l.course);
    const notes = [l.message ? "מהאתר: " + l.message : "", `יובא מ-${name}, שורה ${l.row}`].filter(Boolean).join(" · ");
    writeLead_(sh, r, {
      date: l.date || "",
      name: l.name,
      phone: l.phone,
      email: l.email,
      course: l.course,
      notes,
    });
    r++;
  });
  refreshSummary_(ss);

  let msg = `יובאו ${leads.length} פניות ✓\nהלשונית "${name}" לא שונתה.`;
  if (skipped.length) {
    msg += `\n\nשורות בלי שם/אימייל/טלפון (למשל רק סכומי תשלום) לא יובאו: ${skipped.join(", ")}.\n` +
      "את התשלומים מהן מעתיקים ידנית לעמודות תשלום 1–2 של התלמיד המתאים.";
  }
  ui.alert(msg);
}

/* =========================================================
   Helpers
   ========================================================= */
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Text from the public form must never become a formula. */
function safe_(v) {
  const s = String(v == null ? "" : v).trim().slice(0, 2000);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function dupKey_(email, phone, name) {
  const e = String(email || "").trim().toLowerCase();
  if (e) return "e:" + e;
  const p = String(phone || "").replace(/\D/g, "");
  if (p) return "p:" + p;
  return "n:" + String(name || "").trim().toLowerCase();
}

function norm_(s) {
  return String(s || "").trim().toLowerCase();
}

function columnLetter_(n) {
  let s = "";
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

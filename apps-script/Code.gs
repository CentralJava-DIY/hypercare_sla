/**
 * Konfigurasi nama sheet & sel target timestamp di DASHBOARD
 */
const DASHBOARD_SHEET = "DASHBOARD";
const BEFORE_SHEETS = ["NDD_Start", "Akan Oversla_Start", "Oversla_Start"];
const AFTER_SHEETS  = ["NDD_End", "Akan Oversla_End", "Oversla_End"];
const API_KEY = ""; // isi jika ingin mencocokkan APPS_SCRIPT_TOKEN di Cloudflare

const END_SHEET_MAP = {
  NDD: "NDD_End",
  AKOV: "Akan Oversla_End",
  OV: "Oversla_End"
};

/**
 * Kolom asli yang diekspor dari sheet *_End (tanpa kolom sintetis)
 */
const EXPORT_COLUMNS = [
  "CALCULATE_DATE",
  "BRANCH_CODE",
  "BRANCH_NAME",
  "RESI",
  "AREA LEAD",
  "PARTNER_NAME",
  "LAYANAN",
  "NILAI_COD",
  "TANGGAL_DUE_DATE_SLA",
  "STATUS_SLA",
  "USIA_OVER_SLA",
  "AGING_OVER_SLA",
  "STATUS_AKHIR_GERAI",
  "FLAGGING_ANT",
  "NIK_KURIR",
  "NAMA_KURIR",
  "JENIS_KURIR"
];

/**
 * Trigger otomatis saat data di sheet RAW diperbarui (termasuk paste massal)
 */
function onEdit(e) {
  if (!e || !e.range) return;

  const ss = e.source;
  const sheet = e.range.getSheet();
  const sheetName = sheet.getName();
  const editedRow = e.range.getRow();

  if (editedRow < 2) return;

  const dashboard = ss.getSheetByName(DASHBOARD_SHEET);
  if (!dashboard) return;

  const now = new Date();
  const tanggalWIB = Utilities.formatDate(now, "Asia/Jakarta", "yyyy-MM-dd");
  const jamWIB     = Utilities.formatDate(now, "Asia/Jakarta", "HH:mm:ss");

  if (BEFORE_SHEETS.includes(sheetName)) {
    dashboard.getRange("J7").setValue(tanggalWIB).setNumberFormat("@");
    dashboard.getRange("K7").setValue(jamWIB).setNumberFormat("@");
  }

  if (AFTER_SHEETS.includes(sheetName)) {
    dashboard.getRange("J7").setValue(tanggalWIB).setNumberFormat("@");
    dashboard.getRange("L7").setValue(jamWIB).setNumberFormat("@");
  }
}

/**
 * Menampilkan halaman Web App (index.html)
 */
function doGet() {
  return HtmlService.createHtmlOutputFromFile("index")
    .setTitle("Dashboard Monitoring SLA - Central Java")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

/**
 * Endpoint API untuk Cloudflare Pages Function (/api/export-end)
 */
function doPost(e) {
  try {
    const body = e && e.postData && e.postData.contents
      ? JSON.parse(e.postData.contents)
      : {};

    if (API_KEY && body.token !== API_KEY) {
      return jsonResponse_({ ok: false, error: "Unauthorized" });
    }

    if (body.action === "exportEnd") {
      const data = exportEndSource(
        body.category || "NDD",
        body.filterLead || "ALL",
        body.searchQuery || ""
      );
      return jsonResponse_({ ok: true, data: data });
    }

    // API refresh dashboard: membaca ulang ringkasan dari Google Sheets.
    if (body.action === "getDashboard") {
      const data = getDashboardData();
      return jsonResponse_({
        ok: true,
        data: data,
        refreshedAt: Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss")
      });
    }

    return jsonResponse_({ ok: false, error: "Unknown action" });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Mengambil ringkasan data dari sheet DASHBOARD
 */
function getDashboardData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(DASHBOARD_SHEET);
  if (!sheet) {
    throw new Error("Sheet '" + DASHBOARD_SHEET + "' tidak ditemukan.");
  }

  const timestamps = {
    dateReport: sheet.getRange("J7").getDisplayValue() || "-",
    beforeTime: sheet.getRange("K7").getDisplayValue() || "15:00",
    afterTime:  sheet.getRange("L7").getDisplayValue() || "16:30"
  };

  const kpiRaw = sheet.getRange("B6:H10").getDisplayValues();
  const kpiHeaders = kpiRaw[0];
  const kpiRows = kpiRaw.slice(1).filter(r => r[0] !== "");

  const regionRaw = sheet.getRange("B13:N21").getDisplayValues();
  const regionHeaders = regionRaw[0];
  const regionRows = regionRaw.slice(1).filter(r => r[0] !== "");

  const lastRow = sheet.getLastRow();
  let geraiHeaders = [];
  let geraiRows = [];
  if (lastRow >= 26) {
    const geraiRaw = sheet.getRange("B25:P" + Math.min(lastRow, 147)).getDisplayValues();
    geraiHeaders = geraiRaw[0];
    geraiRows = geraiRaw.slice(1).filter(r => r[0] !== "");
  }

  const endCounts = getEndSheetCounts_();

  return {
    timestamps,
    endCounts,
    kpiHeaders,
    kpiRows,
    regionHeaders,
    regionRows,
    geraiHeaders,
    geraiRows
  };
}

/** Hitung jumlah RESI aktual pada setiap sheet End. */
function getEndSheetCounts_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const counts = {};
  Object.keys(END_SHEET_MAP).forEach(function(key) {
    const sheet = ss.getSheetByName(END_SHEET_MAP[key]);
    if (!sheet || sheet.getLastRow() < 2) { counts[key] = 0; return; }
    const values = sheet.getDataRange().getDisplayValues();
    const headers = values[0].map(h => String(h).trim().toUpperCase());
    const resiIndex = headers.indexOf("RESI");
    if (resiIndex < 0) { counts[key] = 0; return; }
    let count = 0;
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][resiIndex] || "").trim() !== "") count++;
    }
    counts[key] = count;
  });
  counts.ALL = counts.NDD + counts.AKOV + counts.OV;
  return counts;
}
/**
 * Export data resi ASLI dari sheet *_End (hanya untuk Level Gerai)
 */
function exportEndSource(category, filterLead, searchQuery) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const targetKeys = category === "ALL" ? ["NDD", "AKOV", "OV"] : [category];
  const leadFilter = (filterLead || "ALL").trim();
  const query = (searchQuery || "").trim().toLowerCase();

  const headers = ["SUMBER_SHEET"].concat(EXPORT_COLUMNS);
  const rows = [];

  targetKeys.forEach(function(key) {
    const sheetName = END_SHEET_MAP[key];
    if (!sheetName) return;

    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      throw new Error("Sheet sumber '" + sheetName + "' tidak ditemukan.");
    }

    const lastRow = sheet.getLastRow();
    const lastCol = sheet.getLastColumn();
    if (lastRow < 2 || lastCol < 1) return;

    const values = sheet.getRange(1, 1, lastRow, lastCol).getDisplayValues();
    const rawHeaders = values[0].map(h => String(h).trim());

    const colIdxMap = {};
    EXPORT_COLUMNS.forEach(col => {
      colIdxMap[col] = rawHeaders.indexOf(col);
    });

    const idxBranch = rawHeaders.indexOf("BRANCH_NAME");
    const idxLead   = rawHeaders.indexOf("AREA LEAD");
    const idxResi   = colIdxMap["RESI"];

    for (let i = 1; i < values.length; i++) {
      const r = values[i];
      const branchVal = idxBranch >= 0 ? String(r[idxBranch]).trim() : "";
      const leadVal   = idxLead >= 0 ? String(r[idxLead]).trim() : "";
      const resiVal   = idxResi >= 0 ? String(r[idxResi]).trim() : "";

      if (!branchVal && !resiVal) continue;

      if (leadFilter !== "ALL" && leadVal !== leadFilter) continue;
      if (query && branchVal.toLowerCase().indexOf(query) === -1 && leadVal.toLowerCase().indexOf(query) === -1) {
        continue;
      }

      const outRow = [sheetName];
      EXPORT_COLUMNS.forEach(col => {
        const idx = colIdxMap[col];
        outRow.push(idx >= 0 ? String(r[idx]) : "");
      });
      rows.push(outRow);
    }
  });

  const escapeCsv = val => '"' + String(val).replace(/"/g, '""') + '"';
  const csvLines = [headers.map(escapeCsv).join(",")];
  rows.forEach(row => csvLines.push(row.map(escapeCsv).join(",")));

  const suffixLead = leadFilter === "ALL" ? "ALL" : leadFilter.replace(/\s+/g, "_");
  const dateStr = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyy-MM-dd");
  const fileName = "Resi_" + (category === "ALL" ? "SEMUA_END" : category + "_END") + "_" + suffixLead + "_" + dateStr + ".csv";

  return {
    fileName: fileName,
    rowCount: rows.length,
    csvContent: "\uFEFF" + csvLines.join("\r\n")
  };
}

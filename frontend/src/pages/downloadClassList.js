// downloadClassList.js
// Utility functions to download class lists as PDF-ready HTML or Excel (.xlsx)
// Usage: import { downloadFilledClassList, downloadEmptyClassList, downloadSubjectMarkSheetTemplate,
//                  downloadExcelClassList, downloadExcelSubjectMarkSheet } from './downloadClassList'

/**
 * Returns subjects array for a given class name based on school config
 */
export function getSubjectsForClass(className = "", settings = {}) {
  if (!className) return settings.subjects || [];
  const cls = className.toUpperCase().trim();

  // Pre-primary: BABY, MIDDLE, TOP, NURSERY
  if (["BABY", "MIDDLE", "TOP", "NURSERY"].some((n) => cls.includes(n))) {
    return (
      settings.classSubjects?.nursery || [
        "Numbers", "English", "Social Development",
        "Health Habits", "Reading", "Art", "Writing",
      ]
    );
  }

  // Lower Primary P1–P3
  if (/^P[.\s]?[123][A-Z]?$/.test(cls) || /^P(RIMARY)?[.\s]?[123][A-Z]?$/.test(cls)) {
    return (
      settings.classSubjects?.lower_primary || [
        "English", "Maths", "R.E", "Literacy I", "Literacy II",
      ]
    );
  }

  // Upper Primary P4–P7
  if (/^P[.\s]?[4567][A-Z]?$/.test(cls) || /^P(RIMARY)?[.\s]?[4567][A-Z]?$/.test(cls)) {
    return (
      settings.classSubjects?.upper_primary || [
        "SST", "Maths", "English", "Science",
      ]
    );
  }

  return settings.subjects || [];
}

function abbrev(subj) {
  const map = {
    Mathematics:"MTC", Maths:"MTC", "Social Studies":"SST", SST:"SST",
    Science:"SCI", English:"ENG", "Religious Education":"R.E", "R.E":"R.E",
    "Literacy I":"LIT I", "Literacy II":"LIT II", Numbers:"NUM",
    "Social Development":"SOC DEV", "Health Habits":"HEALTH",
    Reading:"READ", Art:"ART", Writing:"WRITE",
  };
  return map[subj] || subj.slice(0, 6).toUpperCase();
}

// ─────────────────────────────────────────────────────────────
// Grading scales (from school report card)
// ─────────────────────────────────────────────────────────────

/** Returns true if the class is a nursery / pre-primary class */
function isNurseryClass(className = "") {
  const cls = (className || "").toUpperCase().trim();
  return ["BABY", "MIDDLE", "TOP", "NURSERY"].some((n) => cls.includes(n));
}

/** P1–P7 grading scale */
function getGrade(mark) {
  const m = Number(mark);
  if (isNaN(m) || mark === "" || mark === null || mark === undefined) return "";
  if (m >= 95) return "D1";
  if (m >= 80) return "D2";
  if (m >= 70) return "C3";
  if (m >= 65) return "C4";
  if (m >= 60) return "C5";
  if (m >= 55) return "C6";
  if (m >= 50) return "P7";
  if (m >= 45) return "P8";
  return "F9";
}

/** Nursery section (Baby–Top) grading scale */
function getNurseryGrade(mark) {
  const m = Number(mark);
  if (isNaN(m) || mark === "" || mark === null || mark === undefined) return "";
  if (m >= 90) return "A+";
  if (m >= 80) return "A";
  if (m >= 70) return "B+";
  if (m >= 65) return "B";
  if (m >= 60) return "C+";
  if (m >= 55) return "C";
  if (m >= 50) return "D";
  if (m >= 45) return "E";
  return "F";
}

/** Auto-picks the correct grading function based on class name */
function getGradeForClass(mark, className) {
  return isNurseryClass(className) ? getNurseryGrade(mark) : getGrade(mark);
}

// ─────────────────────────────────────────────────────────────
// Shared calculation helpers (used by BOTH HTML and Excel)
// ─────────────────────────────────────────────────────────────

function calcStudentMetrics(student, subjects, markKey, aggKey, isEOT) {
  let totalAgg = 0;
  let totalMk = 0;
  let count = 0;
  let hasF9 = false;

  subjects.forEach((subj) => {
    const aggRaw = student?.marks?.[subj]?.[aggKey];
    const agg = Number(aggRaw);
    if (Number.isNaN(agg)) return;

    const mkRaw = student?.marks?.[subj]?.[markKey];
    const mk = Number(mkRaw);
    if (!Number.isNaN(mk) && mk > 0) {
      count += 1;
      totalMk += mk;
    }
    totalAgg += agg;

    if (isEOT && student?.marks?.[subj]?.eotGrade === "F9") hasF9 = true;
  });

  const avg = count ? (totalMk / count).toFixed(2) : "";

  let division = "";
  if (count > 0) {
    division =
      totalAgg <= 12 ? "1" :
      totalAgg <= 24 ? "2" :
      totalAgg <= 28 ? "3" :
      totalAgg <= 32 ? "4" :
      totalAgg <= 36 ? "U" : "X";

    if (hasF9 && division === "1") division = "2";
    else if (hasF9 && division === "2") division = "3";
  }

  return { count, totalAgg, totalMk, avg, division };
}

// NOTE: testLabel is now an explicit parameter (BOT / MT / EOT / FINAL).
// Previously this function referenced `testLabel` without receiving it,
// which threw a ReferenceError and broke every download. It's also what
// lets the backend-aggregate lookup below correctly distinguish MT from BOT.
function buildSortedRows(students, subjects, markKey, aggKey, isEOT, isFinal, testLabel) {
  const computed = students.map((s) => {
    if (isFinal) {
      const backendAgg = s?._calc?.finalAggTotal;
      const backendDiv = s?._calc?.division;

      const finalMks = subjects
        .map(subj => parseFloat(s?.marks?.[subj]?.finalMk))
        .filter(v => Number.isFinite(v));

      const hasAny = finalMks.length > 0;
      const totalMk = finalMks.reduce((a, b) => a + b, 0);

      const totalMkDisplay  = hasAny ? parseFloat(totalMk.toFixed(1)) : "";
      const avgDisplay      = hasAny ? parseFloat((totalMk / finalMks.length).toFixed(2)) : "";
      const totalAggDisplay = hasAny && backendAgg != null ? backendAgg : "";
      const divisionDisplay = hasAny && backendDiv != null ? backendDiv : "";
      const sortAgg         = Number(backendAgg) || 0;

      return { s, sortAgg, totalAggDisplay, avgDisplay, divisionDisplay, totalMkDisplay };
    }

    // BOT / MT / EOT
    const metric = calcStudentMetrics(s, subjects, markKey, aggKey, isEOT);

    // Only BOT and EOT have a backend-calculated aggregate on _calc.
    // MT has none — it must always use the freshly computed `metric`,
    // otherwise it falls through and shows the stale BOT aggregate.
    const backendAgg =
      testLabel === "EOT" ? s?._calc?.eotAggTotal :
      testLabel === "BOT" ? s?._calc?.botAggTotal :
      testLabel === "MT"  ? s?._calc?.mtAggTotal  :
      null;
    const backendDiv =
      testLabel === "EOT" ? s?._calc?.eotDivision :
      testLabel === "BOT" ? s?._calc?.botDivision :
      testLabel === "MT"  ? s?._calc?.mtDivision  :
      null;

    const useBackend = backendAgg != null;
    const sortAgg    = useBackend ? Number(backendAgg) : metric.totalAgg;

    const totalAggDisplay = metric.count > 0 ? (useBackend ? backendAgg : metric.totalAgg) : "";
    const avgDisplay      = metric.count > 0 ? metric.avg : "";  // ← fix: always use term-specific avg
    const divisionDisplay = metric.count > 0 ? (useBackend && backendDiv != null ? backendDiv : metric.division) : "";
    const totalMkDisplay  = metric.count > 0 ? parseFloat(Number(metric.totalMk).toFixed(1)) : "";

    return { s, sortAgg, totalAggDisplay, avgDisplay, divisionDisplay, totalMkDisplay };
  });

  computed.sort((a, b) => {
    const aggDiff = (Number(a.sortAgg) || 0) - (Number(b.sortAgg) || 0);
    if (aggDiff !== 0) return aggDiff;
    return parseFloat(b.avgDisplay) - parseFloat(a.avgDisplay);
  });

  return computed.map((x, i) => ({
    ...x.s,
    no: i + 1,
    __position: i + 1,
    __outOf: computed.length,
    __totalMk: x.totalMkDisplay,
    __avg: x.avgDisplay,
    __totalAgg: x.totalAggDisplay,
    __division: x.divisionDisplay,
  }));
}

// ─────────────────────────────────────────────────────────────
// HTML / PDF builders
// ─────────────────────────────────────────────────────────────

function buildSheetHTML({ students, subjects, className, settings, isEmpty, markType = "EOT" }) {
  const schoolName = settings.schoolName || "Standard Junior Ntungamo";
  const term = settings.term || "Term 2";
  const year = settings.year || new Date().getFullYear();
  const maxMarks = settings.maxMarks || 100;
  const testLabel = (markType || "EOT").toUpperCase();
  const isEOT   = testLabel === "EOT";
  const isFinal = testLabel === "FINAL";
  // FIX: FINAL uses finalMk/finalAgg, EOT is just EOT not final
  const markKey = isFinal ? "finalMk" : testLabel === "EOT" ? "eotMk" : testLabel === "MT" ? "mtMk" : "botMk";
  const aggKey  = isFinal ? "finalAgg" : testLabel === "EOT" ? "eotAgg" : testLabel === "MT" ? "mtAgg" : "botAgg";
  const hasTotal = subjects.length > 1;
  const hasAvg   = subjects.length > 1;
  const nursery  = isNurseryClass(className);

  const renderMaybe = (v) => (v === "" || v === null || v === undefined ? "" : v);

  const rows = isEmpty
    ? Array.from({ length: 40 }, (_, i) => ({ _empty: true, no: i + 1 }))
    : buildSortedRows(students, subjects, markKey, aggKey, isEOT, isFinal, testLabel);

  const thStyle = `padding:5px 4px;font-size:9px;font-weight:700;text-align:center;background:#1a3a5c;color:#fff;border:1px solid #ccc;white-space:nowrap;`;
  const tdStyle = `padding:4px 3px;font-size:9px;text-align:center;border:1px solid #ddd;`;
  const tdNameStyle = `padding:4px 6px;font-size:9px;text-align:left;border:1px solid #ddd;min-width:120px;`;

  const subjectHeaders = subjects.map((s) => `<th colspan="2" style="${thStyle};text-align:center">${abbrev(s)}</th>`).join("");

  const subjectCells = (student) => {
    if (student._empty) return subjects.map(() => `<td style="${tdStyle}"></td><td style="${tdStyle}"></td>`).join("");
    return subjects.map((s) => {
      const m = student.marks?.[s] || {};
      const val = m?.[markKey] ?? "";
      const grade = nursery ? getNurseryGrade(val) : getGrade(val);
      return `<td style="${tdStyle};border-right:none">${renderMaybe(val)}</td><td style="${tdStyle};border-left:1px solid #bbb">${grade}</td>`;
    }).join("");
  };

  const totalCell = (s) => {
    if (!hasTotal) return "";
    if (s._empty) return `<td style="${tdStyle}"></td>`;
    return `<td style="${tdStyle};font-weight:600">${renderMaybe(s.__totalMk)}</td>`;
  };

  const avgCell = (s) => {
    if (!hasAvg) return "";
    if (s._empty) return `<td style="${tdStyle}"></td>`;
    return `<td style="${tdStyle}">${renderMaybe(s.__avg)}</td>`;
  };

  const tableRows = rows.map((s, idx) => `
    <tr style="background:${idx % 2 === 0 ? "#f9fafb" : "#fff"}">
      <td style="${tdStyle}">${s.no}</td>
      <td style="${tdNameStyle}">${s._empty ? "" : s.name ?? s.studentName ?? ""}</td>
      <td style="${tdStyle}">${s._empty ? "" : s.sex ?? s.gender ?? ""}</td>
      ${subjectCells(s)}
      ${hasTotal ? totalCell(s) : ""}
      ${hasAvg   ? avgCell(s)   : ""}
      <td style="${tdStyle}">${s._empty ? "" : renderMaybe(s.__position ?? s._calc?.position ?? s.position ?? "")}</td>
      <td style="${tdStyle}">${s._empty ? "" : renderMaybe(s.__totalAgg ?? "")}</td>
      <td style="${tdStyle}">${s._empty ? "" : renderMaybe(s.__division ?? s._calc?.division ?? "")}</td>
      <td style="${tdStyle}">${s._empty ? "" : s.remarks ?? ""}</td>
    </tr>`).join("");

  // FIX: EOT is "EOT RESULTS SHEET", only FINAL is "FINAL RESULTS SHEET"
  const sheetTitle = isEmpty ? "CLASS LIST TEMPLATE" : (isFinal ? "FINAL RESULTS SHEET" : `${testLabel} RESULTS SHEET`);
 const gradingNote = nursery
  ? "Nursery Grading: A+(90-100) A(85-89) B+(70-79) B(65-69) C+(60-64) C(55-59) D(50-54) E(45-49) F(0-44)"
  : "Grading: D1(95-100) D2(80-94) C3(70-79) C4(65-69) C5(60-64) C6(55-59) P7(50-54) P8(45-49) F9(0-44)";
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"/>
<title>${schoolName} – ${className} ${testLabel} Results ${term} ${year}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Arial,sans-serif;background:#fff;padding:16px}
@media print{body{padding:0}.no-print{display:none!important}table{page-break-inside:auto}tr{page-break-inside:avoid}}
.header{text-align:center;margin-bottom:12px}
.school-name{font-size:20px;font-weight:900;text-transform:uppercase;color:#1a3a5c;letter-spacing:1px}
.sheet-title{font-size:13px;font-weight:700;color:#333;margin-top:2px}
.meta{font-size:11px;color:#555;margin-top:2px}
.divider{height:3px;background:linear-gradient(90deg,#1a3a5c,#2e7d9a,#1a3a5c);margin:8px 0 12px;border-radius:2px}
.watermark{color:#e0e7ef;font-size:10px;font-style:italic;text-align:center;margin-bottom:6px}
table{width:100%;border-collapse:collapse}
.download-bar{display:flex;gap:10px;margin-bottom:14px;justify-content:flex-end}
.dl-btn{background:#1a3a5c;color:#fff;border:none;padding:8px 18px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer}
.dl-btn:hover{background:#2e5a8c}
.dl-btn.outline{background:#fff;color:#1a3a5c;border:2px solid #1a3a5c}
.dl-btn.outline:hover{background:#e8f0f8}
.legend{font-size:9px;color:#888;margin-top:10px}
</style></head><body>
<div class="download-bar no-print">
  <button class="dl-btn outline" onclick="window.print()">🖨️ Print / Save as PDF</button>
</div>
<div class="header">
  <div class="school-name">${schoolName}</div>
  <div class="sheet-title">${sheetTitle} – ${className.toUpperCase()}</div>
  <div class="meta">${term} &nbsp;|&nbsp; ${year} &nbsp;|&nbsp; Max Marks per Subject: ${maxMarks}</div>
</div>
<div class="divider"></div>
${isEmpty ? '<div class="watermark">BLANK TEMPLATE — Fill in student details and scores</div>' : ""}
<table>
  <thead>
    <tr>
      <th style="${thStyle}">No.</th>
      <th style="${thStyle};text-align:left;min-width:120px">Student Name</th>
      <th style="${thStyle}">Sex</th>
      ${subjectHeaders}
      ${hasTotal ? `<th style="${thStyle}">Total</th>` : ""}
      ${hasAvg   ? `<th style="${thStyle}">Avg</th>`   : ""}
      <th style="${thStyle}">Pos.</th>
      <th style="${thStyle}">Agg.</th>
      <th style="${thStyle}">Div.</th>
      <th style="${thStyle}">Remarks</th>
    </tr>
  </thead>
  <tbody>${tableRows}</tbody>
</table>
<div class="legend">
  ${gradingNote}<br/>
  Subjects: ${subjects.join(" | ")} &nbsp;·&nbsp;
  Generated: ${new Date().toLocaleDateString("en-UG", { day: "2-digit", month: "long", year: "numeric" })}
  ${isEmpty ? " &nbsp;·&nbsp; TEMPLATE – no student data" : ""}
</div>
</body></html>`;
}

function buildSubjectSheetHTML({ students, className, subject, settings, markType }) {
  const schoolName = settings.schoolName || "Standard Junior Ntungamo";
  const term = settings.term || "Term 2";
  const year = settings.year || new Date().getFullYear();
  const testLabel = (markType || "BOT").toUpperCase();
  const psmKey = settings.psmKey || "14:1:1:0:1";
  const rows = students.length
    ? students.map((s, i) => ({ ...s, no: i + 1 }))
    : Array.from({ length: 40 }, (_, i) => ({ _empty: true, no: i + 1 }));

  const thStyle = `padding:6px 5px;font-size:11px;font-weight:700;text-align:left;background:#fff;color:#222;border:1px solid #666;white-space:nowrap;`;
  const tdStyle = `padding:5px 4px;font-size:11px;text-align:right;border:1px solid #666;height:24px;`;
  const tdNameStyle = `padding:5px 6px;font-size:11px;text-align:left;border:1px solid #666;min-width:260px;font-weight:500;`;
  const tdMarkStyle = `padding:5px 6px;font-size:11px;text-align:center;border:1px solid #666;width:90px;`;

  const markKey = testLabel === "EOT" ? "eotMk" : testLabel === "MT" ? "mtMk" : "botMk";

  const tableRows = rows.map((s) => {
    const existingMark = s._empty ? "" : (s.marks?.[subject]?.[markKey] ?? "");
    return `
    <tr style="background:#fff">
      <td style="${tdStyle}">${s._empty ? "" : s.studentId ?? s.id ?? ""}</td>
      <td style="${tdNameStyle}">${s._empty ? "" : s.name ?? s.studentName ?? ""}</td>
      <td style="${tdMarkStyle}">${existingMark}</td>
    </tr>`;
  }).join("");

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"/>
<title>${schoolName} – ${testLabel} ${subject} Mark Sheet ${term} ${year}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Arial,sans-serif;background:#fff;padding:16px}
@media print{body{padding:0}.no-print{display:none!important}table{page-break-inside:auto}tr{page-break-inside:avoid}}
.school-name{font-size:18px;font-weight:900;text-transform:uppercase;color:#111;letter-spacing:0.5px}
.sheet-title{font-size:15px;font-weight:800;color:#111;margin-top:2px}
.meta-line{font-size:12px;color:#111;margin-top:3px;font-weight:700}
.meta-label{display:inline-block;min-width:100px}
.divider{height:2px;background:#555;margin:10px 0 12px}
table{width:100%;border-collapse:collapse}
.download-bar{display:flex;gap:10px;margin-bottom:14px;justify-content:flex-end}
.dl-btn{background:#fff;color:#1a3a5c;border:2px solid #1a3a5c;padding:8px 18px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer}
.dl-btn:hover{background:#e8f0f8}
.signatures{margin-top:14px;display:flex;justify-content:space-between;gap:16px;font-size:11px;color:#444}
.line{border-top:1px solid #888;margin-top:22px;padding-top:4px;width:100%}
</style></head><body>
<div class="download-bar no-print">
  <button class="dl-btn" onclick="window.print()">🖨️ Print / Save as PDF</button>
</div>
<div>
  <div class="school-name">${schoolName}</div>
  <div class="sheet-title">${testLabel} MARK SHEET</div>
  <div class="meta-line"><span class="meta-label">YEAR/TERM:</span> ${year} ${term}</div>
  <div class="meta-line"><span class="meta-label">CLASS:</span> ${className}</div>
  <div class="meta-line"><span class="meta-label">SUBJECT:</span> ${subject}</div>
  <div class="meta-line"><span class="meta-label">PSM KEY:</span> ${psmKey}</div>
</div>
<div class="divider"></div>
<table>
  <thead>
    <tr>
      <th style="${thStyle};width:140px">ID</th>
      <th style="${thStyle};text-align:left;min-width:260px">STUDENT</th>
      <th style="${thStyle};width:90px;text-align:center">MARK</th>
    </tr>
  </thead>
  <tbody>${tableRows}</tbody>
</table>
<div class="signatures">
  <div style="flex:1"><div class="line">Subject Teacher: __________________________</div></div>
  <div style="flex:1"><div class="line">Date: __________________________</div></div>
</div>
</body></html>`;
}

function triggerDownload(htmlString, filename) {
  const blob = new Blob([htmlString], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
}

// ─────────────────────────────────────────────────────────────
// Excel helpers (SheetJS loaded from CDN)
// ─────────────────────────────────────────────────────────────

async function ensureXLSX() {
  if (window.XLSX) return window.XLSX;
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
    s.onload = () => resolve(window.XLSX);
    s.onerror = () => reject(new Error("Failed to load SheetJS"));
    document.head.appendChild(s);
  });
}

/**
 * Download class results as an Excel (.xlsx) file.
 * Mirrors the PDF layout exactly:
 *   No. | Student Name | Sex | [SUBJ mark + grade] x N | Total | Avg | Pos. | Agg. | Div. | Remarks
 * Grading auto-switches: Nursery uses A+/A/B+… scale, P1-P7 uses D1/D2/C3… scale.
 */
export async function downloadExcelClassList(students, className, settings = {}, isEmpty = false, markType = "EOT") {
  const XLSX = await ensureXLSX();
  const subjects   = getSubjectsForClass(className, settings);
  const schoolName = settings.schoolName || "Standard Junior Ntungamo";
  const term       = settings.term  || "Term 2";
  const year       = settings.year  || new Date().getFullYear();
  const testLabel  = (markType || "EOT").toString().toUpperCase();
  const isEOT      = testLabel === "EOT";
  const isFinal    = testLabel === "FINAL";
  // FIX: FINAL uses finalMk/finalAgg, EOT is just EOT not final
  const markKey    = isFinal ? "finalMk" : testLabel === "EOT" ? "eotMk" : testLabel === "MT" ? "mtMk" : "botMk";
  const aggKey     = isFinal ? "finalAgg" : testLabel === "EOT" ? "eotAgg" : testLabel === "MT" ? "mtAgg" : "botAgg";
  const hasTotal   = subjects.length > 1;
  const hasAvg     = subjects.length > 1;
  const nursery    = isNurseryClass(className);

  // FIX: EOT is "EOT RESULTS SHEET", only FINAL is "FINAL RESULTS SHEET"
  const sheetTitle = isEmpty ? "CLASS LIST TEMPLATE" : (isFinal ? "FINAL RESULTS SHEET" : `${testLabel} RESULTS SHEET`);

  // Each subject spans TWO columns (mark + grade), subject name merged across both — mirrors PDF colspan="2"
  const colHeaders = [
    "No.", "Student Name", "Sex",
    ...subjects.flatMap((s) => [abbrev(s), ""]),
    ...(hasTotal ? ["Total"] : []),
    ...(hasAvg   ? ["Avg"]   : []),
    "Pos.", "Agg.", "Div.", "Remarks",
  ];

  const dataRows = isEmpty
    ? Array.from({ length: 40 }, (_, i) => [
        i + 1, "", "",
        ...subjects.flatMap(() => ["", ""]),
        ...(hasTotal ? [""] : []),
        ...(hasAvg   ? [""] : []),
        "", "", "", "",
      ])
    : (() => {
        const sorted = buildSortedRows(students, subjects, markKey, aggKey, isEOT, isFinal, testLabel);
        return sorted.map((s) => {
          const subjectVals = subjects.flatMap((subj) => {
            const m = s.marks?.[subj] || {};
            const val = m?.[markKey] ?? "";
            const grade = nursery ? getNurseryGrade(val) : getGrade(val);
            return [val === null || val === undefined ? "" : val, grade];
          });

          return [
            s.no,
            s.name ?? "",
            s.sex ?? s.gender ?? "",
            ...subjectVals,
            ...(hasTotal ? [s.__totalMk === "" ? "" : s.__totalMk] : []),
            ...(hasAvg   ? [s.__avg     === "" ? "" : s.__avg]     : []),
            s.__position ?? "",
            s.__totalAgg ?? "",
            s.__division ?? "",
            s.remarks ?? "",
          ];
        });
      })();

  const infoRows = [
    [schoolName],
    [`${sheetTitle} — ${className.toUpperCase()} | ${term} ${year}`],
    [],
  ];

  const ws = XLSX.utils.aoa_to_sheet([...infoRows, colHeaders, ...dataRows]);

  ws["!cols"] = [
    { wch: 5 },
    { wch: 28 },
    { wch: 5 },
    ...subjects.flatMap(() => [{ wch: 7 }, { wch: 5 }]),
    ...(hasTotal ? [{ wch: 7 }] : []),
    ...(hasAvg   ? [{ wch: 7 }] : []),
    { wch: 5 },
    { wch: 6 },
    { wch: 5 },
    { wch: 14 },
  ];

  const totalCols = colHeaders.length;
  const headerRowIndex = 3; // 0=school, 1=title, 2=blank, 3=colHeaders

  // Merge each subject name across its mark+grade columns — mirrors PDF colspan="2"
  const subjectMerges = subjects.map((_, i) => {
    const col = 3 + i * 2;
    return { s: { r: headerRowIndex, c: col }, e: { r: headerRowIndex, c: col + 1 } };
  });

  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: totalCols - 1 } },
    ...subjectMerges,
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `${className} ${testLabel} Results`);

  const filename = isEmpty
    ? `BLANK_ClassList_${className.replace(/\s/g, "")}_${testLabel}_${term.replace(/\s/g, "")}_${year}.xlsx`
    : `${schoolName.replace(/\s+/g, "_")}_${className.replace(/\s/g, "")}_${testLabel}_Results_${term.replace(/\s/g, "")}_${year}.xlsx`;

  XLSX.writeFile(wb, filename);
}

/**
 * Download a per-subject mark sheet as Excel (.xlsx).
 */
export async function downloadExcelSubjectMarkSheet(students = [], className = "", subject = "", settings = {}, markType = "BOT") {
  if (!className || !subject) return;
  const XLSX = await ensureXLSX();

  const schoolName = settings.schoolName || "Standard Junior Ntungamo";
  const term       = settings.term || "Term 2";
  const year       = settings.year || new Date().getFullYear();
  const testLabel  = (markType || "BOT").toUpperCase();
  const psmKey     = settings.psmKey || "14:1:1:0:1";
  const markKey    = testLabel === "EOT" ? "eotMk" : testLabel === "MT" ? "mtMk" : "botMk";

  const infoRows = [
    [schoolName],
    [`${testLabel} MARK SHEET`],
    ["YEAR/TERM:", `${year} ${term}`],
    ["CLASS:", className],
    ["SUBJECT:", subject],
    ["PSM KEY:", psmKey],
    [],
    ["ID", "STUDENT NAME", "MARK"],
  ];

  const dataRows = students.length
    ? students.map((s) => [
        s.studentId ?? s.id ?? "",
        s.name ?? "",
        s.marks?.[subject]?.[markKey] ?? "",
      ])
    : Array.from({ length: 40 }, () => ["", "", ""]);

  const wsData = [
    ...infoRows,
    ...dataRows,
    [],
    ["Subject Teacher: ________________________", "", "Date: ________________________"],
  ];

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws["!cols"] = [{ wch: 18 }, { wch: 36 }, { wch: 12 }];
  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 2 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 2 } },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `${testLabel} ${subject}`);

  XLSX.writeFile(
    wb,
    `${testLabel}_Marksheet_${subject.replace(/\s+/g, "_")}_${className.replace(/\s/g, "")}_${term.replace(/\s/g, "")}_${year}.xlsx`
  );
}

// ─────────────────────────────────────────────────────────────
// PDF/HTML exports
// ─────────────────────────────────────────────────────────────

export function downloadFilledClassList(students, className, settings = {}, markType = "EOT") {
  const subjects = getSubjectsForClass(className, settings);
  const html = buildSheetHTML({ students, subjects, className, settings, isEmpty: false, markType });
  triggerDownload(
    html,
    `${(settings.schoolName || "SJN").replace(/\s+/g, "_")}_${className.replace(/\s/g, "")}_${(markType || "EOT").toString().toUpperCase()}_Results_${settings.term || "T2"}_${settings.year || new Date().getFullYear()}.html`
  );
}

export function downloadEmptyClassList(className, settings = {}, markType = "EOT") {
  const subjects = getSubjectsForClass(className, settings);
  const html = buildSheetHTML({ students: [], subjects, className, settings, isEmpty: true, markType });
  triggerDownload(
    html,
    `BLANK_ClassList_${className.replace(/\s/g, "")}_${(markType || "EOT").toString().toUpperCase()}_${settings.term || "T2"}_${settings.year || new Date().getFullYear()}.html`
  );
}

export function downloadSubjectMarkSheetTemplate(students = [], className = "", subject = "", settings = {}, markType = "BOT") {
  if (!className || !subject) return;
  const cleanType = (markType || "BOT").toUpperCase();
  const html = buildSubjectSheetHTML({ students, className, subject, settings, markType: cleanType });
  triggerDownload(
    html,
    `${cleanType}_Marksheet_${subject.replace(/\s+/g, "_")}_${className.replace(/\s/g, "")}_${settings.term || "T2"}_${settings.year || new Date().getFullYear()}.html`
  );
}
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

  // Lower Primary P1–P3 (with optional stream letter: P1A, P.2B, P3C …)
  if (/^P[.\s]?[123][A-Z]?$/.test(cls) || /^P(RIMARY)?[.\s]?[123][A-Z]?$/.test(cls)) {
    return (
      settings.classSubjects?.lowerPrimary || [
        "English", "Maths", "R.E", "Literacy", "Literacy II",
      ]
    );
  }

  // Upper Primary P4–P7 (with optional stream letter: P4A, P.5B, P6C, P7 …)
  if (/^P[.\s]?[4567][A-Z]?$/.test(cls) || /^P(RIMARY)?[.\s]?[4567][A-Z]?$/.test(cls)) {
    return (
      settings.classSubjects?.upperPrimary || [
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
    Literacy:"LIT", "Literacy II":"LIT II", Numbers:"NUM",
    "Social Development":"SOC DEV", "Health Habits":"HEALTH",
    Reading:"READ", Art:"ART", Writing:"WRITE",
  };
  return map[subj] || subj.slice(0, 6).toUpperCase();
}


function getGrade(mark) {
  const m = Number(mark);
  if (isNaN(m) || mark === "" || mark === null || mark === undefined) return "";
  if (m >= 90) return "D1";
  if (m >= 80) return "D2";
  if (m >= 70) return "C3";
  if (m >= 60) return "C4";
  if (m >= 50) return "C5";
  if (m >= 45) return "C6";
  if (m >= 40) return "P7";
  if (m >= 35) return "P8";
  return "F9";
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
  const isEOT = testLabel === "EOT";
  const markKey = testLabel === "EOT" ? "eotMk" : testLabel === "MT" ? "mtMk" : "botMk";
  const aggKey = testLabel === "EOT" ? "eotAgg" : testLabel === "MT" ? "mtAgg" : "botAgg";
  const hasTotal = subjects.length > 1;
  const hasAvg   = subjects.length > 1;

  const renderMaybe = (v) => (v === "" || v === null || v === undefined ? "" : v);

const calcFromMarks = (student) => {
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

      // Check for F9 on EOT only (same as backend)
      if (isEOT && student?.marks?.[subj]?.eotGrade === "F9") hasF9 = true;
    });

    const avg = count ? (totalMk / count).toFixed(1) : "";

    let division = "";
    if (count > 0) {
      division =
        totalAgg <= 12 ? "1" :
        totalAgg <= 24 ? "2" :
        totalAgg <= 28 ? "3" :
        totalAgg <= 32 ? "4" :
        totalAgg <= 36 ? "U" : "X";

      // F9 penalty — same as backend
      if (hasF9 && division === "1") division = "2";
      else if (hasF9 && division === "2") division = "3";
    }

    return { count, totalAgg, totalMk, avg, division };
  };

  const rows = isEmpty
    ? Array.from({ length: 40 }, (_, i) => ({ _empty: true, no: i + 1 }))
    : (() => {
        const computed = students.map((s) => {
          const metric = calcFromMarks(s);

          // Use backend aggregate/average for EOT when present (fixes "aggregate" vs "totalAgg").
          const backendAgg = s?._calc?.totalAgg;
          const backendAvg = s?._calc?.average;
          const backendDiv = s?._calc?.division;

          const sortAgg = isEOT && backendAgg != null ? Number(backendAgg) : metric.totalAgg;
          const totalAggDisplay = metric.count > 0
            ? (isEOT && backendAgg != null ? backendAgg : metric.totalAgg)
            : "";
          const avgDisplay = metric.count > 0
            ? (isEOT && backendAvg != null ? backendAvg : metric.avg)
            : "";
          const divisionDisplay = metric.count > 0
            ? (isEOT && backendDiv != null ? backendDiv : metric.division)
            : "";
          const totalMkDisplay = metric.count > 0 ? metric.totalMk : "";

          return {
            s,
            sortAgg,
            totalAggDisplay,
            avgDisplay,
            divisionDisplay,
            totalMkDisplay,
          };
        });

        computed.sort((a, b) => (Number(a.sortAgg) || 0) - (Number(b.sortAgg) || 0));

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
      })();

  const thStyle = `padding:5px 4px;font-size:9px;font-weight:700;text-align:center;background:#1a3a5c;color:#fff;border:1px solid #ccc;white-space:nowrap;`;
  const tdStyle = `padding:4px 3px;font-size:9px;text-align:center;border:1px solid #ddd;`;
  const tdNameStyle = `padding:4px 6px;font-size:9px;text-align:left;border:1px solid #ddd;min-width:120px;`;
   
  const subjectHeaders = subjects.map((s) => `<th colspan="2" style="${thStyle};text-align:center">${abbrev(s)}</th>`).join("");



  // Use the selected exam mark type only (no EOT → MT → BOT fallback chain).
  const subjectCells = (student) => {
    if (student._empty) return subjects.map(() => `<td style="${tdStyle}"></td>`).join("");
    return subjects.map((s) => {
      const m = student.marks?.[s] || {};
      const val = m?.[markKey] ?? "";
      const grade = getGrade(val);
     return `<td style="${tdStyle};border-right:none">${renderMaybe(val)}</td><td style="${tdStyle};border-left:1px solid #bbb">${getGrade(val)}</td>`;
    }).join("");
  };

  // Total / Avg are derived from marks for the selected exam type.
  const totalCell = (s) => {
    if (!hasTotal) return "";
    if (s._empty) return `<td style="${tdStyle}"></td>`;
    return `<td style="${tdStyle};font-weight:600">${renderMaybe(s.__totalMk)}</td>`;
  };

  // Average is derived from marks for the selected exam type.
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
      <td style="${tdStyle}">${s._empty ? "" : renderMaybe(s.__totalAgg ?? s._calc?.totalAgg ?? "")}</td>
      <td style="${tdStyle}">${s._empty ? "" : renderMaybe(s.__division ?? s._calc?.division ?? "")}</td>
<td style="${tdStyle}">${s._empty ? "" : s.remarks ?? ""}</td>
    </tr>`).join("");

  const sheetTitle = isEmpty ? "CLASS LIST TEMPLATE" : (isEOT ? "FINAL RESULTS SHEET" : `${testLabel} RESULTS SHEET`);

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
    </tr>
  </thead>
  <tbody>${tableRows}</tbody>
</table>
<div class="legend">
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

  // For subject mark sheet, show the specific mark type requested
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
 * Pass isEmpty=true for a blank template.
 */
export async function downloadExcelClassList(students, className, settings = {}, isEmpty = false, markType = "EOT") {
  const XLSX = await ensureXLSX();
  const subjects   = getSubjectsForClass(className, settings);
  const schoolName = settings.schoolName || "Standard Junior Ntungamo";
  const term       = settings.term  || "Term 2";
  const year       = settings.year  || new Date().getFullYear();
  const markTypeNormalized = (markType || "EOT").toString().toUpperCase();
  const testLabel = markTypeNormalized;
  const isEOT = testLabel === "EOT";
  const markKey = testLabel === "EOT" ? "eotMk" : testLabel === "MT" ? "mtMk" : "botMk";
  const aggKey = testLabel === "EOT" ? "eotAgg" : testLabel === "MT" ? "mtAgg" : "botAgg";
  const hasTotal   = subjects.length > 1;
  const hasAvg     = subjects.length > 1;

  // Title / info rows
  const sheetTitle = isEmpty ? "CLASS LIST TEMPLATE" : (isEOT ? "FINAL RESULTS SHEET" : `${testLabel} RESULTS SHEET`);
  const info = [
    [schoolName],
    [sheetTitle, `${className.toUpperCase()} | ${term} ${year}`],
    [],
  ];

  // Column headers
  const colHeaders = ["No.", "Student Name", "Sex", ...subjects.map(abbrev)];
  if (hasTotal) colHeaders.push("Total");
  if (hasAvg)   colHeaders.push("Average");
  colHeaders.push("Pos.", "Agg.", "Remarks");

  // Data rows
  const dataRows = isEmpty
    ? Array.from({ length: 40 }, (_, i) => [
        i + 1, "", "",
        ...subjects.map(() => ""),
        ...(hasTotal ? [""] : []),
        ...(hasAvg   ? [""] : []),
        "", "", "",
      ])
    : (() => {
        const calcFromMarks = (student) => {
          let totalAgg = 0;
          let totalMk = 0;
          let count = 0;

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
          });

          const avg = count ? (totalMk / count).toFixed(1) : "";
          const division =
            count === 0
              ? ""
              : totalAgg <= count * 2
                ? "1"
                : totalAgg <= count * 3
                  ? "2"
                  : totalAgg <= count * 5
                    ? "3"
                    : totalAgg <= count * 7
                      ? "4"
                      : "X";

          return { count, totalAgg, totalMk, avg, division };
        };

        const computed = students.map((s) => {
          const metric = calcFromMarks(s);
          const backendAgg = s?._calc?.totalAgg;
          const backendAvg = s?._calc?.average;
          const backendDiv = s?._calc?.division;

          const sortAgg = isEOT && backendAgg != null ? Number(backendAgg) : metric.totalAgg;

          const totalAggDisplay = metric.count > 0
            ? (isEOT && backendAgg != null ? backendAgg : metric.totalAgg)
            : "";
          const avgDisplay = metric.count > 0
            ? (isEOT && backendAvg != null ? backendAvg : metric.avg)
            : "";
          const divisionDisplay = metric.count > 0
            ? (isEOT && backendDiv != null ? backendDiv : metric.division)
            : "";
          const totalMkDisplay = metric.count > 0 ? metric.totalMk : "";

          return {
            s,
            sortAgg,
            totalAggDisplay,
            avgDisplay,
            divisionDisplay,
            totalMkDisplay,
          };
        });

        computed.sort((a, b) => (Number(a.sortAgg) || 0) - (Number(b.sortAgg) || 0));

        return computed.map((x, i) => {
          const s = x.s;

          const subjectVals = subjects.map((subj) => {
            const m = s.marks?.[subj] || {};
            const v = m?.[markKey] ?? "";
            return v === null || v === undefined ? "" : v;
          });

          return [
            i + 1,
            s.name ?? "",
            s.sex ?? s.gender ?? "",
            ...subjectVals,
            ...(hasTotal ? [x.totalMkDisplay] : []),
            ...(hasAvg   ? [x.avgDisplay]   : []),
            i + 1,
            x.totalAggDisplay,
            s.remarks ?? "",
          ];
        });
      })();

  const ws = XLSX.utils.aoa_to_sheet([...info, colHeaders, ...dataRows]);

  // Column widths
  ws["!cols"] = [
    { wch: 5 }, { wch: 28 }, { wch: 6 },
    ...subjects.map(() => ({ wch: 8 })),
    ...(hasTotal ? [{ wch: 8 }] : []),
    ...(hasAvg   ? [{ wch: 8 }] : []),
    { wch: 6 }, { wch: 6 }, { wch: 14 },
  ];

  // Merge title rows across all columns
  const totalCols = colHeaders.length;
  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: totalCols - 1 } },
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
        s.marks?.[subject]?.[markKey] ?? "",  // FIX: pre-fill existing mark if available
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
// Original PDF/HTML exports (unchanged public API)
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
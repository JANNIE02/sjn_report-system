// downloadClassList.js
// Utility functions to download filled or empty class lists as styled HTML (printable/saveable as PDF)
// Usage: import { downloadFilledClassList, downloadEmptyClassList, downloadSubjectMarkSheetTemplate } from './downloadClassList'

/**
 * Returns subjects array for a given class name based on school config
 */
export function getSubjectsForClass(className = "", settings = {}) {
  if (!className) return settings.subjects || [];

  const cls = className.toUpperCase().trim();

  // Nursery classes
  if (["BABY", "MIDDLE", "TOP", "NURSERY"].some((n) => cls.includes(n))) {
    return (
      settings.classSubjects?.nursery || [
        "Numbers",
        "English",
        "Social Development",
        "Health Habits",
        "Reading",
        "Art",
        "Writing",
      ]
    );
  }

  // Lower Primary P.1 – P.3
  if (/^P[.\s]?[123]$/.test(cls) || /^P(RIMARY)?[.\s]?[123]$/.test(cls)) {
    return (
      settings.classSubjects?.lowerPrimary || [
        "English",
        "Maths",
        "R.E",
        "Literacy",
        "Literacy II",
      ]
    );
  }

  // Upper Primary P.4 – P.7
  if (/^P[.\s]?[4567]$/.test(cls) || /^P(RIMARY)?[.\s]?[4567]$/.test(cls)) {
    return (
      settings.classSubjects?.upperPrimary || [
        "SST",
        "Maths",
        "English",
        "Science",
      ]
    );
  }

  return settings.subjects || [];
}

/**
 * Abbreviate subject name to fit table header
 */
function abbrev(subj) {
  const map = {
    Mathematics: "MTC",
    Maths: "MTC",
    "Social Studies": "SST",
    SST: "SST",
    Science: "SCI",
    English: "ENG",
    "Religious Education": "R.E",
    "R.E": "R.E",
    Literacy: "LIT",
    "Literacy II": "LIT II",
    Numbers: "NUM",
    "Social Development": "SOC DEV",
    "Health Habits": "HEALTH",
    Reading: "READ",
    Art: "ART",
    Writing: "WRITE",
  };
  return map[subj] || subj.slice(0, 6).toUpperCase();
}

/**
 * Build the HTML string for the class results sheet
 * @param {Object} params
 * @param {Array}  params.students   - array of student objects (empty array for blank template)
 * @param {Array}  params.subjects   - array of subject name strings
 * @param {string} params.className  - e.g. "P.7"
 * @param {Object} params.settings   - school settings object
 * @param {boolean} params.isEmpty   - true = blank template, false = filled data
 */
function buildSheetHTML({ students, subjects, className, settings, isEmpty }) {
  const schoolName =
    settings.schoolName || "Standard Junior Ntungamo";
  const term = settings.term || "Term 2";
  const year = settings.year || new Date().getFullYear();
  const maxMarks = settings.maxMarks || 100;
  const hasTotal = subjects.length > 1;
  const hasAvg = subjects.length > 1;
  const rows = isEmpty
    ? Array.from({ length: 40 }, (_, i) => ({ _empty: true, no: i + 1 }))
    : students.map((s, i) => ({ ...s, no: i + 1 }));

  const thStyle = `
    padding: 5px 4px;
    font-size: 9px;
    font-weight: 700;
    text-align: center;
    background: #1a3a5c;
    color: #fff;
    border: 1px solid #ccc;
    white-space: nowrap;
  `;
  const tdStyle = `
    padding: 4px 3px;
    font-size: 9px;
    text-align: center;
    border: 1px solid #ddd;
  `;
  const tdNameStyle = `
    padding: 4px 6px;
    font-size: 9px;
    text-align: left;
    border: 1px solid #ddd;
    min-width: 120px;
  `;

  const subjectHeaders = subjects
    .map((s) => `<th style="${thStyle}">${abbrev(s)}</th>`)
    .join("");

  const subjectCells = (student) => {
    if (student._empty) {
      return subjects.map(() => `<td style="${tdStyle}"></td>`).join("");
    }
    return subjects
      .map((s) => {
        const key = abbrev(s).replace(/\s/g, "_").toLowerCase();
        const val =
          student[key] ??
          student[s] ??
          student[s.toLowerCase()] ??
          student[abbrev(s).toLowerCase()] ??
          "";
        return `<td style="${tdStyle}">${val !== "" ? val : ""}</td>`;
      })
      .join("");
  };

  const totalCell = (student) => {
    if (!hasTotal) return "";
    if (student._empty) return `<td style="${tdStyle}"></td>`;
    const total =
      student.total ??
      subjects.reduce((sum, s) => {
        const key = abbrev(s).replace(/\s/g, "_").toLowerCase();
        const v = Number(
          student[key] ?? student[s] ?? student[s.toLowerCase()] ?? 0
        );
        return sum + (isNaN(v) ? 0 : v);
      }, 0);
    return `<td style="${tdStyle};font-weight:600">${total || ""}</td>`;
  };

  const avgCell = (student) => {
    if (!hasAvg) return "";
    if (student._empty) return `<td style="${tdStyle}"></td>`;
    const avg =
      student.average ??
      student.avg ??
      (() => {
        const vals = subjects
          .map((s) => {
            const key = abbrev(s).replace(/\s/g, "_").toLowerCase();
            return Number(
              student[key] ?? student[s] ?? student[s.toLowerCase()] ?? NaN
            );
          })
          .filter((v) => !isNaN(v));
        return vals.length
          ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)
          : "";
      })();
    return `<td style="${tdStyle}">${avg || ""}</td>`;
  };

  const posCell = (student) => {
    if (student._empty) return `<td style="${tdStyle}"></td>`;
    return `<td style="${tdStyle}">${student.position ?? student.pos ?? ""}</td>`;
  };

  const aggCell = (student) => {
    if (student._empty) return `<td style="${tdStyle}"></td>`;
    return `<td style="${tdStyle}">${student.aggregate ?? student.agg ?? ""}</td>`;
  };

  const divCell = (student) => {
    if (student._empty) return `<td style="${tdStyle}"></td>`;
    return `<td style="${tdStyle};font-weight:700">${student.division ?? student.div ?? ""}</td>`;
  };

  const tableRows = rows
    .map(
      (s, idx) => `
    <tr style="background:${idx % 2 === 0 ? "#f9fafb" : "#fff"}">
      <td style="${tdStyle}">${s.no}</td>
      <td style="${tdNameStyle}">${s._empty ? "" : s.name ?? s.studentName ?? ""}</td>
      <td style="${tdStyle}">${s._empty ? "" : s.gender ?? ""}</td>
      ${subjectCells(s)}
      ${hasTotal ? totalCell(s) : ""}
      ${hasAvg ? avgCell(s) : ""}
      ${posCell(s)}
      ${aggCell(s)}
      ${divCell(s)}
      <td style="${tdStyle}">${s._empty ? "" : s.remarks ?? ""}</td>
    </tr>
  `
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<title>${schoolName} – ${className} Results ${term} ${year}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, sans-serif; background: #fff; padding: 16px; }
  @media print {
    body { padding: 0; }
    .no-print { display: none !important; }
    table { page-break-inside: auto; }
    tr { page-break-inside: avoid; }
  }
  .header { text-align: center; margin-bottom: 12px; }
  .school-name { font-size: 20px; font-weight: 900; text-transform: uppercase; color: #1a3a5c; letter-spacing: 1px; }
  .sheet-title { font-size: 13px; font-weight: 700; color: #333; margin-top: 2px; }
  .meta { font-size: 11px; color: #555; margin-top: 2px; }
  .divider { height: 3px; background: linear-gradient(90deg,#1a3a5c,#2e7d9a,#1a3a5c); margin: 8px 0 12px; border-radius: 2px; }
  .watermark { color: #e0e7ef; font-size: 10px; font-style: italic; text-align: center; margin-bottom: 6px; }
  table { width: 100%; border-collapse: collapse; }
  .download-bar {
    display: flex; gap: 10px; margin-bottom: 14px; justify-content: flex-end;
  }
  .dl-btn {
    background: #1a3a5c; color: #fff; border: none; padding: 8px 18px;
    border-radius: 6px; font-size: 12px; font-weight: 700; cursor: pointer;
    display: flex; align-items: center; gap: 6px;
  }
  .dl-btn:hover { background: #2e5a8c; }
  .dl-btn.outline {
    background: #fff; color: #1a3a5c; border: 2px solid #1a3a5c;
  }
  .dl-btn.outline:hover { background: #e8f0f8; }
  .legend { font-size: 9px; color: #888; margin-top: 10px; }
</style>
</head>
<body>
<div class="download-bar no-print">
  <button class="dl-btn outline" onclick="window.print()">🖨️ Print / Save as PDF</button>
</div>
<div class="header">
  <div class="school-name">${schoolName}</div>
  <div class="sheet-title">${isEmpty ? "CLASS LIST TEMPLATE" : "FINAL RESULTS SHEET"} – ${className.toUpperCase()}</div>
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
      ${hasAvg ? `<th style="${thStyle}">Avg</th>` : ""}
      <th style="${thStyle}">Pos.</th>
      <th style="${thStyle}">Agg.</th>
      <th style="${thStyle}">Div.</th>
      <th style="${thStyle}">Remarks</th>
    </tr>
  </thead>
  <tbody>
    ${tableRows}
  </tbody>
</table>
<div class="legend">
  Subjects: ${subjects.join(" | ")} &nbsp;·&nbsp; 
  Generated: ${new Date().toLocaleDateString("en-UG", { day: "2-digit", month: "long", year: "numeric" })}
  ${isEmpty ? " &nbsp;·&nbsp; TEMPLATE – no student data" : ""}
</div>
</body>
</html>`;
}

/**
 * Triggers a browser download of a class results sheet HTML file
 * @param {Array}  students  - array of student objects with scores
 * @param {string} className - e.g. "P.7"
 * @param {Object} settings  - school settings
 */
export function downloadFilledClassList(students, className, settings = {}) {
  const subjects = getSubjectsForClass(className, settings);
  const html = buildSheetHTML({
    students,
    subjects,
    className,
    settings,
    isEmpty: false,
  });
  triggerDownload(
    html,
    `${(settings.schoolName || "SJN").replace(/\s+/g, "_")}_${className.replace(/\s/g, "")}_Results_${settings.term || "T2"}_${settings.year || new Date().getFullYear()}.html`
  );
}

/**
 * Triggers a browser download of a blank/empty class list template HTML file
 * @param {string} className - e.g. "P.7"
 * @param {Object} settings  - school settings
 */
export function downloadEmptyClassList(className, settings = {}) {
  const subjects = getSubjectsForClass(className, settings);
  const html = buildSheetHTML({
    students: [],
    subjects,
    className,
    settings,
    isEmpty: true,
  });
  triggerDownload(
    html,
    `BLANK_ClassList_${className.replace(/\s/g, "")}_${settings.term || "T2"}_${settings.year || new Date().getFullYear()}.html`
  );
}

function triggerDownload(htmlString, filename) {
  const blob = new Blob([htmlString], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 100);
}

/**
 * Build subject-specific blank marksheet for printing and manual entry.
 * @param {Object} params
 * @param {Array} params.students
 * @param {string} params.className
 * @param {string} params.subject
 * @param {Object} params.settings
 * @param {string} params.markType
 */
function buildSubjectSheetHTML({ students, className, subject, settings, markType }) {
  const schoolName = settings.schoolName || "Standard Junior Ntungamo";
  const term = settings.term || "Term 2";
  const year = settings.year || new Date().getFullYear();
  const testLabel = (markType || "BOT").toUpperCase();
  const psmKey = settings.psmKey || "14:1:1:0:1";
  const rows = students.length
    ? students.map((s, i) => ({ ...s, no: i + 1 }))
    : Array.from({ length: 40 }, (_, i) => ({ _empty: true, no: i + 1 }));

  const thStyle = `
    padding: 6px 5px;
    font-size: 11px;
    font-weight: 700;
    text-align: left;
    background: #fff;
    color: #222;
    border: 1px solid #666;
    white-space: nowrap;
  `;
  const tdStyle = `
    padding: 5px 4px;
    font-size: 11px;
    text-align: right;
    border: 1px solid #666;
    height: 24px;
  `;
  const tdNameStyle = `
    padding: 5px 6px;
    font-size: 11px;
    text-align: left;
    border: 1px solid #666;
    min-width: 260px;
    font-weight: 500;
  `;
  const tdMarkStyle = `
    padding: 5px 6px;
    font-size: 11px;
    text-align: center;
    border: 1px solid #666;
    width: 90px;
  `;

  const tableRows = rows
    .map(
      (s, idx) => `
    <tr style="background:${idx % 2 === 0 ? "#fff" : "#fff"}">
      <td style="${tdStyle}">${s._empty ? "" : s.studentId ?? s.id ?? ""}</td>
      <td style="${tdNameStyle}">${s._empty ? "" : s.name ?? s.studentName ?? ""}</td>
      <td style="${tdMarkStyle}"></td>
    </tr>
  `
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<title>${schoolName} – ${testLabel} ${subject} Mark Sheet ${term} ${year}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, sans-serif; background: #fff; padding: 16px; }
  @media print {
    body { padding: 0; }
    .no-print { display: none !important; }
    table { page-break-inside: auto; }
    tr { page-break-inside: avoid; }
  }
  .header { margin-bottom: 12px; }
  .school-name { font-size: 42px; font-weight: 900; text-transform: uppercase; color: #111; letter-spacing: 0.5px; }
  .sheet-title { font-size: 38px; font-weight: 800; color: #111; margin-top: 2px; }
  .meta-line { font-size: 32px; color: #111; margin-top: 2px; font-weight: 700; }
  .meta-label { display: inline-block; min-width: 200px; }
  .divider { height: 2px; background: #555; margin: 10px 0 12px; }
  table { width: 100%; border-collapse: collapse; }
  .download-bar { display: flex; gap: 10px; margin-bottom: 14px; justify-content: flex-end; }
  .dl-btn {
    background: #fff; color: #1a3a5c; border: 2px solid #1a3a5c; padding: 8px 18px;
    border-radius: 6px; font-size: 12px; font-weight: 700; cursor: pointer;
  }
  .dl-btn:hover { background: #e8f0f8; }
  .signatures { margin-top: 14px; display: flex; justify-content: space-between; gap: 16px; font-size: 11px; color: #444; }
  .line { border-top: 1px solid #888; margin-top: 22px; padding-top: 4px; width: 100%; }
</style>
</head>
<body>
<div class="download-bar no-print">
  <button class="dl-btn" onclick="window.print()">🖨️ Print / Save as PDF</button>
</div>
<div class="header">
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
  <tbody>
    ${tableRows}
  </tbody>
</table>
<div class="signatures">
  <div style="flex:1"><div class="line">Subject Teacher: __________________________</div></div>
  <div style="flex:1"><div class="line">Date: __________________________</div></div>
</div>
</body>
</html>`;
}

/**
 * Download per-subject blank marksheet for one class.
 * @param {Array} students
 * @param {string} className
 * @param {string} subject
 * @param {Object} settings
 * @param {string} markType
 */
export function downloadSubjectMarkSheetTemplate(
  students = [],
  className = "",
  subject = "",
  settings = {},
  markType = "BOT"
) {
  if (!className || !subject) return;
  const cleanType = (markType || "BOT").toUpperCase();
  const html = buildSubjectSheetHTML({ students, className, subject, settings, markType: cleanType });
  triggerDownload(
    html,
    `${cleanType}_Marksheet_${subject.replace(/\s+/g, "_")}_${className.replace(/\s/g, "")}_${settings.term || "T2"}_${settings.year || new Date().getFullYear()}.html`
  );
}

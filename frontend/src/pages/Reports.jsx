import React, { useEffect, useState, useRef, useCallback, useMemo, memo } from "react";
import ReactDOM from "react-dom/client";
import { getStudents, getSettings } from "../api";
import * as XLSX from "xlsx";
import { LOGO_B64 } from "../logo";
import { getSubjectsForClass } from "./Settings";

const BASE = import.meta.env.VITE_API_URL || "http://localhost:4000";

const TERMS = ["T1", "T2", "T3"];

const PRE_PRIMARY_CLASSES = ["BABY", "MIDDLE", "TOP"];
const isPrePrimary = (cls) =>
  PRE_PRIMARY_CLASSES.some(p =>
    (cls || "").toUpperCase().replace(/[-_]/g, " ").trim() === p
  );

// ── Extract flat marks for a given term (handles both old and new format) ──
function getMarksForTerm(rawMarks, term) {
  if (!rawMarks || typeof rawMarks !== "object") return {};
  const keys = Object.keys(rawMarks);
  if (keys.length === 0) return {};
  // New term-nested format
  if (keys.every(k => TERMS.includes(k))) {
    return rawMarks[term] || {};
  }
  // Old flat format — treat as T1
  if (term === "T1") return rawMarks;
  return {};
}
function getClassForTerm(student, term) {
  const termNum = term.replace("T", ""); // "T1" → "1"
  const history = student._classHistory || [];

  // Find the earliest "move away" from a class during or after this term
  const move = history
    .filter(h => String(h.term) === termNum)
    .sort((a, b) => new Date(a.recorded_at) - new Date(b.recorded_at))[0];

  // If a move happened in this term, they came FROM old_class
  if (move) return move.old_class;

  // No move in this term — they were already in their current class
  return student.class;
}

// ── Inject correct term's marks into a student object for rendering ──
function studentForTerm(s, term) {
  return { ...s, marks: getMarksForTerm(s.marks, term) };
}

const B = "1px solid #888";

const TH = (align = "center", width = "") => ({
  border: B,
  padding: "2mm 3mm",
  fontWeight: 700,
  fontSize: "8.5pt",
  textAlign: align,
  background: "transparent",
  width: width || undefined,
});

const TD = (align = "center", bold = false, highlight = false, header = false) => ({
  border: B,
  padding: "2mm 3mm",
  fontSize: "8.5pt",
  textAlign: align,
  fontWeight: bold || highlight ? "700" : "400",
  background: header ? "transparent" : "transparent",
});

function getGrade(mark) {
  if (mark >= 95) return "D1";
  if (mark >= 80) return "D2";
  if (mark >= 70) return "C3";
  if (mark >= 65) return "C4";
  if (mark >= 60) return "C5";
  if (mark >= 55) return "C6";
  if (mark >= 50) return "P7";
  if (mark >= 45) return "P8";
  return "F9";
}
function getAgg(grade) {
  return { D1:1, D2:2, C3:3, C4:4, C5:5, C6:6, P7:7, P8:8, F9:9 }[grade] || 9;
}

const Watermark = memo(() => (
  <img
    src={LOGO_B64}
    alt=""
    style={{
      position: "absolute",
      top: "50%", left: "50%",
      transform: "translate(-50%, -50%)",
      width: "160mm", height: "160mm",
      objectFit: "contain",
      opacity: 0.18,
      pointerEvents: "none",
      zIndex: 0,
    }}
  />
));

function prePrimaryGrade(mk) {
  const m = parseFloat(mk);
  if (isNaN(m)) return "";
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

function primaryAutoComment(mk) {
  const m = parseFloat(mk);
  if (isNaN(m)) return "AVOID MISSING EXAMS";
  if (m >= 95) return "EXCELLENT";
  if (m >= 80) return "V. GOOD";
  if (m >= 70) return "GOOD";
  if (m >= 65) return "Q.GOOD";
  if (m >= 60) return "F.GOOD";
  if (m >= 55) return "TRIED";
  if (m >= 50) return "FAIRLY TRIED";
  if (m >= 45) return "WORK HARDER";
  return "IMPROVE";
}

function prePrimaryAutoComment(mk) {
  const m = parseFloat(mk);
  if (isNaN(m)) return "AVOID MISSING EXAMS";
  if (m >= 90) return "EXCELLENT";
  if (m >= 80) return "V. GOOD";
  if (m >= 70) return "GOOD";
  if (m >= 65) return "Q.GOOD";
  if (m >= 60) return "F.GOOD";
  if (m >= 55) return "GOOD TRIAL";
  if (m >= 50) return "FAIR TRIAL";
  if (m >= 45) return "TRIED";
  return "IMPROVE";
}

function prePrimaryCTComment(mk) {
  const m = parseFloat(mk);
  if (isNaN(m)) return "";
  if (m >= 95) return "FANTASTIC";
  if (m >= 90) return "EXCELLENT";
  if (m >= 80) return "WONDERFUL";
  if (m >= 75) return "KEEP IT UP";
  if (m >= 70) return "SHE/HE CAN MAKE IT";
  if (m >= 60) return "GOOD TRIAL";
  if (m >= 55) return "TRY TO IMPROVE";
  if (m >= 50) return "PASS MARK";
  return "PUT IN MORE EFFORT";
}

function prePrimaryHTComment(mk) {
  const m = parseFloat(mk);
  if (isNaN(m)) return "";
  if (m >= 95) return "SUPER PERFORMANCE";
  if (m >= 90) return "EXCELLENT";
  if (m >= 80) return "KEEP IT UP";
  if (m >= 75) return "GOOD";
  if (m >= 70) return "WORK FOR DISTINCTION";
  if (m >= 60) return "FAIR GOOD";
  if (m >= 55) return "TRIED";
  if (m >= 50) return "AIM HIGHER";
  return "IMPROVE";
}

const AUTO_COMMENTS = new Set([
  "EXCELLENT", "V. GOOD", "GOOD", "Q.GOOD", "F.GOOD",
  "TRIED", "FAIRLY TRIED", "WORK HARDER", "IMPROVE",
  "AVOID MISSING EXAMS", "GOOD TRIAL", "FAIR TRIAL",
]);

function resolveComment(storedComment, autoFn, mark) {
  if (storedComment && !AUTO_COMMENTS.has(storedComment)) {
    return storedComment;
  }
  return autoFn(mark);
}

function divisionAutoComment(division) {
  const d = (division || "").toString().toUpperCase().replace(/^DIV\.?\s*/, "").trim();
  return (
    {
      "1": "EXCELLENT PERFORMANCE",
      "2": "GOOD EFFORT. YOU CAN IMPROVE TO DIVISION 1.",
      "3": "FAIR PERFORMANCE. PUT IN MORE EFFORT TO IMPROVE",
      "4": "MORE EFFORT IS STILL NEEDED IN ALL SUBJECTS",
      U: "MUCH IMPROVEMENT IS NEEDED IN ALL SUBJECTS",
      X: "AVOID MISSING EXAMS",
    }[d] || ""
  );
}

function htDivisionAutoComment(division) {
  const d = (division || "").toString().toUpperCase().replace(/^DIV\.?\s*/, "").trim();
  return (
    {
      "1": "PROMISING RESULTS. KEEP IT UP",
      "2": "WORK HARDER FOR DIV. I",
      "3": "DOUBLE YOUR EFFORT FOR BETTER RESULTS",
      "4": "MORE EFFORT IS STILL NEEDED IN ALL SUBJECTS",
      U: "A LOT IS STILL NEEDED IN ALL LEARNING AREAS",
      X: "AVOID MISSING EXAMS",
    }[d] || ""
  );
}

// ── PRIMARY REPORT CARD ────────────────────────────────────
const ReportCard = memo(function ReportCard({ s, settings }) {
  const subjects    = getSubjectsForClass(s?.class || "", settings) || [];
  const marks       = s.marks || {};
  const renderMaybe = (v) => (v === undefined || v === null || v === "" ? "" : v);

  const rows = useMemo(
    () => subjects
      .map(subj => {
        const r = { subj, ...(marks[subj] || {}) };
        const isLiteracyII = /^(LITERACY\s*(II|2))$/i.test((subj || "").toString().trim());

        let finalMk  = r.finalMk ?? null;
        let finalAgg = isLiteracyII ? null : (r.finalAgg ?? null);

        if (finalMk === null) {
          const vals = [r.botMk, r.mtMk, r.eotMk]
            .map(v => parseFloat(v))
            .filter(v => Number.isFinite(v));

          if (vals.length) {
            const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
            finalMk = parseFloat(avg.toFixed(1));
            finalAgg = isLiteracyII ? null : getAgg(getGrade(finalMk));
          }
        }

        return { ...r, finalMk, finalAgg };
      })
      .filter(r => [r.botMk, r.mtMk, r.eotMk].some(v => v !== undefined && v !== null && v !== "")),
    [subjects, marks]
  );

  const sumMk = (key) => rows.reduce((a, r) => a + (parseFloat(r[key]) || 0), 0);
  const n     = rows.length || 1;

  const botTotal   = sumMk("botMk");
  const botAgg     = sumMk("botAgg");
  const mtTotal    = sumMk("mtMk");
  const mtAgg      = sumMk("mtAgg");
  const eotTotal   = sumMk("eotMk");
  const eotAgg     = sumMk("eotAgg");
  const finalTotal = rows.reduce((a, r) => a + (r.finalMk || 0), 0);

  const finalAggTotal = s._calc?.finalAggTotal
    ?? rows.reduce((a, r) => a + (r.finalAgg || 0), 0);

  const termLabel = s._printTerm ?? (settings.term === "ONE" ? "T1" : settings.term === "TWO" ? "T2" : "T3");

  return (
    <div style={{ width: "100%", minHeight: "277mm", background: "#fff", fontFamily: "Arial, sans-serif", padding: "8mm 10mm", boxSizing: "border-box", position: "relative", overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <Watermark />
      <div style={{ position: "relative", zIndex: 1, flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>

        <div style={{ display: "flex", alignItems: "center", marginBottom: "3mm" }}>
          <img src={LOGO_B64} alt="School Badge" style={{ width: "18mm", height: "18mm", objectFit: "contain", flexShrink: 0, marginRight: "3mm" }} />
          <div style={{ flex: 1, textAlign: "center" }}>
            <div style={{ fontSize: "22pt", fontWeight: 900 }}>{settings.schoolName}</div>
            <div style={{ fontSize: "8pt" }}>{settings.address}</div>
            <div style={{ fontSize: "8pt" }}>{settings.tel}</div>
            <div style={{ fontSize: "9.5pt", fontWeight: 700, marginTop: "2mm", textDecoration: "underline" }}>
              PRIMARY LEVEL END OF TERM REPORT {settings.year} {termLabel}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: "4mm", marginBottom: "3mm", alignItems: "flex-start" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
            {s.photoUrl
              ? <img src={s.photoUrl} alt={s.name} style={{ width: "20mm", height: "24mm", objectFit: "cover", border: B }} />
              : <div style={{ width: "20mm", height: "24mm", border: B }}></div>}
          </div>
          <div style={{ flex: 1, fontSize: "8.5pt" }}>
            <div style={{ fontSize: "11pt", fontWeight: 900, marginBottom: "2mm" }}>{s.name}</div>
            <div style={{ marginBottom: "1.5mm" }}><span style={{ fontWeight: 700 }}>Class </span><span>{s.class || ""}</span></div>
            <div style={{ marginBottom: "1.5mm" }}><span style={{ fontWeight: 700 }}>Sex </span><span>{s.sex || ""}</span></div>
            <div style={{ marginBottom: "1.5mm" }}><span style={{ fontWeight: 700 }}>LIN </span><span>{s.conduct?.lin || ""}</span></div>
            <div><span style={{ fontWeight: 700 }}>House </span><span>{s.house || ""}</span></div>
            <div style={{ marginTop: "1.5mm" }}><span style={{ fontWeight: 700 }}>SchPay </span><span>{s.studentId || ""}</span></div>
          </div>
          <div style={{ border: B, flexShrink: 0, minWidth: "45mm" }}>
            <div style={{ textAlign: "center", fontWeight: 700, fontSize: "8.5pt", borderBottom: B, padding: "1.5mm 3mm", background: "transparent" }}>POSITIONING</div>
            <div style={{ display: "flex", borderBottom: B }}>
              <div style={{ flex: 1, borderRight: B, padding: "1.5mm 2mm", fontWeight: 700, fontSize: "7.5pt" }}>POSITION (CLASS)</div>
              <div style={{ flex: 1, padding: "1.5mm 2mm", fontWeight: 700, fontSize: "8pt", textAlign: "center" }}>{s._calc?.position || ""} out of {s._calc?.outOf || ""}</div>
            </div>
          </div>
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "7.5pt", marginBottom: "2mm" }}>
          <thead>
            <tr>
              <th style={TH("left", "22mm")}>SUBJECT</th>
              <th style={TH("center")} colSpan={2}>BOT</th>
              <th style={TH("center")} colSpan={2}>MT</th>
              <th style={TH("center")} colSpan={2}>EOT</th>
              <th style={TH("center")} colSpan={2}>FINAL</th>
              <th style={TH("center", "30mm")}>TEACHER COMMENTS</th>
              <th style={TH("center", "12mm")}>INITIALS</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.subj}>
                <td style={TD("left", true)}>{r.subj}</td>
                <td style={{ ...TD("center"), borderRight: "none" }}>{renderMaybe(r.botMk)}</td>
                <td style={{ ...TD("center"), borderLeft: "1px solid #bbb" }}>{renderMaybe(r.botAgg)}</td>
                <td style={{ ...TD("center"), borderRight: "none" }}>{renderMaybe(r.mtMk)}</td>
                <td style={{ ...TD("center"), borderLeft: "1px solid #bbb" }}>{renderMaybe(r.mtAgg)}</td>
                <td style={{ ...TD("center"), borderRight: "none" }}>{renderMaybe(r.eotMk)}</td>
                <td style={{ ...TD("center"), borderLeft: "1px solid #bbb" }}>{renderMaybe(r.eotAgg)}</td>
                <td style={{ ...TD("center", false, true), borderRight: "none" }}>{r.finalMk ?? ""}</td>
                <td style={{ ...TD("center", false, true), borderLeft: "1px solid #bbb" }}>{r.finalAgg ?? ""}</td>
                <td style={TD("left")}>{resolveComment(r.comment, primaryAutoComment, r.finalMk ?? r.eotMk)}</td>
                <td style={TD("center")}>{r.initials || ""}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "7.5pt", marginBottom: "2mm" }}>
          <thead>
            <tr>
              <th style={TH("center", "28mm")} colSpan={2}>SUMMARY OF TERM PERFORMANCE</th>
              <th style={TH("center")}>BOT</th>
              <th style={TH("center")}>MT</th>
              <th style={TH("center")}>EOT</th>
              <th style={TH("center")}>FINAL</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["TOTAL",     botTotal,                    mtTotal,                    eotTotal,                    finalTotal.toFixed(1)],
              ["AVERAGE",   (botTotal / n).toFixed(2),   (mtTotal / n).toFixed(2),   (eotTotal / n).toFixed(2),   (finalTotal / n).toFixed(2)],
              ["AGGREGATE", botAgg,                      mtAgg,                      eotAgg,                      finalAggTotal],
              ["DIVISION",  s._calc?.botDivision || "—", s._calc?.mtDivision || "—", s._calc?.eotDivision || "—", s._calc?.division || "—"],
            ].map(([param, b, m, e, f]) => (
              <tr key={param}>
                <td style={TD("left", true)} colSpan={2}>{param}</td>
                <td style={TD("center")}>{b}</td>
                <td style={TD("center")}>{m}</td>
                <td style={TD("center")}>{e}</td>
                <td style={{ ...TD("center"), fontWeight: 700 }}>{f}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "7pt", marginBottom: "2mm" }}>
          <tbody>
            <tr>
              <td style={{ border: B, padding: "1mm 2mm", fontWeight: 700, fontSize: "7.5pt", background: "transparent", width: "24mm" }}>GRADING SYSTEM</td>
              {[["D1","95-100"],["D2","80-94"],["C3","70-79"],["C4","65-69"],["C5","60-64"],["C6","55-59"],["P7","50-54"],["P8","45-49"],["F9","0-44"]].map(([g, r]) => (
                <td key={g} style={{ border: B, padding: "1mm 2mm", textAlign: "center", background: "transparent" }}>
                  <div style={{ fontWeight: 700 }}>{g}</div><div>{r}</div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>

        <div style={{ border: B, padding: "2mm 3mm", marginBottom: "2mm", fontSize: "8.5pt" }}>
          <div style={{ fontWeight: 700, marginBottom: "1mm" }}>Conduct Report</div>
          <div style={{ borderBottom: "1px solid #555", minHeight: "12mm", fontStyle: "italic" }}>{s.conduct?.punctuality || ""}</div>
        </div>
        <div style={{ border: B, padding: "2mm 3mm", marginBottom: "2mm", fontSize: "8.5pt" }}>
          <div style={{ fontWeight: 700, marginBottom: "1mm" }}>Class Teacher's Comments</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div style={{ fontStyle: "italic", flex: 1, minHeight: "12mm" }}>{s.ctComment || divisionAutoComment(s._calc?.division)}</div>
            <div style={{ textAlign: "center", marginLeft: "4mm", flexShrink: 0 }}>
              <div style={{ fontSize: "7.5pt", marginBottom: "1mm" }}>Signature</div>
              <div style={{ borderBottom: "1px solid #555", width: "30mm" }}></div>
            </div>
          </div>
        </div>
        <div style={{ border: B, padding: "2mm 3mm", marginBottom: "3mm", fontSize: "8.5pt" }}>
          <div style={{ fontWeight: 700, marginBottom: "1mm" }}>Head Teacher's Comments</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div style={{ fontStyle: "italic", flex: 1, minHeight: "12mm" }}>{s.htComment || htDivisionAutoComment(s._calc?.division)}</div>
            <div style={{ textAlign: "center", marginLeft: "4mm", flexShrink: 0 }}>
              <div style={{ fontSize: "7.5pt", marginBottom: "1mm" }}>Signature</div>
              <div style={{ borderBottom: "1px solid #555", width: "30mm" }}></div>
            </div>
          </div>
        </div>
        <div style={{ fontSize: "8.5pt", marginBottom: "1.5mm" }}>
          <span style={{ fontWeight: 700 }}>Next Term Starts </span>
          <span style={{ borderBottom: "1px solid #555", display: "inline-block", minWidth: "28mm", marginRight: "6mm" }}>{settings.termStart}</span>
          <span style={{ fontWeight: 700 }}>And Ends </span>
          <span style={{ borderBottom: "1px solid #555", display: "inline-block", minWidth: "28mm" }}>{settings.termEnd}</span>
        </div>
        <div style={{ fontSize: "7.5pt", textAlign: "center", marginBottom: 12 }}>THIS REPORT IS NOT VALID WITHOUT THE HEADTEACHER'S STAMP AND SIGNATURE</div>
        <div style={{ textAlign: "center", fontSize: "9pt", fontStyle: "italic", letterSpacing: "3px" }}>EXPLORE THE HEIGHT</div>
      </div>
    </div>
  );
});

// ── PRE-PRIMARY REPORT CARD ────────────────────────────────
const PrePrimaryCard = memo(function PrePrimaryCard({ s, settings }) {
  const subjects    = getSubjectsForClass(s?.class || "", settings) || [];
  const marks       = s.marks || {};
  const renderMaybe = (v) => (v === undefined || v === null || v === "" ? "" : v);

  const rows = useMemo(
    () => subjects
      .map(subj => {
        const r = { subj, ...(marks[subj] || {}) };
        const vals = [r.botMk, r.mtMk, r.eotMk]
          .map(v => parseFloat(v))
          .filter(v => !isNaN(v));
        const finalMk = vals.length ? parseFloat((vals.reduce((a, v) => a + v, 0) / vals.length).toFixed(1)) : null;
        return { ...r, finalMk };
      })
      .filter(r => [r.botMk, r.mtMk, r.eotMk].some(v => v !== undefined && v !== null && v !== "")),
    [subjects, marks]
  );

  const termLabel = s._printTerm ?? (settings.term === "ONE" ? "T1" : settings.term === "TWO" ? "T2" : "T3");

  return (
    <div style={{ width: "100%", minHeight: "277mm", background: "#fff", fontFamily: "Arial, sans-serif", padding: "8mm 10mm", boxSizing: "border-box", position: "relative", overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <Watermark />
      <div style={{ position: "relative", zIndex: 1, flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>

        <div style={{ display: "flex", alignItems: "center", marginBottom: "3mm" }}>
          <img src={LOGO_B64} alt="School Badge" style={{ width: "18mm", height: "18mm", objectFit: "contain", flexShrink: 0, marginRight: "3mm" }} />
          <div style={{ flex: 1, textAlign: "center" }}>
            <div style={{ fontSize: "22pt", fontWeight: 900 }}>{settings.schoolName}</div>
            <div style={{ fontSize: "8pt" }}>{settings.address}</div>
            <div style={{ fontSize: "8pt" }}>{settings.tel}</div>
            <div style={{ fontSize: "9.5pt", fontWeight: 700, marginTop: "2mm", textDecoration: "underline" }}>
              PRE-PRIMARY LEVEL END OF TERM REPORT {settings.year} {termLabel}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: "4mm", marginBottom: "3mm", alignItems: "flex-start" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
            {s.photoUrl
              ? <img src={s.photoUrl} alt={s.name} style={{ width: "20mm", height: "24mm", objectFit: "cover", border: B }} />
              : <div style={{ width: "20mm", height: "24mm", border: B }}></div>}
          </div>
          <div style={{ flex: 1, fontSize: "8.5pt" }}>
            <div style={{ fontSize: "11pt", fontWeight: 900, marginBottom: "2mm" }}>{s.name}</div>
            <div style={{ marginBottom: "1.5mm" }}><span style={{ fontWeight: 700 }}>Class </span><span>{s.class || ""}</span></div>
            <div style={{ marginBottom: "1.5mm" }}><span style={{ fontWeight: 700 }}>Gender </span><span>{s.sex || ""}</span></div>
            <div style={{ marginBottom: "1.5mm" }}><span style={{ fontWeight: 700 }}>LIN </span><span>{s.conduct?.lin || ""}</span></div>
            <div style={{ marginBottom: "1.5mm" }}><span style={{ fontWeight: 700 }}>SchPay </span><span>{s.studentId || ""}</span></div>
            <div><span style={{ fontWeight: 700 }}>House </span><span>{s.house || ""}</span></div>
          </div>
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "7.5pt", marginBottom: "2mm" }}>
          <thead>
            <tr>
              <th style={TH("left", "22mm")}>SUBJECT</th>
              <th style={TH("center")} colSpan={2}>BOT</th>
              <th style={TH("center")} colSpan={2}>MT</th>
              <th style={TH("center")} colSpan={2}>EOT</th>
              <th style={TH("center")} colSpan={2}>FINAL</th>
              <th style={TH("center", "30mm")}>COMMENT</th>
              <th style={TH("center", "12mm")}>INITIALS</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.subj}>
                <td style={TD("left", true)}>{r.subj}</td>
                <td style={{ ...TD("center"), borderRight: "none" }}>{renderMaybe(r.botMk)}</td>
                <td style={{ ...TD("center"), borderLeft: "1px solid #bbb" }}>{prePrimaryGrade(r.botMk)}</td>
                <td style={{ ...TD("center"), borderRight: "none" }}>{renderMaybe(r.mtMk)}</td>
                <td style={{ ...TD("center"), borderLeft: "1px solid #bbb" }}>{prePrimaryGrade(r.mtMk)}</td>
                <td style={{ ...TD("center"), borderRight: "none" }}>{renderMaybe(r.eotMk)}</td>
                <td style={{ ...TD("center"), borderLeft: "1px solid #bbb" }}>{prePrimaryGrade(r.eotMk)}</td>
                <td style={{ ...TD("center", false, true), borderRight: "none" }}>{r.finalMk ?? ""}</td>
                <td style={{ ...TD("center", false, true), borderLeft: "1px solid #bbb" }}>{r.finalMk !== null ? prePrimaryGrade(r.finalMk) : ""}</td>
                <td style={TD("left")}>{resolveComment(r.comment, prePrimaryAutoComment, r.finalMk ?? r.eotMk)}</td>
                <td style={TD("center")}>{r.initials || ""}</td>
              </tr>
            ))}
            <tr>
              <td style={TD("left", true)} colSpan={9}>TOTAL AVERAGE</td>
              <td style={{ ...TD("center"), fontWeight: 700 }} colSpan={2}>
                {rows.length ? (rows.reduce((a, r) => a + (r.finalMk || 0), 0) / rows.length).toFixed(2) : ""}
              </td>
            </tr>
            <tr>
              <td style={TD("left", true)} colSpan={9}>DIVISION</td>
              <td style={{ ...TD("center"), fontWeight: 700 }} colSpan={2}>
                {s._calc?.division || ""}
              </td>
            </tr>
          </tbody>
        </table>

        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "7pt", marginBottom: "2mm" }}>
          <tbody>
            <tr>
              <td style={{ border: B, padding: "1mm 2mm", fontWeight: 700, fontSize: "7.5pt", background: "transparent", width: "24mm" }}>GRADING SCALE</td>
              {[["A+","90-100"],["A","80-89"],["B+","70-79"],["B","65-69"],["C+","60-64"],["C","55-59"],["D","50-54"],["E","45-49"],["F","0-44"]].map(([g, r]) => (
                <td key={g} style={{ border: B, padding: "1mm 2mm", textAlign: "center", background: "transparent" }}>
                  <div style={{ fontWeight: 700 }}>{g}</div><div>{r}</div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>

        <div style={{ border: B, padding: "2mm 3mm", marginBottom: "2mm", fontSize: "8.5pt" }}>
          <div style={{ fontWeight: 700, marginBottom: "1mm" }}>Conduct Report</div>
          <div style={{ borderBottom: "1px solid #555", minHeight: "12mm", fontStyle: "italic" }}>{s.conduct?.punctuality || ""}</div>
        </div>
        <div style={{ border: B, padding: "2mm 3mm", marginBottom: "2mm", fontSize: "8.5pt" }}>
          <div style={{ fontWeight: 700, marginBottom: "1mm" }}>Class Teacher's Comments</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div style={{ fontStyle: "italic", flex: 1, minHeight: "12mm" }}>{s.ctComment || prePrimaryCTComment(s._calc?.average)}</div>
            <div style={{ textAlign: "center", marginLeft: "4mm", flexShrink: 0 }}>
              <div style={{ fontSize: "7.5pt", marginBottom: "1mm" }}>Signature</div>
              <div style={{ borderBottom: "1px solid #555", width: "30mm" }}></div>
            </div>
          </div>
        </div>
        <div style={{ border: B, padding: "2mm 3mm", marginBottom: "3mm", fontSize: "8.5pt" }}>
          <div style={{ fontWeight: 700, marginBottom: "1mm" }}>Head Teacher's Comments</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div style={{ fontStyle: "italic", flex: 1, minHeight: "12mm" }}>{s.htComment || prePrimaryHTComment(s._calc?.average)}</div>
            <div style={{ textAlign: "center", marginLeft: "4mm", flexShrink: 0 }}>
              <div style={{ fontSize: "7.5pt", marginBottom: "1mm" }}>Signature</div>
              <div style={{ borderBottom: "1px solid #555", width: "30mm" }}></div>
            </div>
          </div>
        </div>
        <div style={{ fontSize: "8.5pt", marginBottom: "1.5mm" }}>
          <span style={{ fontWeight: 700 }}>Next Term Starts </span>
          <span style={{ borderBottom: "1px solid #555", display: "inline-block", minWidth: "28mm", marginRight: "6mm" }}>{settings.termStart}</span>
          <span style={{ fontWeight: 700 }}>And Ends </span>
          <span style={{ borderBottom: "1px solid #555", display: "inline-block", minWidth: "28mm" }}>{settings.termEnd}</span>
        </div>
        <div style={{ fontSize: "7.5pt", textAlign: "center", marginBottom: 12 }}>THIS REPORT IS NOT VALID WITHOUT THE HEADTEACHER'S STAMP AND SIGNATURE</div>
        <div style={{ textAlign: "center", fontSize: "9pt", fontStyle: "italic", letterSpacing: "3px" }}>EXPLORE THE HEIGHT</div>
      </div>
    </div>
  );
});

// ── MARKS ROW ─────────────────────────────────────────────
const MarksRow = memo(function MarksRow({ s, i, subjects, marks, setMark }) {
  return (
    <tr style={{ background: i % 2 === 0 ? "#fff" : "#fafbfd" }}>
      <td style={{ padding: "6px 14px", border: "1px solid #d1dbe8", fontWeight: 600, color: "#1a3a5c", position: "sticky", left: 0, background: i % 2 === 0 ? "#fff" : "#fafbfd", zIndex: 1 }}>
        {s.name}
      </td>
      {subjects.map(subj =>
        ["botMk", "mtMk", "eotMk"].map(key => (
          <td key={subj + key} style={{ padding: "4px 6px", border: "1px solid #d1dbe8", textAlign: "center" }}>
            <input
              type="number" min="0" max="100"
              value={marks[subj]?.[key] ?? ""}
              onChange={e => setMark(s.id, subj, key, e.target.value)}
              style={{ width: 52, padding: "4px 6px", border: "1px solid #d1dbe8", borderRadius: 4, fontSize: 12, textAlign: "center" }}
            />
          </td>
        ))
      )}
    </tr>
  );
});

// ── MARKS IMPORT ───────────────────────────────────────────
const MarksImport = memo(function MarksImport() {
  const [students, setStudents] = useState([]);
  const [classes,  setClasses]  = useState([]);
  const [cls,      setCls]      = useState("");
  const [subjects, setSubjects] = useState([]);
  const [marks,    setMarks]    = useState({});
  const [saving,   setSaving]   = useState(false);
  const [msg,      setMsg]      = useState("");

  useEffect(() => {
    fetch(`${BASE}/api/students`).then(r => r.json()).then(d => {
      setStudents(d);
      setClasses([...new Set(d.map(s => s.class).filter(Boolean))].sort());
    });
    fetch(`${BASE}/api/subjects`).then(r => r.json()).then(setSubjects);
  }, []);

  const filtered = useMemo(
    () => cls ? students.filter(s => s.class === cls) : students,
    [cls, students]
  );

  useEffect(() => {
    const m = {};
    filtered.forEach(s => {
      m[s.id] = {};
      subjects.forEach(subj => {
        m[s.id][subj] = {
          botMk: s.marks?.[subj]?.botMk ?? "",
          mtMk:  s.marks?.[subj]?.mtMk  ?? "",
          eotMk: s.marks?.[subj]?.eotMk ?? "",
          initials: s.marks?.[subj]?.initials ?? "",
          comment:  s.marks?.[subj]?.comment  ?? "",
        };
      });
    });
    setMarks(m);
  }, [cls, students, subjects]);

  const setMark = useCallback((sid, subj, key, val) => {
    setMarks(prev => ({
      ...prev,
      [sid]: { ...prev[sid], [subj]: { ...(prev[sid]?.[subj] || {}), [key]: val } },
    }));
  }, []);

  const saveAll = useCallback(async () => {
    setSaving(true); setMsg("");
    await Promise.all(
      filtered.map(s =>
        fetch(`${BASE}/api/students/${s.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ marks: marks[s.id] || {} }),
        })
      )
    );
    setSaving(false);
    setMsg(`✅ Marks saved for ${filtered.length} students!`);
  }, [filtered, marks]);

  return (
    <div>
      {msg && (
        <div style={{ background: "#dcfce7", color: "#166534", border: "1px solid #bbf7d0", borderRadius: 8, padding: "12px 16px", marginBottom: 16, fontSize: 13 }}>
          {msg}
        </div>
      )}
      <div style={{ display: "flex", gap: 12, marginBottom: 20, alignItems: "center", flexWrap: "wrap" }}>
        <select value={cls} onChange={e => setCls(e.target.value)} style={{ padding: "9px 12px", border: "1.5px solid #d1dbe8", borderRadius: 7, fontSize: 13, minWidth: 160 }}>
          <option value="">— Select a Class —</option>
          {classes.map(c => <option key={c}>{c}</option>)}
        </select>
        <span style={{ fontSize: 13, color: "#6b7e96" }}>{filtered.length} students</span>
        <button onClick={saveAll} disabled={saving} style={{ marginLeft: "auto", padding: "9px 20px", background: "#2563a8", color: "#fff", border: "none", borderRadius: 7, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
          {saving ? "Saving…" : "💾 Save All Marks"}
        </button>
      </div>

      {filtered.length === 0 && (
        <div style={{ padding: 32, textAlign: "center", color: "#6b7e96", background: "#fff", borderRadius: 10, border: "1px solid #d1dbe8" }}>
          Select a class above to start entering marks.
        </div>
      )}

      {filtered.length > 0 && (
        <div style={{ overflowX: "auto", background: "#fff", borderRadius: 10, border: "1px solid #d1dbe8" }}>
          <table style={{ borderCollapse: "collapse", fontSize: 12, whiteSpace: "nowrap" }}>
            <thead>
              <tr style={{ background: "#f0f4f8" }}>
                <th style={{ padding: "8px 14px", border: "1px solid #d1dbe8", fontWeight: 700, color: "#6b7e96", position: "sticky", left: 0, background: "#f0f4f8", minWidth: 160, zIndex: 2 }}>Student</th>
                {subjects.map(subj => (
                  <th key={subj} colSpan={3} style={{ padding: "8px 12px", border: "1px solid #d1dbe8", fontWeight: 700, color: "#1a3a5c", textAlign: "center", minWidth: 180 }}>{subj}</th>
                ))}
              </tr>
              <tr style={{ background: "#fafbfd" }}>
                <th style={{ padding: "6px 14px", border: "1px solid #d1dbe8", position: "sticky", left: 0, background: "#fafbfd", zIndex: 2 }}></th>
                {subjects.map(subj =>
                  ["BOT", "MT", "EOT"].map(t => (
                    <th key={subj + t} style={{ padding: "6px 8px", border: "1px solid #d1dbe8", fontWeight: 600, color: "#6b7e96", textAlign: "center", minWidth: 58 }}>{t}</th>
                  ))
                )}
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, i) => (
                <MarksRow key={s.id} s={s} i={i} subjects={subjects} marks={marks[s.id] || {}} setMark={setMark} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
});

// ── MAIN REPORTS COMPONENT ─────────────────────────────────
export default function Reports() {
  const [students,       setStudents]       = useState([]);
  const [settings,       setSettings]       = useState(null);
  const [cls,            setCls]            = useState("");
  const [classes,        setClasses]        = useState([]);
  const [printTerm,      setPrintTerm]      = useState("T1");
  const [preview,        setPreview]        = useState([]);
  const [previewPage,    setPreviewPage]    = useState(0);
  const [activeTab,      setActiveTab]      = useState("print");
  const [xlsRows,        setXlsRows]        = useState([]);
  const [xlsHeaders,     setXlsHeaders]     = useState([]);
  const [mapping,        setMapping]        = useState({});
  const [importMsg,      setImportMsg]      = useState("");
  const [importing,      setImporting]      = useState(false);
  const [importProgress, setImportProgress] = useState({ done: 0, total: 0 });
  const [selectedId,     setSelectedId]     = useState("");
  const [studentSearch,  setStudentSearch]  = useState("");
  const fileRef = useRef();

  useEffect(() => {
    getStudents().then(d => {
      setStudents(d);
      setClasses([...new Set(d.map(s => s.class).filter(Boolean))].sort());
    });
  }, []);

  useEffect(() => {
    if (activeTab === "print") {
      getStudents().then(d => {
        setStudents(d);
        setClasses([...new Set(d.map(s => s.class).filter(Boolean))].sort());
      });
    }
  }, [activeTab]);

  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  useEffect(() => {
    if (activeTab === "print") {
      getSettings().then(setSettings);
    }
  }, [activeTab]);

  const filteredStudents = useMemo(
    () => cls ? students.filter(s => s.class === cls) : students,
    [cls, students]
  );

  const searchResults = useMemo(() => {
    if (!studentSearch) return [];
    const q = studentSearch.toLowerCase();
    return students.filter(s => (s.name || "").toLowerCase().includes(q));
  }, [studentSearch, students]);

  const PAGE_SIZE    = 10;
  const totalPages   = Math.ceil(preview.length / PAGE_SIZE);
  const visibleCards = useMemo(
    () => preview.slice(previewPage * PAGE_SIZE, (previewPage + 1) * PAGE_SIZE),
    [preview, previewPage]
  );

  // Prepare a student with the right term's marks injected
  const prepareForTerm = useCallback((s) => ({
  ...studentForTerm(s, printTerm),
  class: getClassForTerm(s, printTerm), // ← show class they were in THAT term
  _printTerm: printTerm, 
}), [printTerm]);

  const doPrint = useCallback((list) => {
    const termList = list.map(prepareForTerm);
    const old = document.getElementById("sjn-print-root");
    if (old) old.remove();
    const container = document.createElement("div");
    container.id = "sjn-print-root";
    container.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;z-index:99999;background:#fff;overflow:auto;";
    document.body.appendChild(container);
    const root = ReactDOM.createRoot(container);
    root.render(
      <div>
        {termList.map(s => (
          <div key={s.id} style={{ pageBreakAfter: "always", breakAfter: "page" }}>
            {isPrePrimary(s.class)
              ? <PrePrimaryCard s={s} settings={settings} />
              : <ReportCard    s={s} settings={settings} />}
          </div>
        ))}
      </div>
    );
    setTimeout(() => {
      window.print();
      let cleaned = false;
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        window.removeEventListener("afterprint", cleanup);
        clearInterval(pollInterval);
        root.unmount();
        container.remove();
      };
      window.addEventListener("afterprint", cleanup);
      const pollInterval = setInterval(() => { if (!document.hidden) setTimeout(cleanup, 400); }, 500);
      setTimeout(cleanup, 60000);
    }, 800);
  }, [settings, prepareForTerm]);

  const printAll    = useCallback(() => doPrint(cls ? students.filter(s => s.class === cls) : students), [doPrint, cls, students]);
  const printSingle = useCallback(() => { if (!selectedId) return alert("Select a student first."); doPrint(students.filter(s => s.id === selectedId)); }, [doPrint, selectedId, students]);
  const previewClass  = useCallback(() => { setPreview(cls ? students.filter(s => s.class === cls) : students); setPreviewPage(0); }, [cls, students]);
  const previewSingle = useCallback(() => { if (!selectedId) return alert("Select a student first."); setPreview(students.filter(s => s.id === selectedId)); setPreviewPage(0); }, [selectedId, students]);
  const clearPreview  = useCallback(() => { setPreview([]); setPreviewPage(0); }, []);

  const normalizeHeader = (key) =>
    (key || "").toString().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

  const isNumericLike = (value) => {
    const str = (value ?? "").toString().trim();
    if (!str) return false;
    return /^[\d.\-]+$/.test(str);
  };

  const pickRowValue = (row, preferredKey, aliases = []) => {
    if (!row || typeof row !== "object") return "";
    if (preferredKey && row[preferredKey] != null && row[preferredKey] !== "") return row[preferredKey];
    const aliasSet = new Set(aliases.map(normalizeHeader));
    for (const [k, v] of Object.entries(row)) {
      if (!aliasSet.has(normalizeHeader(k))) continue;
      if (v == null || v === "") continue;
      return v;
    }
    return "";
  };

  const pickStudentName = (row, preferredKey) => {
    const aliases = ["name", "student name", "full name", "pupil name", "learner name"];
    const preferred = pickRowValue(row, preferredKey, aliases);
    const preferredStr = (preferred ?? "").toString().trim();
    if (preferredStr && !isNumericLike(preferredStr)) return preferredStr;
    const aliasSet = new Set(aliases.map(normalizeHeader));
    for (const [k, v] of Object.entries(row || {})) {
      if (!aliasSet.has(normalizeHeader(k))) continue;
      const text = (v ?? "").toString().trim();
      if (!text || isNumericLike(text)) continue;
      return text;
    }
    return preferredStr;
  };

  const scoreNameColumn = (rows, key) => {
    if (!key) return 0;
    let textLike = 0, nonEmpty = 0;
    for (const row of rows.slice(0, 200)) {
      const value = (row?.[key] ?? "").toString().trim();
      if (!value) continue;
      nonEmpty += 1;
      if (!isNumericLike(value) && value.length >= 2) textLike += 1;
    }
    return nonEmpty ? textLike / nonEmpty : 0;
  };

  const chooseBestNameKey = (rows, headers, preferredKey) => {
    const aliases = new Set(["name", "student name", "full name", "pupil name", "learner name"]);
    const aliasHeaders = headers.filter(h => aliases.has(normalizeHeader(h)));
    const candidates = [...new Set([preferredKey, ...aliasHeaders].filter(Boolean))];
    if (!candidates.length) return preferredKey || "";
    let bestKey = candidates[0], bestScore = -1;
    for (const key of candidates) {
      const score = scoreNameColumn(rows, key);
      if (score > bestScore) { bestScore = score; bestKey = key; }
    }
    return bestKey;
  };

  const cellText = (value) => (value ?? "").toString().trim();

  const detectHeaderRowInfo = (matrix) => {
    const nameAliases  = new Set(["name", "student name", "full name", "pupil name", "learner name"]);
    const sexAliases   = new Set(["sex", "gender", "m/f"]);
    const classAliases = new Set(["class", "grade"]);
    const houseAliases = new Set(["house"]);
    for (let r = 0; r < Math.min(matrix.length, 20); r++) {
      const row = matrix[r] || [];
      let nameIdx = -1, sexIdx = -1, classIdx = -1, houseIdx = -1;
      row.forEach((cell, i) => {
        const n = normalizeHeader(cellText(cell));
        if (nameIdx  < 0 && nameAliases.has(n))  nameIdx  = i;
        if (sexIdx   < 0 && sexAliases.has(n))   sexIdx   = i;
        if (classIdx < 0 && classAliases.has(n)) classIdx = i;
        if (houseIdx < 0 && houseAliases.has(n)) houseIdx = i;
      });
      if (nameIdx >= 0) return { rowIdx: r, nameIdx, sexIdx, classIdx, houseIdx };
    }
    return null;
  };

  const parseSheetRows = (ws, sheetName) => {
    const matrix = XLSX.utils.sheet_to_json(ws, { defval: "", header: 1, raw: false });
    const info = detectHeaderRowInfo(matrix);
    if (!info) return [];
    const parsed = [];
    for (let r = info.rowIdx + 1; r < matrix.length; r++) {
      const row = matrix[r] || [];
      const name = cellText(row[info.nameIdx]);
      if (!name || isNumericLike(name)) continue;
      parsed.push({
        Name: name,
        Sex:  info.sexIdx   >= 0 ? cellText(row[info.sexIdx])   : "",
        Class: info.classIdx >= 0 ? cellText(row[info.classIdx]) : "",
        House: info.houseIdx >= 0 ? cellText(row[info.houseIdx]) : "",
        __sheetClass: cellText(sheetName),
      });
    }
    return parsed;
  };

  const confirmImport = useCallback(async (overrideMapping, overrideRows) => {
    const activeMapping = overrideMapping ?? mapping;
    const activeRows    = overrideRows    ?? xlsRows;
    if (!activeMapping.name) return alert("Map the Name column first.");

    const normalizeClassCode = (value) =>
      (value || "").toString().trim().toUpperCase().replace(/\s+/g, " ");

    const existingKeys = new Set(
      students.map(s => `${(s.name || "").toLowerCase().trim()}||${normalizeClassCode(s.class)}`)
    );

    const toImport = [];
    let skipped = 0;

    for (const row of activeRows) {
      const name = pickStudentName(row, activeMapping.name);
      if (!name) continue;
      const cls = (
        pickRowValue(row, activeMapping.class, ["class", "grade"]) ||
        row["__sheetClass"] || ""
      ).toString().trim().toUpperCase();
      const dedupeKey = `${name.toLowerCase()}||${normalizeClassCode(cls)}`;
      if (existingKeys.has(dedupeKey)) { skipped++; continue; }
      existingKeys.add(dedupeKey);
      toImport.push({
        name, class: cls,
        sex:   (pickRowValue(row, activeMapping.sex,   ["sex", "gender", "m/f"]) || "M").toString().trim(),
        house:  pickRowValue(row, activeMapping.house, ["house"]).toString().trim(),
      });
    }

    if (!toImport.length) {
      setImportMsg(skipped > 0
        ? `⚠️ All ${skipped} student${skipped !== 1 ? "s" : ""} already exist — nothing imported.`
        : "⚠️ No valid rows found in the file."
      );
      return;
    }

    setImporting(true);
    setImportProgress({ done: 0, total: toImport.length });
    setImportMsg(`⏳ Importing 0 of ${toImport.length}…`);

    const BATCH_SIZE = 10;
    let done = 0;
    for (let i = 0; i < toImport.length; i += BATCH_SIZE) {
      await Promise.all(
        toImport.slice(i, i + BATCH_SIZE).map(student =>
          fetch(`${BASE}/api/students`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...student, marks: {}, ctComment: "", htComment: "", ctInitials: "", conduct: {} }),
          })
        )
      );
      done += Math.min(BATCH_SIZE, toImport.length - i);
      setImportProgress({ done, total: toImport.length });
      setImportMsg(`⏳ Importing ${done} of ${toImport.length}…`);
    }

    const added = toImport.length;
    setImportMsg(skipped > 0
      ? `✅ Imported ${added} student${added !== 1 ? "s" : ""}. ⚠️ Skipped ${skipped} duplicate${skipped !== 1 ? "s" : ""}.`
      : `✅ Imported ${added} student${added !== 1 ? "s" : ""}!`
    );
    setImporting(false);
    setXlsRows([]); setXlsHeaders([]);
    const fresh = await fetch(`${BASE}/api/students`).then(r => r.json());
    setStudents(fresh);
    setClasses([...new Set(fresh.map(s => s.class).filter(Boolean))].sort());
  }, [mapping, xlsRows, students]);

  const handleFile = useCallback((e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (e.target) e.target.value = "";
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const wb = XLSX.read(evt.target.result, { type: "binary" });
      const allData = [];
      for (const sheetName of wb.SheetNames) {
        const ws = wb.Sheets[sheetName];
        const parsedRows = parseSheetRows(ws, sheetName);
        if (parsedRows.length > 0) { allData.push(...parsedRows); continue; }
        const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });
        rows.forEach(row => {
          const cls = row["class"] || row["Class"] || row["CLASS"] || row["grade"] || row["Grade"] || row["GRADE"];
          if (!cls || cls.toString().trim() === "") row["__sheetClass"] = sheetName.trim();
        });
        allData.push(...rows);
      }
      if (!allData.length) return alert("No data found in the file.");
      const headers = Object.keys(allData[0]);
      const detect = (patterns) =>
        headers.find(h => patterns.some(p => h.toLowerCase().trim() === p)) ||
        headers.find(h => patterns.some(p => h.toLowerCase().trim().includes(p))) || "";
      const autoMap = {
        name:  detect(["name", "student name", "full name", "pupil name"]),
        class: detect(["class", "grade"]) || "__sheetClass",
        sex:   detect(["sex", "gender", "m/f"]),
        house: detect(["house"]),
      };
      autoMap.name = chooseBestNameKey(allData, headers, autoMap.name);
      if (!autoMap.name) {
        setXlsRows(allData);
        setXlsHeaders(headers.filter(h => h !== "__sheetClass"));
        setMapping(autoMap);
        setImportMsg("⚠️ Could not detect the Name column. Please map it below.");
        return;
      }
      await confirmImport(autoMap, allData);
    };
    reader.readAsBinaryString(file);
  }, [confirmImport]);

  if (!settings) return <div style={{ padding: 28, color: "#6b7e96" }}>Loading…</div>;

  return (
    <div style={{ padding: 28 }}>
      <style>{`
        @media print {
          body > *:not(#sjn-print-root) { display:none !important; }
          #sjn-print-root { display:block !important; position:static !important; background:#fff !important; }
          #sjn-print-root > div { page-break-after:always !important; break-after:page !important; }
          #sjn-print-root > div > div { min-height:287mm !important; width:100% !important; }
          * { -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
          @page { size:A4 portrait; margin:5mm; }
        }
      `}</style>

      <h1 style={{ fontSize: 20, fontWeight: 800, color: "#1a3a5c", marginBottom: 22 }}>Reports</h1>

      <div style={{ display: "flex", borderBottom: "2px solid #d1dbe8", marginBottom: 24 }}>
        {[["print","🖨️ Print Reports"],["marks","📊 Import Marks"],["import","📥 Import Students"]].map(([key, label]) => (
          <button key={key} onClick={() => setActiveTab(key)} style={{ padding: "10px 22px", fontSize: 13, fontWeight: 600, border: "none", background: "transparent", cursor: "pointer", color: activeTab === key ? "#2563a8" : "#6b7e96", borderBottom: activeTab === key ? "2px solid #2563a8" : "2px solid transparent", marginBottom: -2 }}>
            {label}
          </button>
        ))}
      </div>

      {activeTab === "print" && (
        <>
          {/* ── Term selector bar ── */}
          <div style={{ display: "flex", alignItems: "center", gap: 10, background: "#f0f6ff", border: "1px solid #bfdbfe", borderRadius: 10, padding: "12px 18px", marginBottom: 20 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: "#1e40af" }}>📅 Print Term:</span>
            <div style={{ display: "flex", gap: 8 }}>
              {TERMS.map(t => (
                <button key={t} onClick={() => { setPrintTerm(t); clearPreview(); }}
                  style={{
                    padding: "7px 20px",
                    background: printTerm === t ? "#2563a8" : "#fff",
                    color:      printTerm === t ? "#fff"    : "#1a3a5c",
                    border: `1.5px solid ${printTerm === t ? "#2563a8" : "#d1dbe8"}`,
                    borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer",
                  }}>
                  {t}
                </button>
              ))}
            </div>
            <span style={{ fontSize: 12, color: "#6b7e96", marginLeft: 4 }}>
              All previews and prints will use <strong style={{ color: "#2563a8" }}>{printTerm}</strong> marks
            </span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>
            <div style={uiCard}>
              <div style={uiCardHead}>🏫 By Class</div>
              <div style={{ padding: 20 }}>
                <label style={lbl}>Select Class</label>
                <select value={cls} onChange={e => { setCls(e.target.value); setSelectedId(""); clearPreview(); }} style={{ ...inp, marginBottom: 16 }}>
                  <option value="">— All Classes —</option>
                  {classes.map(c => <option key={c}>{c}</option>)}
                </select>
                <div style={{ display: "flex", gap: 10 }}>
                  <button onClick={previewClass} style={btnOutline}>👁️ Preview</button>
                  <button onClick={printAll}     style={btnPrimary}>🖨️ Print Class</button>
                </div>
              </div>
            </div>

            <div style={uiCard}>
              <div style={uiCardHead}>👤 Individual Student</div>
              <div style={{ padding: 20 }}>
                <label style={lbl}>Search by Name</label>
                <input
                  type="text"
                  placeholder="Type a name to search…"
                  value={studentSearch}
                  onChange={e => { setStudentSearch(e.target.value); setSelectedId(""); clearPreview(); }}
                  style={{ ...inp, marginBottom: 0, borderRadius: studentSearch && searchResults.length > 0 ? "7px 7px 0 0" : "7px" }}
                />

                {studentSearch && (
                  searchResults.length > 0 ? (
                    <div style={{ border: "1px solid #d1dbe8", borderTop: "none", borderRadius: "0 0 7px 7px", maxHeight: 200, overflowY: "auto", marginBottom: 14, background: "#fff", boxShadow: "0 6px 16px rgba(26,58,92,0.12)" }}>
                      {searchResults.slice(0, 12).map(s => (
                        <div
                          key={s.id}
                          onClick={() => { setSelectedId(s.id); setStudentSearch(s.name); clearPreview(); }}
                          style={{ padding: "9px 14px", cursor: "pointer", fontSize: 13, background: selectedId === s.id ? "#eff6ff" : "transparent", borderBottom: "1px solid #f0f4f8", color: selectedId === s.id ? "#2563a8" : "#1a3a5c", fontWeight: selectedId === s.id ? 700 : 400, display: "flex", alignItems: "center", justifyContent: "space-between" }}
                          onMouseEnter={e => { if (selectedId !== s.id) e.currentTarget.style.background = "#f0f6ff"; }}
                          onMouseLeave={e => { e.currentTarget.style.background = selectedId === s.id ? "#eff6ff" : "transparent"; }}
                        >
                          <span>{s.name}</span>
                          <span style={{ fontSize: 11, color: "#6b7e96", background: "#f0f4f8", padding: "2px 8px", borderRadius: 10 }}>{s.class}</span>
                        </div>
                      ))}
                      {searchResults.length > 12 && (
                        <div style={{ padding: "8px 14px", color: "#aab4c0", fontSize: 12, textAlign: "center" }}>
                          {searchResults.length - 12} more — keep typing to narrow down
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{ fontSize: 12, color: "#aab4c0", padding: "8px 4px", marginBottom: 10 }}>
                      No students match "{studentSearch}"
                    </div>
                  )
                )}

                {!studentSearch && (
                  <>
                    <div style={{ fontSize: 11, color: "#aab4c0", margin: "8px 0 4px", textAlign: "center" }}>— or browse all —</div>
                    <select value={selectedId} onChange={e => { setSelectedId(e.target.value); clearPreview(); }} style={{ ...inp, marginBottom: 14 }}>
                      <option value="">— Choose a student —</option>
                      {filteredStudents.map(s => (
                        <option key={s.id} value={s.id}>{s.name} ({s.class})</option>
                      ))}
                    </select>
                  </>
                )}

                {selectedId && (
                  <div style={{ marginBottom: 14, padding: "8px 12px", background: "#eff6ff", borderRadius: 6, fontSize: 12, color: "#2563a8", fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span>
                      ✅ {students.find(s => s.id === selectedId)?.name}
                      <span style={{ fontWeight: 400, color: "#6b7e96", marginLeft: 6 }}>{students.find(s => s.id === selectedId)?.class}</span>
                    </span>
                    <button onClick={() => { setSelectedId(""); setStudentSearch(""); clearPreview(); }} style={{ background: "none", border: "none", color: "#6b7e96", cursor: "pointer", fontSize: 14 }}>✕</button>
                  </div>
                )}

                <div style={{ display: "flex", gap: 10 }}>
                  <button onClick={previewSingle} style={btnOutline}>👁️ Preview</button>
                  <button onClick={printSingle}   style={btnPrimary}>🖨️ Print</button>
                </div>
              </div>
            </div>
          </div>

          {preview.length > 0 && (
            <div style={uiCard}>
              <div style={{ padding: "14px 20px", borderBottom: "1px solid #d1dbe8", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontWeight: 700, color: "#1a3a5c", fontSize: 15 }}>
                  Preview — {preview.length} card{preview.length !== 1 ? "s" : ""} · <span style={{ color: "#2563a8" }}>{printTerm}</span>
                </span>
                <div style={{ display: "flex", gap: 10 }}>
                  <button onClick={() => doPrint(preview)} style={btnPrimary}>🖨️ Print {preview.length} Card{preview.length !== 1 ? "s" : ""}</button>
                  <button onClick={clearPreview} style={btnOutline}>✕ Close</button>
                </div>
              </div>
              {totalPages > 1 && (
                <div style={{ display: "flex", gap: 8, alignItems: "center", padding: "10px 20px", borderBottom: "1px solid #d1dbe8", background: "#f8fafd" }}>
                  <button onClick={() => setPreviewPage(p => Math.max(0, p - 1))} disabled={previewPage === 0} style={{ ...btnOutline, opacity: previewPage === 0 ? 0.4 : 1 }}>← Prev</button>
                  <span style={{ fontSize: 13, color: "#6b7e96" }}>Page {previewPage + 1} of {totalPages} · showing {visibleCards.length} of {preview.length} students</span>
                  <button onClick={() => setPreviewPage(p => Math.min(totalPages - 1, p + 1))} disabled={previewPage === totalPages - 1} style={{ ...btnOutline, opacity: previewPage === totalPages - 1 ? 0.4 : 1 }}>Next →</button>
                </div>
              )}
              <div style={{ padding: 24, background: "#fff" }}>
                {visibleCards.map(s => {
                  const termS = prepareForTerm(s);
                  return (
                    <div key={s.id} style={{ marginBottom: 40 }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#6b7e96", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                        {s.name} — {s.class} {isPrePrimary(s.class) ? "🟣 Pre-Primary" : "🔵 Primary"} · {printTerm}
                      </div>
                      <div style={{ transform: "scale(0.80)", transformOrigin: "top left", width: "125%", boxShadow: "none" }}>
                        {isPrePrimary(s.class)
                          ? <PrePrimaryCard s={termS} settings={settings} />
                          : <ReportCard    s={termS} settings={settings} />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {activeTab === "marks" && <MarksImport />}

      {activeTab === "import" && (
        <div>
          {importMsg && (
            <div style={{
              background: importMsg.startsWith("✅") ? "#dcfce7" : importMsg.startsWith("⏳") ? "#eff6ff" : "#fef3c7",
              color:      importMsg.startsWith("✅") ? "#166534" : importMsg.startsWith("⏳") ? "#1e40af" : "#92400e",
              border:     `1px solid ${importMsg.startsWith("✅") ? "#bbf7d0" : importMsg.startsWith("⏳") ? "#bfdbfe" : "#fde68a"}`,
              borderRadius: 8, padding: "12px 16px", marginBottom: 16, fontSize: 13,
            }}>
              {importMsg}
              {importing && importProgress.total > 0 && (
                <div style={{ marginTop: 8, background: "#bfdbfe", borderRadius: 4, height: 6, overflow: "hidden" }}>
                  <div style={{
                    height: "100%", background: "#2563a8", borderRadius: 4,
                    width: `${Math.round((importProgress.done / importProgress.total) * 100)}%`,
                    transition: "width 0.2s ease",
                  }} />
                </div>
              )}
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>
            <div style={uiCard}>
              <div style={uiCardHead}>📂 Upload Excel / Google Sheets</div>
              <div style={{ padding: 20 }}>
                <p style={{ fontSize: 13, color: "#6b7e96", marginBottom: 6 }}>
                  In Google Sheets: <strong>File → Download → Microsoft Excel (.xlsx)</strong>
                </p>
                <p style={{ fontSize: 12, color: "#2563a8", background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 6, padding: "8px 12px", marginBottom: 14 }}>
                  💡 All sheets are imported automatically — each sheet name becomes the class.
                </p>
                <div
                  onClick={() => !importing && fileRef.current.click()}
                  style={{ border: "2.5px dashed #d1dbe8", borderRadius: 10, padding: "32px 20px", textAlign: "center", cursor: importing ? "not-allowed" : "pointer", background: "#f8fafd", opacity: importing ? 0.6 : 1 }}
                  onDragOver={e => { e.preventDefault(); if (!importing) e.currentTarget.style.borderColor = "#2563a8"; }}
                  onDragLeave={e => { e.currentTarget.style.borderColor = "#d1dbe8"; }}
                  onDrop={e => { e.preventDefault(); e.currentTarget.style.borderColor = "#d1dbe8"; if (!importing) { const f = e.dataTransfer.files[0]; if (f) handleFile({ target: { files: [f] } }); } }}
                >
                  <div style={{ fontSize: 36, marginBottom: 8 }}>{importing ? "⏳" : "📊"}</div>
                  <p style={{ fontSize: 13, color: "#6b7e96" }}>
                    {importing
                      ? <strong style={{ color: "#2563a8" }}>Importing… please wait</strong>
                      : <><strong style={{ color: "#2563a8" }}>Click to browse</strong> or drag & drop</>}
                  </p>
                  <p style={{ fontSize: 11, color: "#aaa", marginTop: 4 }}>.xlsx or .xls</p>
                </div>
                <input ref={fileRef} type="file" accept=".xlsx,.xls" style={{ display: "none" }} onChange={handleFile} disabled={importing} />
              </div>
            </div>

            <div style={uiCard}>
              <div style={uiCardHead}>ℹ️ Expected Format</div>
              <div style={{ padding: 20, fontSize: 13, color: "#6b7e96" }}>
                <p style={{ marginBottom: 12 }}>Column headers in <strong>row 1</strong> — auto-detected by name:</p>
                {[
                  ["Name",         "name, student name, full name, pupil name", "Required"],
                  ["Class",        "class, grade — or use the sheet name",      "e.g. P.7A"],
                  ["Sex / Gender", "sex, gender, m/f",                          "M or F"],
                  ["House",        "house",                                     "House name"],
                ].map(([col, patterns, note]) => (
                  <div key={col} style={{ marginBottom: 10 }}>
                    <div style={{ display: "flex", gap: 10 }}>
                      <span style={{ fontWeight: 700, color: "#1a3a5c", minWidth: 80 }}>{col}</span>
                      <span style={{ color: "#991b1b", fontSize: 11 }}>{note}</span>
                    </div>
                    <div style={{ fontSize: 11, color: "#aab4c0", marginTop: 2, fontStyle: "italic" }}>Accepts: {patterns}</div>
                  </div>
                ))}
                <div style={{ marginTop: 14, padding: "10px 12px", background: "#fef3c7", borderRadius: 6, fontSize: 12, color: "#92400e", border: "1px solid #fde68a" }}>
                  ⚠️ Duplicates are skipped by Name + Class (case-insensitive).
                </div>
              </div>
            </div>
          </div>

          {xlsHeaders.length > 0 && (
            <div style={uiCard}>
              <div style={uiCardHead}>🗂️ Map Columns — {xlsRows.length} rows detected</div>
              <div style={{ padding: 20 }}>
                <div style={{ fontSize: 13, color: "#92400e", background: "#fef3c7", border: "1px solid #fde68a", borderRadius: 6, padding: "10px 14px", marginBottom: 16 }}>
                  ⚠️ Could not auto-detect the <strong>Name</strong> column. Please select it below.
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, maxWidth: 540, marginBottom: 20 }}>
                  {[["name","Name (required)"],["class","Class"],["sex","Sex / Gender"],["house","House"]].map(([field, label]) => (
                    <div key={field}>
                      <label style={lbl}>{label}</label>
                      <select value={mapping[field] || ""} onChange={e => setMapping(m => ({ ...m, [field]: e.target.value }))} style={inp}>
                        <option value="">— not mapped —</option>
                        {xlsHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
                <div style={{ overflowX: "auto", marginBottom: 20 }}>
                  <table style={{ borderCollapse: "collapse", fontSize: 12, whiteSpace: "nowrap" }}>
                    <thead>
                      <tr style={{ background: "#f0f4f8" }}>
                        {xlsHeaders.map(h => <th key={h} style={{ padding: "6px 12px", border: "1px solid #d1dbe8", fontWeight: 700, color: "#6b7e96" }}>{h}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {xlsRows.slice(0, 5).map((row, i) => (
                        <tr key={i}>
                          {xlsHeaders.map(h => <td key={h} style={{ padding: "6px 12px", border: "1px solid #d1dbe8" }}>{row[h]}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <button onClick={() => confirmImport()} disabled={importing} style={btnPrimary}>
                    ✅ Import {xlsRows.length} Students
                  </button>
                  <button onClick={() => { setXlsRows([]); setXlsHeaders([]); setImportMsg(""); }} disabled={importing} style={btnOutline}>
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const uiCard     = { background: "#fff", borderRadius: 10, border: "1px solid #d1dbe8", boxShadow: "0 2px 12px rgba(26,58,92,0.10)", overflow: "hidden" };
const uiCardHead = { padding: "14px 20px", borderBottom: "1px solid #d1dbe8", fontWeight: 700, color: "#1a3a5c", fontSize: 15 };
const lbl        = { display: "block", fontSize: 11, fontWeight: 700, color: "#6b7e96", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.5px" };
const inp        = { width: "100%", padding: "9px 12px", border: "1.5px solid #d1dbe8", borderRadius: 7, fontSize: 13, color: "#1a2535", background: "#fff" };
const btnPrimary = { padding: "9px 18px", background: "#2563a8", color: "#fff", border: "none", borderRadius: 7, fontSize: 13, fontWeight: 600, cursor: "pointer" };
const btnOutline = { padding: "9px 18px", background: "transparent", border: "1.5px solid #d1dbe8", borderRadius: 7, fontSize: 13, fontWeight: 600, color: "#1a2535", cursor: "pointer" };
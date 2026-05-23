// ClassListDownloadBar.jsx
import { useState } from "react";
import {
  downloadFilledClassList,
  downloadEmptyClassList,
  downloadSubjectMarkSheetTemplate,
  downloadExcelClassList,
  downloadExcelSubjectMarkSheet,
  getSubjectsForClass,
} from "./downloadClassList";

const TERMS = ["T1", "T2", "T3"];

// ── Flatten term-nested marks for a student ───────────────────
function flattenMarksForTerm(student, term) {
  const marks = student.marks || {};
  const keys = Object.keys(marks);
  if (keys.length === 0) return { ...student, marks: {} };
  // Already term-nested
  if (keys.every(k => TERMS.includes(k))) {
    return { ...student, marks: marks[term] || {} };
  }
  // Old flat format — treat as T1
  if (term === "T1") return student;
  return { ...student, marks: {} };
}

// ── tiny pill button ──────────────────────────────────────────
function FormatPill({ label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: "3px 10px",
        borderRadius: 20,
        border: `1.5px solid ${active ? "#2563a8" : "#d1dbe8"}`,
        background: active ? "#2563a8" : "#fff",
        color: active ? "#fff" : "#6b7e96",
        fontSize: 11,
        fontWeight: 700,
        cursor: "pointer",
        transition: "all 0.12s",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </button>
  );
}

// ── one download action row ───────────────────────────────────
function DownloadRow({ icon, label, description, format, onFormatChange, onDownload, loading }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "9px 14px",
        background: "#fff",
        border: "1px solid #d1dbe8",
        borderRadius: 10,
        flexWrap: "wrap",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 160 }}>
        <span style={{ fontSize: 18 }}>{icon}</span>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#1a3a5c" }}>{label}</div>
          <div style={{ fontSize: 10, color: "#6b7e96" }}>{description}</div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
        <FormatPill label="📄 PDF" active={format === "pdf"} onClick={() => onFormatChange("pdf")} />
        <FormatPill label="📊 Excel" active={format === "xlsx"} onClick={() => onFormatChange("xlsx")} />
      </div>

      <button
        onClick={onDownload}
        disabled={loading}
        style={{
          padding: "7px 16px",
          background: loading ? "#93c5fd" : "#2563a8",
          color: "#fff",
          border: "none",
          borderRadius: 7,
          fontSize: 12,
          fontWeight: 700,
          cursor: loading ? "not-allowed" : "pointer",
          display: "flex",
          alignItems: "center",
          gap: 6,
          whiteSpace: "nowrap",
          minWidth: 110,
          justifyContent: "center",
        }}
        onMouseEnter={(e) => { if (!loading) e.currentTarget.style.background = "#1d4ed8"; }}
        onMouseLeave={(e) => { if (!loading) e.currentTarget.style.background = "#2563a8"; }}
      >
        {loading ? (
          <>
            <span style={{ width: 12, height: 12, border: "2px solid rgba(255,255,255,0.4)", borderTopColor: "#fff", borderRadius: "50%", display: "inline-block", animation: "clSpin 0.6s linear infinite" }} />
            Preparing…
          </>
        ) : (
          <>⬇ Download {format === "xlsx" ? ".xlsx" : "PDF"}</>
        )}
      </button>

      <style>{`@keyframes clSpin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

// ── Subject mark-sheet row ────────────────────────────────────
function MarkSheetRow({ className, students, settings, format, onFormatChange, term }) {
  const subjects = getSubjectsForClass(className, settings);
  const [subject,  setSubject]  = useState(subjects[0] || "");
  const [markType, setMarkType] = useState("BOT");
  const [loading,  setLoading]  = useState(false);

  const sel = {
    padding: "6px 8px",
    border: "1.5px solid #d1dbe8",
    borderRadius: 6,
    fontSize: 12,
    color: "#1a3a5c",
    background: "#fff",
    cursor: "pointer",
  };

  const handleDownload = async () => {
    if (!subject) return;
    setLoading(true);
    // Flatten marks for the selected term before passing to download functions
    const flatStudents = students.map(s => flattenMarksForTerm(s, term));
    try {
      if (format === "xlsx") {
        await downloadExcelSubjectMarkSheet(flatStudents, className, subject, settings, markType);
      } else {
        downloadSubjectMarkSheetTemplate(flatStudents, className, subject, settings, markType);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "9px 14px",
        background: "#fff",
        border: "1px solid #d1dbe8",
        borderRadius: 10,
        flexWrap: "wrap",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 160 }}>
        <span style={{ fontSize: 18 }}>📝</span>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#1a3a5c" }}>Subject Mark Sheet</div>
          <div style={{ fontSize: 10, color: "#6b7e96" }}>Blank sheet for manual marking</div>
        </div>
      </div>

      <select value={subject} onChange={(e) => setSubject(e.target.value)} style={sel}>
        {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
      <select value={markType} onChange={(e) => setMarkType(e.target.value)} style={sel}>
        {["BOT", "MT", "EOT"].map((t) => <option key={t} value={t}>{t}</option>)}
      </select>

      <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
        <FormatPill label="📄 PDF" active={format === "pdf"} onClick={() => onFormatChange("pdf")} />
        <FormatPill label="📊 Excel" active={format === "xlsx"} onClick={() => onFormatChange("xlsx")} />
      </div>

      <button
        onClick={handleDownload}
        disabled={loading || !subject}
        style={{
          padding: "7px 16px",
          background: loading || !subject ? "#93c5fd" : "#2563a8",
          color: "#fff",
          border: "none",
          borderRadius: 7,
          fontSize: 12,
          fontWeight: 700,
          cursor: loading || !subject ? "not-allowed" : "pointer",
          display: "flex",
          alignItems: "center",
          gap: 6,
          whiteSpace: "nowrap",
          minWidth: 110,
          justifyContent: "center",
        }}
        onMouseEnter={(e) => { if (!loading && subject) e.currentTarget.style.background = "#1d4ed8"; }}
        onMouseLeave={(e) => { if (!loading && subject) e.currentTarget.style.background = "#2563a8"; }}
      >
        {loading ? (
          <>
            <span style={{ width: 12, height: 12, border: "2px solid rgba(255,255,255,0.4)", borderTopColor: "#fff", borderRadius: "50%", display: "inline-block", animation: "clSpin 0.6s linear infinite" }} />
            Preparing…
          </>
        ) : (
          <>⬇ Download {format === "xlsx" ? ".xlsx" : "PDF"}</>
        )}
      </button>
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────
export default function ClassListDownloadBar({ students, className, settings }) {
  const [term,           setTerm]           = useState("T1");
  const [filledFmt,      setFilledFmt]      = useState("pdf");
  const [blankFmt,       setBlankFmt]       = useState("pdf");
  const [marksheetFmt,   setMarksheetFmt]   = useState("pdf");
  const [filledMarkType, setFilledMarkType] = useState("EOT");
  const [loadingFilled,  setLoadingFilled]  = useState(false);
  const [loadingBlank,   setLoadingBlank]   = useState(false);

  // Flatten all students' marks for the selected term
  const flatStudents = students.map(s => flattenMarksForTerm(s, term));

  const handleFilled = async () => {
    setLoadingFilled(true);
    try {
      if (filledFmt === "xlsx") {
        await downloadExcelClassList(flatStudents, className, settings, false, filledMarkType);
      } else {
        downloadFilledClassList(flatStudents, className, settings, filledMarkType);
      }
    } finally {
      setLoadingFilled(false);
    }
  };

  const handleBlank = async () => {
    setLoadingBlank(true);
    try {
      if (blankFmt === "xlsx") {
        await downloadExcelClassList([], className, settings, true, filledMarkType);
      } else {
        downloadEmptyClassList(className, settings, filledMarkType);
      }
    } finally {
      setLoadingBlank(false);
    }
  };

  return (
    <div
      style={{
        background: "#f0f6ff",
        border: "1.5px solid #bfdbfe",
        borderRadius: 12,
        padding: "14px 16px",
        marginBottom: 16,
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      {/* header */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 2 }}>
        <span style={{ fontSize: 16 }}>📥</span>
        <span style={{ fontSize: 12, fontWeight: 800, color: "#1a3a5c" }}>
          Download — {className}
        </span>
        <span style={{ fontSize: 11, color: "#6b7e96", marginLeft: 4 }}>
          Choose PDF or Excel for each download
        </span>
      </div>

      {/* Term selector */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontSize: 12, fontWeight: 800, color: "#1a3a5c" }}>Term:</span>
        <div style={{ display: "flex", gap: 6 }}>
          {TERMS.map(t => (
            <button key={t} onClick={() => setTerm(t)}
              style={{
                padding: "5px 14px",
                background: term === t ? "#1a3a5c" : "#fff",
                color:      term === t ? "#fff"    : "#1a3a5c",
                border: `1.5px solid ${term === t ? "#1a3a5c" : "#d1dbe8"}`,
                borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer",
              }}>
              {t}
            </button>
          ))}
        </div>
        <span style={{ fontSize: 11, color: "#6b7e96" }}>
          Downloads will use <strong style={{ color: "#1a3a5c" }}>{term}</strong> marks
        </span>
      </div>

      {/* Exam type selector */}
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 2 }}>
        <span style={{ fontSize: 12, fontWeight: 800, color: "#1a3a5c" }}>Exam type</span>
        <select
          value={filledMarkType}
          onChange={(e) => setFilledMarkType(e.target.value)}
          style={{
            padding: "9px 12px",
            border: "1.5px solid #d1dbe8",
            borderRadius: 7,
            fontSize: 13,
            minWidth: 140,
            background: "#fff",
            cursor: "pointer",
          }}
        >
          {["BOT", "MT", "EOT", "FINAL"].map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      {/* Filled results */}
      <DownloadRow
        icon="📋"
        label="Filled Results Sheet"
        description={`${students.length} student${students.length !== 1 ? "s" : ""} · ${term} · shows ${filledMarkType} totals/averages`}
        format={filledFmt}
        onFormatChange={setFilledFmt}
        onDownload={handleFilled}
        loading={loadingFilled}
      />

      {/* Blank template */}
      <DownloadRow
        icon="🗒️"
        label="Blank Class Template"
        description="40-row empty sheet for manual entry"
        format={blankFmt}
        onFormatChange={setBlankFmt}
        onDownload={handleBlank}
        loading={loadingBlank}
      />

      {/* Per-subject mark sheet */}
      <MarkSheetRow
        className={className}
        students={students}
        settings={settings}
        format={marksheetFmt}
        onFormatChange={setMarksheetFmt}
        term={term}
      />
    </div>
  );
}
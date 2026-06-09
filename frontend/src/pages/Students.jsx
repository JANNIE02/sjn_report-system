import React, { useEffect, useState, useRef } from "react";
import { getStudents, deleteStudent, createStudent, updateStudent } from "../api";
import ClassListDownloadBar from "./ClassListDownloadBar";
import { getSubjectsForClass } from "./downloadClassList";
import BulkMarksModal from "./BulkMarksModal";
const BASE = import.meta.env.VITE_API_URL || "http://localhost:4000";

const DIV_BG  = { "1":"#dcfce7","2":"#dbeafe","3":"#fef3c7","4":"#fce7f3","X":"#fee2e2" };
const DIV_TXT = { "1":"#166534","2":"#1e40af","3":"#92400e","4":"#9d174d","X":"#991b1b" };

const TERMS = ["T1", "T2", "T3"];

const PRE_PRIMARY_CLASSES = ["BABY", "MIDDLE", "TOP"];
const isPrePrimary = (cls) =>
  PRE_PRIMARY_CLASSES.some((p) =>
    (cls || "").toUpperCase().replace(/[-_]/g, " ").trim() === p
  );

// ── Migrate old flat marks → { T1: { ... } } ──────────────
function migrateMarks(marks) {
  if (!marks || typeof marks !== "object") return { T1: {} };
  // Already term-nested if keys are T1/T2/T3
  const keys = Object.keys(marks);
  if (keys.length === 0) return { T1: {} };
  if (keys.every(k => TERMS.includes(k))) return marks;
  // Old flat format — wrap everything in T1
  return { T1: marks };
}

// ── Get marks for a specific term ─────────────────────────
function getTermMarks(marks, term) {
  const nested = migrateMarks(marks);
  return nested[term] || {};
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
  if (m >= 95) return "EXCELLENT";
  if (m >= 90) return "V. GOOD";
  if (m >= 80) return "GOOD";
  if (m >= 75) return "Q.GOOD";
  if (m >= 70) return "F.GOOD";
  if (m >= 60) return "GOOD TRIAL";
  if (m >= 55) return "FAIR TRIAL";
  if (m >= 50) return "TRIED";
  return "IMPROVE";
}

const autoSubjectComment = (studentClass, mk) =>
  isPrePrimary(studentClass) ? prePrimaryAutoComment(mk) : primaryAutoComment(mk);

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

// ── Compress image helper ──────────────────────────────────
function compressImage(file, callback) {
  const reader = new FileReader();
  reader.onload = (evt) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const MAX = 400;
      let w = img.width, h = img.height;
      if (w > h && w > MAX) { h = (h * MAX) / w; w = MAX; }
      else if (h > MAX) { w = (w * MAX) / h; h = MAX; }
      canvas.width = w; canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      callback(canvas.toDataURL("image/jpeg", 0.75));
    };
    img.src = evt.target.result;
  };
  reader.readAsDataURL(file);
}

// ── Editable Avatar ────────────────────────────────────────
function EditableAvatar({ student, onPhotoChange, size = "md" }) {
  const fileRef = useRef();
  const w = size === "lg" ? 72 : 40;
  const h = size === "lg" ? 88 : 48;
  const fontSize = size === "lg" ? 20 : 14;

  const initials = (student.name || "?").split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();
  const colors   = ["#dbeafe","#dcfce7","#fef3c7","#fce7f3","#ede9fe"];
  const txts     = ["#1e40af","#166534","#92400e","#6b21a8","#9d174d"];
  const idx      = (student.name || "").charCodeAt(0) % colors.length;

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    compressImage(file, (b64) => onPhotoChange(b64));
    e.target.value = "";
  };

  return (
    <div style={{ position: "relative", width: w, flexShrink: 0 }}>
      {student.photoUrl ? (
        <img src={student.photoUrl} alt={student.name}
          style={{ width: w, height: h, objectFit: "cover", borderRadius: 8, border: "1.5px solid #d1dbe8", display: "block" }} />
      ) : (
        <div style={{ width: w, height: h, borderRadius: 8, background: colors[idx], display: "flex", alignItems: "center", justifyContent: "center", fontSize, fontWeight: 800, color: txts[idx], border: "1.5px solid #d1dbe8" }}>
          {initials}
        </div>
      )}
      <div onClick={() => fileRef.current.click()} title="Click to change photo"
        style={{ position: "absolute", inset: 0, borderRadius: 8, background: "rgba(0,0,0,0)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", transition: "background 0.15s" }}
        onMouseEnter={e => { e.currentTarget.style.background = "rgba(0,0,0,0.52)"; e.currentTarget.querySelector(".cam-label").style.opacity = "1"; }}
        onMouseLeave={e => { e.currentTarget.style.background = "rgba(0,0,0,0)"; e.currentTarget.querySelector(".cam-label").style.opacity = "0"; }}>
        <span className="cam-label" style={{ opacity: 0, transition: "opacity 0.15s", display: "flex", flexDirection: "column", alignItems: "center", gap: 2, pointerEvents: "none" }}>
          <span style={{ fontSize: size === "lg" ? 18 : 14 }}>📷</span>
          <span style={{ fontSize: 9, fontWeight: 700, color: "#fff", letterSpacing: "0.3px", textTransform: "uppercase" }}>Change</span>
        </span>
      </div>
      {student.photoUrl && (
        <button onClick={e => { e.stopPropagation(); onPhotoChange(null); }} title="Remove photo"
          style={{ position: "absolute", top: -6, right: -6, width: 18, height: 18, borderRadius: "50%", background: "#ef4444", color: "#fff", border: "2px solid #fff", fontSize: 9, fontWeight: 900, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1, padding: 0 }}>
          ✕
        </button>
      )}
      <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleFile} />
    </div>
  );
}

// ── Read-only Avatar ───────────────────────────────────────
function Avatar({ student }) {
  if (student.photoUrl) {
    return <img src={student.photoUrl} alt={student.name}
      style={{ width: 40, height: 48, objectFit: "cover", borderRadius: 6, border: "1.5px solid #d1dbe8", display: "block" }} />;
  }
  const initials = (student.name || "?").split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();
  const colors   = ["#dbeafe","#dcfce7","#fef3c7","#fce7f3","#ede9fe"];
  const txts     = ["#1e40af","#166534","#92400e","#6b21a8","#9d174d"];
  const idx      = (student.name || "").charCodeAt(0) % colors.length;
  return (
    <div style={{ width: 40, height: 48, borderRadius: 6, background: colors[idx], display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 800, color: txts[idx], border: "1.5px solid #d1dbe8", flexShrink: 0 }}>
      {initials}
    </div>
  );
}

function DivBadge({ div }) {
  if (!div || div === "undefined") return <span style={{ color: "#aab4c0", fontSize: 12 }}>—</span>;
  return (
    <span style={{ background: DIV_BG[div] || "#f0f4f8", color: DIV_TXT[div] || "#555", padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>
      Div {div}
    </span>
  );
}

// ── Term Selector ──────────────────────────────────────────
function TermSelector({ value, onChange, marks }) {
  const nested = migrateMarks(marks);
  const termHasData = (term) => {
    const m = nested[term] || {};
    return Object.values(m).some(v => v?.botMk || v?.mtMk || v?.eotMk);
  };

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 18 }}>
      <span style={{ fontSize: 11, fontWeight: 700, color: "#6b7e96", textTransform: "uppercase", letterSpacing: "0.5px" }}>Term:</span>
      <div style={{ display: "flex", gap: 6 }}>
        {TERMS.map(t => {
          const hasData = termHasData(t);
          const isActive = value === t;
          return (
            <button key={t} onClick={() => onChange(t)}
              style={{
                padding: "6px 16px",
                background: isActive ? "#2563a8" : "#f0f4f8",
                color: isActive ? "#fff" : "#1a3a5c",
                border: `1.5px solid ${isActive ? "#2563a8" : "#d1dbe8"}`,
                borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer",
                position: "relative",
              }}>
              {t}
              {hasData && !isActive && (
                <span style={{ position: "absolute", top: -4, right: -4, width: 8, height: 8, borderRadius: "50%", background: "#22c55e", border: "1.5px solid #fff" }} title="Has marks" />
              )}
            </button>
          );
        })}
      </div>
      <span style={{ fontSize: 11, color: "#aab4c0", fontStyle: "italic" }}>
        {termHasData(value) ? "✅ has marks" : "⬜ empty"}
      </span>
    </div>
  );
}

// ── Edit Details Modal ─────────────────────────────────────
function EditDetailsModal({ student, saving, onSave, onClose, onPhotoChange }) {
  const [form, setForm] = useState({
    name:      student.name      || "",
    class:     student.class     || "",
    sex:       student.sex       || "M",
    house:     student.house     || "",
    studentId: student.studentId || "",
    lin:       student.conduct?.lin || "",
  });
  const [previewUrl, setPreviewUrl] = useState(student.photoUrl || null);

  const set = (field, val) => setForm(f => ({ ...f, [field]: val }));

  const handleSave = () => {
    if (!form.name.trim()) return alert("Name is required.");
    if (!form.class.trim()) return alert("Class is required.");
    onSave(form);
  };

  return (
    <Overlay onClose={onClose}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 22 }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <div>
            <EditableAvatar
              student={{ ...student, name: form.name, photoUrl: previewUrl }}
              onPhotoChange={(b64) => { setPreviewUrl(b64 || null); onPhotoChange(b64); }}
              size="lg"
            />
            <div style={{ fontSize: 9, color: "#aab4c0", textAlign: "center", marginTop: 4, fontStyle: "italic" }}>hover to edit</div>
          </div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 800, color: "#1a3a5c" }}>✏️ Edit Student Details</div>
            <div style={{ fontSize: 12, color: "#6b7e96", marginTop: 2 }}>Update personal information for this student</div>
          </div>
        </div>
        <button onClick={onClose} style={closeBtn}>✕</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
        <div style={{ gridColumn: "1 / -1" }}>
          <label style={lbl}>Full Name *</label>
          <input value={form.name} onChange={e => set("name", e.target.value)} style={inp} placeholder="e.g. Baingana Samuel" />
        </div>
        <div>
          <label style={lbl}>Class *</label>
          <input value={form.class} onChange={e => set("class", e.target.value)} style={inp} placeholder="e.g. P.5A" />
        </div>
        <div>
          <label style={lbl}>Sex</label>
          <select value={form.sex} onChange={e => set("sex", e.target.value)} style={inp}>
            <option value="M">Male</option>
            <option value="F">Female</option>
          </select>
        </div>
        <div>
          <label style={lbl}>House</label>
          <input value={form.house} onChange={e => set("house", e.target.value)} style={inp} placeholder="e.g. Nile" />
        </div>
        <div>
          <label style={lbl}>Student ID / SchPay Number</label>
          <input value={form.studentId} onChange={e => set("studentId", e.target.value)} style={inp} placeholder="e.g. 1009022454" />
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <label style={lbl}>LIN</label>
          <input value={form.lin} onChange={e => set("lin", e.target.value)} style={inp} placeholder="e.g. LIN-001" />
        </div>
      </div>

      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={handleSave} disabled={saving} style={btnPrimary}>
          {saving ? "Saving…" : "💾 Save Changes"}
        </button>
        <button onClick={onClose} style={btnOutline}>Cancel</button>
      </div>
    </Overlay>
  );
}

// ── Bulk Delete Confirmation Dialog ───────────────────────
function DeleteConfirmDialog({ count, names, onConfirm, onCancel, deleting }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(10,20,40,0.55)", zIndex: 1100, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}
      onClick={e => { if (e.target === e.currentTarget && !deleting) onCancel(); }}>
      <div style={{ background: "#fff", borderRadius: 16, width: "min(480px, 96vw)", padding: 28, boxShadow: "0 16px 56px rgba(0,0,0,0.28)", animation: "popIn 0.15s ease" }}>
        <style>{`@keyframes popIn { from { transform: scale(0.94); opacity: 0; } to { transform: scale(1); opacity: 1; } }`}</style>
        <div style={{ display: "flex", gap: 14, alignItems: "flex-start", marginBottom: 16 }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: "#fee2e2", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, flexShrink: 0 }}>🗑️</div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 800, color: "#1a2535", marginBottom: 4 }}>Delete {count} student{count !== 1 ? "s" : ""}?</div>
            <div style={{ fontSize: 13, color: "#6b7e96", lineHeight: 1.5 }}>This action <strong style={{ color: "#991b1b" }}>cannot be undone</strong>. All marks, comments, and data for {count === 1 ? "this student" : "these students"} will be permanently removed.</div>
          </div>
        </div>
        {names.length > 0 && (
          <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, padding: "10px 14px", marginBottom: 20 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#991b1b", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 7 }}>Students to be deleted</div>
            {names.slice(0, 5).map((name, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 7, padding: "3px 0", borderBottom: i < Math.min(names.length, 5) - 1 ? "1px solid #fee2e2" : "none" }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#f87171", flexShrink: 0, display: "inline-block" }} />
                <span style={{ fontSize: 13, color: "#1a2535", fontWeight: 600 }}>{name}</span>
              </div>
            ))}
            {names.length > 5 && <div style={{ fontSize: 12, color: "#991b1b", marginTop: 6, fontStyle: "italic" }}>…and {names.length - 5} more</div>}
          </div>
        )}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
          <button onClick={onCancel} disabled={deleting} style={{ padding: "9px 20px", background: "transparent", border: "1.5px solid #d1dbe8", borderRadius: 8, fontSize: 13, fontWeight: 600, color: "#1a2535", cursor: deleting ? "not-allowed" : "pointer", opacity: deleting ? 0.5 : 1 }}>Cancel</button>
          <button onClick={onConfirm} disabled={deleting} style={{ padding: "9px 22px", background: deleting ? "#fca5a5" : "#ef4444", color: "#fff", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: deleting ? "not-allowed" : "pointer", display: "flex", alignItems: "center", gap: 8, minWidth: 130, justifyContent: "center" }}>
            {deleting ? (<><span style={{ width: 14, height: 14, border: "2px solid rgba(255,255,255,0.4)", borderTopColor: "#fff", borderRadius: "50%", display: "inline-block", animation: "spin 0.6s linear infinite" }} />Deleting…</>) : (<>🗑️ Yes, delete {count}</>)}
          </button>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      </div>
    </div>
  );
}

// ── Floating Bulk Action Bar ───────────────────────────────
function BulkBar({ count, onDelete, onClear, deleting }) {
  return (
    <div style={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)", zIndex: 800, display: "flex", alignItems: "center", gap: 12, background: "#1a3a5c", borderRadius: 14, padding: "12px 18px", boxShadow: "0 8px 32px rgba(26,58,92,0.38)", animation: "slideUp 0.2s ease", whiteSpace: "nowrap" }}>
      <style>{`@keyframes slideUp { from { transform: translateX(-50%) translateY(20px); opacity: 0; } to { transform: translateX(-50%) translateY(0); opacity: 1; } }`}</style>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ background: "#2563a8", borderRadius: 8, padding: "4px 11px", fontSize: 13, fontWeight: 800, color: "#fff" }}>{count}</div>
        <span style={{ color: "#cbd8e8", fontSize: 13, fontWeight: 600 }}>student{count !== 1 ? "s" : ""} selected</span>
      </div>
      <div style={{ width: 1, height: 22, background: "rgba(255,255,255,0.15)" }} />
      <button onClick={onDelete} disabled={deleting}
        style={{ padding: "8px 18px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: deleting ? "not-allowed" : "pointer", display: "flex", alignItems: "center", gap: 6, opacity: deleting ? 0.7 : 1 }}
        onMouseEnter={e => { if (!deleting) e.currentTarget.style.background = "#dc2626"; }}
        onMouseLeave={e => { if (!deleting) e.currentTarget.style.background = "#ef4444"; }}>
        🗑️ Delete selected
      </button>
      <button onClick={onClear} disabled={deleting}
        style={{ padding: "8px 14px", background: "transparent", color: "#93b3cf", border: "1px solid rgba(255,255,255,0.2)", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: deleting ? "not-allowed" : "pointer" }}
        onMouseEnter={e => { e.currentTarget.style.color = "#fff"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.5)"; }}
        onMouseLeave={e => { e.currentTarget.style.color = "#93b3cf"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.2)"; }}>
        ✕ Clear
      </button>
    </div>
  );
}

// ── View Marks Modal ───────────────────────────────────────
function ViewModal({ student, onClose, onEdit, onEditDetails, onPhotoSave }) {
  const [localStudent, setLocalStudent] = useState(student);
  const [photoSaving,  setPhotoSaving]  = useState(false);
  const [viewTerm,     setViewTerm]     = useState("T1");

  // On open, default to the latest term that has data
  useEffect(() => {
    const nested = migrateMarks(student.marks);
    for (const t of ["T3", "T2", "T1"]) {
      const m = nested[t] || {};
      if (Object.values(m).some(v => v?.botMk || v?.mtMk || v?.eotMk)) {
        setViewTerm(t);
        return;
      }
    }
    setViewTerm("T1");
  }, [student.id]);

  const termMarks = getTermMarks(localStudent.marks, viewTerm);
  const subjects  = Object.keys(termMarks).filter(k => termMarks[k]?.botMk || termMarks[k]?.mtMk || termMarks[k]?.eotMk);

  const handlePhotoChange = async (base64orNull) => {
    setPhotoSaving(true);
    const result = await onPhotoSave(localStudent.id, base64orNull);
    setLocalStudent(prev => ({ ...prev, photoUrl: result?.photoUrl ?? (base64orNull || undefined) }));
    setPhotoSaving(false);
  };

  const computeSubjectFinalMk = (m) => {
    const vals = [m.botMk, m.mtMk, m.eotMk]
      .map(v => parseFloat(v))
      .filter(v => !isNaN(v));
    return vals.length
      ? parseFloat((vals.reduce((a, v) => a + v, 0) / vals.length).toFixed(1))
      : null;
  };

  return (
    <Overlay onClose={onClose}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <div style={{ position: "relative" }}>
            <EditableAvatar student={localStudent} onPhotoChange={handlePhotoChange} size="lg" />
            {photoSaving && (
              <div style={{ position: "absolute", inset: 0, borderRadius: 8, background: "rgba(255,255,255,0.75)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ width: 18, height: 18, border: "2.5px solid #d1dbe8", borderTopColor: "#2563a8", borderRadius: "50%", display: "inline-block", animation: "spin2 0.6s linear infinite" }} />
                <style>{`@keyframes spin2 { to { transform: rotate(360deg); } }`}</style>
              </div>
            )}
          </div>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#1a3a5c" }}>{localStudent.name}</div>
            <div style={{ fontSize: 12, color: "#6b7e96", marginTop: 2 }}>
              {localStudent.class} &nbsp;·&nbsp; {localStudent.sex === "M" ? "Male" : "Female"} &nbsp;·&nbsp; {localStudent.house || "No house"} &nbsp;·&nbsp; ID: {localStudent.studentId || "—"} &nbsp;·&nbsp; LIN: {localStudent.conduct?.lin || "—"}
            </div>
            <div style={{ marginTop: 6, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <DivBadge div={localStudent._calc?.division} />
              {localStudent._calc?.average && <span style={{ fontSize: 12, color: "#6b7e96" }}>Avg: <strong style={{ color: "#1a3a5c" }}>{localStudent._calc.average}</strong></span>}
              {localStudent._calc?.position && <span style={{ fontSize: 12, color: "#6b7e96" }}>Position: <strong style={{ color: "#1a3a5c" }}>{localStudent._calc.position} / {localStudent._calc.outOf}</strong></span>}
            </div>
            <div style={{ fontSize: 10, color: "#aab4c0", marginTop: 5, fontStyle: "italic" }}>
              📷 Hover the photo to change or remove it
            </div>
          </div>
        </div>
        <button onClick={onClose} style={closeBtn}>✕</button>
      </div>

      {/* Term tabs for viewing */}
      <TermSelector value={viewTerm} onChange={setViewTerm} marks={localStudent.marks} />

      {subjects.length === 0 ? (
        <div style={{ padding: "32px 0", textAlign: "center", color: "#6b7e96", fontSize: 14 }}>
          No marks recorded for {viewTerm} yet.<br /><br />
          <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
            <button onClick={onEditDetails} style={btnSecondary}>👤 Edit Details</button>
            <button onClick={onEdit} style={btnPrimary}>✏️ Enter Marks Now</button>
          </div>
        </div>
      ) : (
        <>
          <div style={{ overflowX: "auto", marginBottom: 20 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#f0f4f8" }}>
                  {["Subject","BOT","MT","EOT","Final","Comment","Initials"].map(h => <th key={h} style={th}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {subjects.map((subj, i) => {
                  const m = termMarks[subj] || {};
                  const finalMk = computeSubjectFinalMk(m);
                  const comment = resolveComment(
                    m.comment,
                    (mk) => autoSubjectComment(localStudent.class, mk),
                    finalMk ?? m.eotMk
                  );
                  return (
                    <tr key={subj} style={{ background: i % 2 === 0 ? "#fff" : "#fafbfd" }}>
                      <td style={{ ...td, fontWeight: 700, color: "#1a3a5c" }}>{subj}</td>
                      <td style={{ ...td, textAlign: "center" }}>{m.botMk || "—"}</td>
                      <td style={{ ...td, textAlign: "center" }}>{m.mtMk  || "—"}</td>
                      <td style={{ ...td, textAlign: "center", fontWeight: 700, color: m.eotMk ? "#1a3a5c" : "#aab4c0" }}>{m.eotMk || "—"}</td>
                      <td style={{ ...td, textAlign: "center", fontWeight: 700, color: finalMk !== null ? "#2563a8" : "#aab4c0" }}>{finalMk ?? "—"}</td>
                      <td style={{ ...td, fontSize: 12, color: "#6b7e96" }}>{comment}</td>
                      <td style={{ ...td, textAlign: "center", fontSize: 12 }}>{m.initials || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10, marginBottom: 16 }}>
            {[
              {
                label: "Class Teacher says",
                value: localStudent.ctComment || (isPrePrimary(localStudent.class)
                  ? prePrimaryCTComment(localStudent._calc?.average)
                  : divisionAutoComment(localStudent._calc?.division)) || "—"
              },
              {
                label: "Head Teacher says",
                value: localStudent.htComment || (isPrePrimary(localStudent.class)
                  ? prePrimaryHTComment(localStudent._calc?.average)
                  : htDivisionAutoComment(localStudent._calc?.division)) || "—"
              },
              { label: "Conduct report", value: localStudent.conduct?.punctuality || "—" },
            ].map(({ label, value }) => (
              <div key={label} style={{ background: "#f8fafd", border: "1px solid #d1dbe8", borderRadius: 8, padding: "12px 14px" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#6b7e96", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 5 }}>{label}</div>
                <div style={{ fontSize: 13, color: "#1a3a5c", fontStyle: "italic" }}>{value}</div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={onEditDetails} style={btnSecondary}>👤 Edit Details</button>
            <button onClick={onEdit} style={btnPrimary}>✏️ Edit Marks</button>
            <button onClick={onClose} style={btnOutline}>Close</button>
          </div>
        </>
      )}
    </Overlay>
  );
}

// ── Edit Marks Modal ───────────────────────────────────────
function EditModal({ student, subjects, saving, onSave, onClose, onChange, onExtra, onConduct, onPhotoChange, activeTerm, onTermChange }) {
  const termMarks = getTermMarks(student.marks, activeTerm);

  return (
    <Overlay onClose={onClose} wide>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <div>
            <EditableAvatar student={student} onPhotoChange={onPhotoChange} size="lg" />
            <div style={{ fontSize: 9, color: "#aab4c0", textAlign: "center", marginTop: 4, fontStyle: "italic" }}>hover to edit</div>
          </div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 800, color: "#1a3a5c" }}>✏️ Enter Marks — {student.name}</div>
            <div style={{ fontSize: 12, color: "#6b7e96", marginTop: 2 }}>{student.class} · {student.sex} · ID: {student.studentId || "—"}</div>
          </div>
        </div>
        <button onClick={onClose} style={closeBtn}>✕</button>
      </div>

      {/* Term selector */}
      <TermSelector value={activeTerm} onChange={onTermChange} marks={student.marks} />

      <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 8, padding: "8px 14px", marginBottom: 16, fontSize: 12, color: "#1e40af" }}>
        📌 Entering marks for <strong>{activeTerm}</strong>. Other terms' marks are kept safe and unchanged.
      </div>

      <div style={{ marginBottom: 16, maxWidth: 320 }}>
        <label style={lbl}>Student ID / SchPay Number</label>
        <input value={student.studentId || ""} onChange={e => onExtra("studentId", e.target.value)} style={inp} placeholder="e.g. 1009022454" />
      </div>
      <div style={{ marginBottom: 16, maxWidth: 320 }}>
        <label style={lbl}>LIN</label>
        <input value={student.conduct?.lin || ""} onChange={e => onConduct("lin", e.target.value)} style={inp} placeholder="e.g. LIN-001" />
      </div>

      <div style={{ overflowX: "auto", marginBottom: 20 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ background: "#f0f4f8" }}>
              {["Subject","BOT Mark","MT Mark","EOT Mark","Comment","Initials"].map(h => <th key={h} style={th}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {subjects.map((subj, i) => (
              <tr key={subj} style={{ background: i % 2 === 0 ? "#fff" : "#fafbfd" }}>
                <td style={{ ...td, fontWeight: 700, color: "#1a3a5c", minWidth: 150 }}>{subj}</td>
                {["botMk","mtMk","eotMk"].map(key => (
                  <td key={key} style={td}>
                    <input type="number" min="0" max="100" value={termMarks?.[subj]?.[key] ?? ""}
                      onChange={e => onChange(subj, key, e.target.value)}
                      style={{ width: 72, padding: "6px 8px", border: "1.5px solid #d1dbe8", borderRadius: 6, fontSize: 13, textAlign: "center" }}
                      placeholder="0–100" />
                  </td>
                ))}
                <td style={td}>
                  <input
                    value={termMarks?.[subj]?.comment ?? autoSubjectComment(student.class, termMarks?.[subj]?.eotMk)}
                    onChange={e => onChange(subj, "comment", e.target.value)}
                    style={{ width: 140, padding: "6px 8px", border: "1.5px solid #d1dbe8", borderRadius: 6, fontSize: 12 }}
                    placeholder="Auto from mark"
                  />
                </td>
                <td style={td}>
                  <input value={termMarks?.[subj]?.initials ?? ""} onChange={e => onChange(subj, "initials", e.target.value)}
                    style={{ width: 60, padding: "6px 8px", border: "1.5px solid #d1dbe8", borderRadius: 6, fontSize: 13, textAlign: "center" }}
                    placeholder="e.g. MK" maxLength={4} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginBottom: 20 }}>
        {[
          { label: "Class Teacher Comment", value: student.ctComment || "", handler: v => onExtra("ctComment", v) },
          { label: "Head Teacher Comment",  value: student.htComment || "", handler: v => onExtra("htComment", v) },
        ].map(({ label, value, handler }) => (
          <div key={label}>
            <label style={lbl}>{label}</label>
            <textarea rows={3} value={value} onChange={e => handler(e.target.value)} style={{ ...inp, resize: "vertical" }} />
          </div>
        ))}
        <div>
          <label style={lbl}>Conduct Report</label>
          <textarea rows={3} value={student.conduct?.punctuality || ""} onChange={e => onConduct("punctuality", e.target.value)} style={{ ...inp, resize: "vertical" }} />
        </div>
      </div>

      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={onSave} disabled={saving} style={btnPrimary}>{saving ? "Saving…" : `💾 Save ${activeTerm} Marks`}</button>
        <button onClick={onClose} style={btnOutline}>Cancel</button>
      </div>
    </Overlay>
  );
}

// ── Overlay wrapper ────────────────────────────────────────
function Overlay({ children, onClose, wide }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(10,20,40,0.5)", zIndex: 999, display: "flex", alignItems: "flex-start", justifyContent: "center", overflowY: "auto", padding: "24px 16px" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{ background: "#fff", borderRadius: 14, width: wide ? "min(1020px,98vw)" : "min(680px,98vw)", padding: 28, boxShadow: "0 12px 48px rgba(0,0,0,0.22)", marginBottom: 24 }}>
        {children}
      </div>
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────
export default function Students() {
  const [students,       setStudents]       = useState([]);
  const [search,         setSearch]         = useState("");
  const [cls,            setCls]            = useState("");
  const [classes,        setClasses]        = useState([]);
  const [showForm,       setShowForm]       = useState(false);
  const [viewStudent,    setViewStudent]    = useState(null);
  const [editStudent,    setEditStudent]    = useState(null);
  const [editingDetails, setEditingDetails] = useState(null);
  const [settings,       setSettings]       = useState({});
  const [form,           setForm]           = useState({ name: "", class: "", sex: "M", house: "", studentId: "", lin: "" });
  const [photoPreview,   setPhotoPreview]   = useState(null);
  const [photoBase64,    setPhotoBase64]    = useState("");
  const [saving,         setSaving]         = useState(false);
  const [toast,          setToast]          = useState("");
  const [selected,       setSelected]       = useState(new Set());
  const [confirmDelete,  setConfirmDelete]  = useState(false);
  const [bulkDeleting,   setBulkDeleting]   = useState(false);
  const [bulkMarks,      setBulkMarks]      = useState(false);
  // Active term for the edit modal
  const [activeTerm,     setActiveTerm]     = useState("T1");
  const fileRef = useRef();

  const showToast = (msg, type = "default") => {
    setToast({ msg, type });
    setTimeout(() => setToast(""), 3500);
  };

  const load = () =>
    getStudents({ search, class: cls }).then(d => {
      const sorted = [...d].sort((a, b) =>
        (a.name || "").localeCompare(b.name || "")
      );
      setStudents(sorted);
      setClasses([...new Set(d.map(s => s.class).filter(Boolean))].sort());
    });

  useEffect(() => { load(); }, [search, cls]);

  useEffect(() => {
    fetch(`${BASE}/api/settings`).then(r => r.json()).then(setSettings).catch(() => {});
  }, []);

  useEffect(() => {
    const onKey = e => { if (e.key === "Escape" && selected.size > 0) setSelected(new Set()); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  const del = async (id, name) => {
    if (!window.confirm(`Delete ${name}? This cannot be undone.`)) return;
    await deleteStudent(id);
    showToast(`${name} deleted.`, "success");
    load();
  };

  const savePhoto = async (studentId, base64orNull) => {
    const payload = base64orNull ? { photoBase64: base64orNull } : { photoBase64: null, photoUrl: null };
    const result = await updateStudent(studentId, payload);
    showToast(base64orNull ? "📷 Photo updated!" : "📷 Photo removed.", "success");
    load();
    return result;
  };

  const setEditPhoto = (base64orNull) => {
    setEditStudent(prev => ({ ...prev, photoBase64: base64orNull || null, photoUrl: base64orNull || undefined }));
  };

  const saveDetails = async (formData) => {
    setSaving(true);
    await updateStudent(editingDetails.id, {
      name:      formData.name,
      class:     formData.class,
      sex:       formData.sex,
      house:     formData.house,
      studentId: formData.studentId,
      conduct:   { ...(editingDetails.conduct || {}), lin: formData.lin },
      ...(editingDetails.photoBase64 !== undefined ? { photoBase64: editingDetails.photoBase64 } : {}),
    });

    setSaving(false);
    showToast(`✅ Details updated for ${formData.name}`, "success");
    setEditingDetails(null);
    load();
  };

  const toggleSelect = (id, e) => {
    if (e && e.target.closest("button, a, input[type='checkbox']")) return;
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selected.size === students.length) setSelected(new Set());
    else setSelected(new Set(students.map(s => s.id)));
  };

  const selectedNames = students.filter(s => selected.has(s.id)).map(s => s.name);

  const executeBulkDelete = async () => {
    setBulkDeleting(true);
    const count = selected.size;
    for (const id of selected) await deleteStudent(id);
    setBulkDeleting(false);
    setConfirmDelete(false);
    setSelected(new Set());
    showToast(`🗑️ ${count} student${count !== 1 ? "s" : ""} deleted successfully.`, "success");
    load();
  };
 
  const handlePhotoChange = e => {
    const file = e.target.files[0]; if (!file) return;
    compressImage(file, b64 => { setPhotoPreview(b64); setPhotoBase64(b64); });
  };

  const resetForm = () => {
    setForm({ name: "", class: "", sex: "M", house: "", studentId: "", lin: "" });
    setPhotoPreview(null); setPhotoBase64(""); setShowForm(false);
  };

  const handleAdd = async () => {
    if (!form.name.trim()) return alert("Please enter the student's full name.");
    if (!form.class.trim()) return alert("Please enter the student's class.");
    setSaving(true);
    await createStudent({ ...form, photoBase64, marks: {}, ctComment: "", htComment: "", ctInitials: "", conduct: { lin: form.lin || "" } });
    setSaving(false);
    showToast(`✅ ${form.name} added successfully!`, "success");
    resetForm(); load();
  };

  const openEdit = (s) => {
    setViewStudent(null);
    const copy = JSON.parse(JSON.stringify(s));
    // Migrate marks to term-nested format in the edit copy
    copy.marks = migrateMarks(copy.marks);
    // Default to latest term that has data
    let defaultTerm = "T1";
    for (const t of ["T3", "T2", "T1"]) {
      const m = copy.marks[t] || {};
      if (Object.values(m).some(v => v?.botMk || v?.mtMk || v?.eotMk)) {
        defaultTerm = t;
        break;
      }
    }
    setActiveTerm(defaultTerm);
    setEditStudent(copy);
  };

  const openEditDetails = s => { setViewStudent(null); setEditingDetails(JSON.parse(JSON.stringify(s))); };

  // Mark change now targets the active term
  const setMark = (subj, key, val) => setEditStudent(prev => ({
    ...prev,
    marks: {
      ...prev.marks,
      [activeTerm]: {
        ...(prev.marks?.[activeTerm] || {}),
        [subj]: {
          ...(prev.marks?.[activeTerm]?.[subj] || {}),
          [key]: val,
        },
      },
    },
  }));

  const setExtra   = (field, val) => setEditStudent(prev => ({ ...prev, [field]: val }));
  const setConduct = (key, val)   => setEditStudent(prev => ({ ...prev, conduct: { ...(prev.conduct || {}), [key]: val } }));

  const saveMarks = async () => {
    setSaving(true);
    // marks is already term-nested at this point
    await updateStudent(editStudent.id, {
      marks: editStudent.marks,
      ctComment: editStudent.ctComment,
      htComment: editStudent.htComment,
      ctInitials: editStudent.ctInitials,
      conduct: editStudent.conduct,
      studentId: editStudent.studentId,
      ...(editStudent.photoBase64 !== undefined ? { photoBase64: editStudent.photoBase64 } : {}),
    });
    setSaving(false);
    showToast(`✅ ${activeTerm} marks saved for ${editStudent.name}`, "success");
    setEditStudent(null); load();
  };

  // Check if any term has marks
  const hasMarks = s => {
    const nested = migrateMarks(s.marks);
    return TERMS.some(t =>
      Object.values(nested[t] || {}).some(v => v?.botMk || v?.mtMk || v?.eotMk)
    );
  };

  const getStudentSubjects = (student) => {
    const classSubjects = getSubjectsForClass(student?.class || "", settings) || [];
    // Gather subjects from all terms
    const nested = migrateMarks(student?.marks);
    const allTermSubjects = TERMS.flatMap(t =>
      Object.entries(nested[t] || {})
        .filter(([, m]) => {
          if (!m || typeof m !== "object") return false;
          return ["botMk", "mtMk", "eotMk", "comment", "initials"].some(k => {
            const v = m[k]; return v !== undefined && v !== null && v !== "";
          });
        }).map(([subj]) => subj)
    );
    return [...new Set([...classSubjects, ...allTermSubjects])];
  };

  const allSelected  = students.length > 0 && selected.size === students.length;
  const someSelected = selected.size > 0 && selected.size < students.length;

  return (
    <div style={{ padding: 28, paddingBottom: selected.size > 0 ? 100 : 28 }}>

      {toast && (
        <div style={{ position: "fixed", top: 20, right: 24, background: toast.type === "success" ? "#166534" : "#1a3a5c", color: "#fff", padding: "12px 20px", borderRadius: 10, fontSize: 13, fontWeight: 600, zIndex: 9999, boxShadow: "0 4px 20px rgba(0,0,0,0.2)", animation: "fadeIn 0.2s ease" }}>
          <style>{`@keyframes fadeIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }`}</style>
          {toast.msg}
        </div>
      )}

      {confirmDelete && (
        <DeleteConfirmDialog count={selected.size} names={selectedNames} onConfirm={executeBulkDelete}
          onCancel={() => !bulkDeleting && setConfirmDelete(false)} deleting={bulkDeleting} />
      )}

      {selected.size > 0 && (
        <BulkBar count={selected.size} onDelete={() => setConfirmDelete(true)} onClear={() => setSelected(new Set())} deleting={bulkDeleting} />
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: "#1a3a5c", marginBottom: 2 }}>Students</h1>
          <p style={{ fontSize: 13, color: "#6b7e96", margin: 0 }}>{students.length} student{students.length !== 1 ? "s" : ""} {cls ? `in ${cls}` : "total"}</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => setBulkMarks(true)} style={{ ...btnPrimary, background: "#1a3a5c", display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 16, lineHeight: 1 }}>📝</span> Bulk Mark Entry
          </button>
          <button onClick={() => setShowForm(v => !v)} style={{ ...btnPrimary, display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> Add Student
          </button>
        </div>
      </div>

      {bulkMarks && (
        <BulkMarksModal
          classes={classes}
          settings={settings}
          students={students}
          onClose={() => setBulkMarks(false)}
          onSaved={() => { load(); }}
        />
      )}

      {showForm && (
        <div style={{ background: "#fff", border: "2px solid #2563a8", borderRadius: 12, padding: 24, marginBottom: 20, boxShadow: "0 4px 24px rgba(37,99,168,0.12)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
            <div style={{ fontWeight: 800, color: "#1a3a5c", fontSize: 16 }}>➕ New Student</div>
            <span style={{ fontSize: 12, color: "#6b7e96" }}>Fields marked * are required</span>
          </div>
          <div style={{ display: "flex", gap: 24, alignItems: "flex-start", flexWrap: "wrap" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
              <div onClick={() => fileRef.current.click()}
                style={{ width: 100, height: 120, border: "2px dashed #d1dbe8", borderRadius: 10, background: "#f8fafd", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", overflow: "hidden", transition: "border-color 0.15s" }}
                onMouseEnter={e => e.currentTarget.style.borderColor = "#2563a8"}
                onMouseLeave={e => e.currentTarget.style.borderColor = "#d1dbe8"}>
                {photoPreview
                  ? <img src={photoPreview} alt="preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  : <><span style={{ fontSize: 32, marginBottom: 6 }}>📷</span><span style={{ fontSize: 11, color: "#6b7e96", textAlign: "center", lineHeight: 1.4 }}>Click to add photo</span></>}
              </div>
              <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handlePhotoChange} />
              {photoPreview && <button onClick={() => { setPhotoPreview(null); setPhotoBase64(""); }} style={{ fontSize: 11, color: "#991b1b", background: "none", border: "none", cursor: "pointer" }}>✕ Remove photo</button>}
              <span style={{ fontSize: 10, color: "#aaa" }}>Optional</span>
            </div>
            <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, minWidth: 280 }}>
              <div><label style={lbl}>Full Name *</label><input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} style={inp} placeholder="e.g. Baingana Samuel" /></div>
              <div><label style={lbl}>Class *</label><input value={form.class} onChange={e => setForm(f => ({ ...f, class: e.target.value }))} style={inp} placeholder="e.g. P.5A" /></div>
              <div><label style={lbl}>Sex</label><select value={form.sex} onChange={e => setForm(f => ({ ...f, sex: e.target.value }))} style={inp}><option value="M">Male</option><option value="F">Female</option></select></div>
              <div><label style={lbl}>House</label><input value={form.house} onChange={e => setForm(f => ({ ...f, house: e.target.value }))} style={inp} placeholder="e.g. Nile" /></div>
              <div style={{ gridColumn: "1 / -1" }}><label style={lbl}>Student ID / SchPay Number</label><input value={form.studentId} onChange={e => setForm(f => ({ ...f, studentId: e.target.value }))} style={inp} placeholder="e.g. 1009022454" /></div>
              <div style={{ gridColumn: "1 / -1" }}><label style={lbl}>LIN</label><input value={form.lin} onChange={e => setForm(f => ({ ...f, lin: e.target.value }))} style={inp} placeholder="e.g. LIN-001" /></div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
            <button onClick={handleAdd} disabled={saving} style={btnPrimary}>{saving ? "Saving…" : "💾 Save Student"}</button>
            <button onClick={resetForm} style={btnOutline}>Cancel</button>
          </div>
        </div>
      )}

      {viewStudent && (
        <ViewModal student={viewStudent} onClose={() => setViewStudent(null)}
          onEdit={() => openEdit(viewStudent)}
          onEditDetails={() => openEditDetails(viewStudent)}
          onPhotoSave={savePhoto} />
      )}

      {editStudent && (
        <EditModal
          student={editStudent}
          subjects={getStudentSubjects(editStudent)}
          saving={saving}
          onSave={saveMarks}
          onClose={() => setEditStudent(null)}
          onChange={setMark}
          onExtra={setExtra}
          onConduct={setConduct}
          onPhotoChange={setEditPhoto}
          activeTerm={activeTerm}
          onTermChange={setActiveTerm}
        />
      )}

      {editingDetails && (
        <EditDetailsModal
          student={editingDetails}
          saving={saving}
          onSave={saveDetails}
          onClose={() => setEditingDetails(null)}
          onPhotoChange={(b64) => setEditingDetails(prev => ({ ...prev, photoBase64: b64 || null, photoUrl: b64 || undefined }))}
        />
      )}

      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
          <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", fontSize: 14, color: "#aab4c0", pointerEvents: "none" }}>🔍</span>
          <input placeholder="Search by name…" value={search} onChange={e => setSearch(e.target.value)} style={{ ...inp, paddingLeft: 34 }} />
        </div>
        <select value={cls} onChange={e => setCls(e.target.value)} style={{ ...inp, width: "auto", minWidth: 140 }}>
          <option value="">All Classes</option>
          {classes.map(c => <option key={c}>{c}</option>)}
        </select>
        {(search || cls) && (
          <button onClick={() => { setSearch(""); setCls(""); }} style={{ ...btnOutline, fontSize: 12, padding: "8px 14px", color: "#6b7e96" }}>✕ Clear filters</button>
        )}
      </div>

      {cls ? (
        <ClassListDownloadBar students={students} className={cls} settings={settings} />
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", background: "#f8fafd", borderRadius: 10, border: "1px dashed #d1dbe8", marginBottom: 16, fontSize: 12, color: "#aab4c0" }}>
          <span style={{ fontSize: 16 }}>📄</span>
          <span>Select a class above to download a <strong style={{ color: "#1a3a5c" }}>filled results sheet</strong> or a <strong style={{ color: "#1a3a5c" }}>blank template</strong> for that class.</span>
        </div>
      )}

      {selected.size === 0 && students.length > 0 && (
        <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 8, padding: "10px 14px", marginBottom: 16, fontSize: 12, color: "#1e40af", display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 16 }}>💡</span>
          <span>Click <strong>👁️ View</strong> to see marks · <strong>👤 Details</strong> to edit personal info · <strong>✏️ Marks</strong> to enter marks. <strong>Click any row</strong> to select for bulk delete.</span>
        </div>
      )}

      {selected.size > 0 && (
        <div style={{ background: "#dbeafe", border: "1px solid #93c5fd", borderRadius: 8, padding: "9px 14px", marginBottom: 12, fontSize: 12, color: "#1e40af", display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 15 }}>☑️</span>
          <span><strong>{selected.size}</strong> of <strong>{students.length}</strong> selected. Press <strong>Esc</strong> to deselect all.</span>
          <button onClick={() => setSelected(new Set())} style={{ marginLeft: "auto", fontSize: 11, fontWeight: 700, color: "#1e40af", background: "none", border: "1px solid #93c5fd", borderRadius: 5, padding: "3px 10px", cursor: "pointer" }}>Clear all</button>
        </div>
      )}

      <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #d1dbe8", boxShadow: "0 2px 16px rgba(26,58,92,0.08)", overflow: "hidden" }}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ background: "#f0f4f8" }}>
                <th style={{ ...th, width: 40, textAlign: "center", paddingLeft: 14, paddingRight: 6 }}>
                  <input type="checkbox" checked={allSelected} ref={el => { if (el) el.indeterminate = someSelected; }}
                    onChange={toggleSelectAll} style={{ cursor: "pointer", width: 15, height: 15, accentColor: "#2563a8" }} />
                </th>
                {["#","Student","Class","Sex","House","ID / SchPay / LIN","Average","Division","Position","Actions"].map(h => <th key={h} style={th}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {students.length === 0 && (
                <tr><td colSpan={13} style={{ padding: 40, textAlign: "center", color: "#6b7e96" }}>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>🔍</div>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>No students found</div>
                  <div style={{ fontSize: 12 }}>{search || cls ? "Try clearing your filters" : "Add a student to get started"}</div>
                </td></tr>
              )}
              {students.map((s, i) => {
                const isSelected = selected.has(s.id);
                return (
                  <tr key={s.id} onClick={e => toggleSelect(s.id, e)}
                    style={{ background: isSelected ? "#dbeafe" : i % 2 === 0 ? "#fff" : "#fafbfd", transition: "background 0.1s", outline: isSelected ? "2px solid #93c5fd" : "none", outlineOffset: -2, cursor: "pointer", userSelect: "none" }}
                    onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = "#f0f6ff"; }}
                    onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background = i % 2 === 0 ? "#fff" : "#fafbfd"; }}>
                    <td style={{ ...td, textAlign: "center", width: 40, paddingLeft: 14, paddingRight: 6 }} onClick={e => e.stopPropagation()}>
                      <input type="checkbox" checked={isSelected} onChange={() => toggleSelect(s.id)}
                        style={{ cursor: "pointer", width: 15, height: 15, accentColor: "#2563a8" }} />
                    </td>
                    <td style={{ ...td, color: "#aab4c0", fontSize: 12, width: 36 }}>{i + 1}</td>
                    <td style={{ ...td, minWidth: 180 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <Avatar student={s} />
                        <strong style={{ color: "#1a3a5c" }}>{s.name}</strong>
                      </div>
                    </td>
                    <td style={td}>{s.class || "—"}</td>
                    <td style={{ ...td, color: "#6b7e96" }}>{s.sex === "M" ? "Male" : s.sex === "F" ? "Female" : "—"}</td>
                    <td style={{ ...td, color: "#6b7e96" }}>{s.house || "—"}</td>
                    <td style={{ ...td, fontSize: 11, color: "#6b7e96", fontFamily: "monospace" }}>
                      <div>{s.studentId || "—"}</div>
                      <div style={{ fontSize: 10, color: "#94a3b8" }}>LIN: {s.conduct?.lin || "—"}</div>
                    </td>
                    <td style={{ ...td, textAlign: "center", fontWeight: 700, color: "#1a3a5c" }}>{s._calc?.average ?? "—"}</td>
                    <td style={{ ...td, textAlign: "center" }}>
                      <details style={{ position: "relative", display: "inline-block" }}>
                        <summary style={{ listStyle: "none", cursor: "pointer", outline: "none" }}>
                          <DivBadge div={s._calc?.division} />
                        </summary>
                        <div style={{ position: "absolute", zIndex: 50, right: 0, top: "110%", background: "#fff", border: "1px solid #d1dbe8", borderRadius: 10, boxShadow: "0 6px 24px rgba(26,58,92,0.14)", padding: "10px 14px", minWidth: 130, textAlign: "left" }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: "#aab4c0", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 8 }}>Divisions</div>
                          {[["BOT", s._calc?.botDivision], ["MT", s._calc?.mtDivision], ["EOT", s._calc?.division]].map(([label, div]) => (
                            <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, gap: 12 }}>
                              <span style={{ fontSize: 11, color: "#6b7e96", fontWeight: 600 }}>{label}</span>
                              <DivBadge div={div} />
                            </div>
                          ))}
                        </div>
                      </details>
                    </td>
                    <td style={{ ...td, textAlign: "center", color: "#6b7e96" }}>{s._calc?.position ? `${s._calc.position} / ${s._calc.outOf}` : "—"}</td>
                    <td style={{ ...td, minWidth: 210 }} onClick={e => e.stopPropagation()}>
                      <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                        <button onClick={() => setViewStudent(s)} title="View marks"
                          style={{ padding: "5px 10px", background: "#f0f4f8", color: "#1a3a5c", border: "1px solid #d1dbe8", borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
                          👁️ View
                        </button>
                        <button onClick={() => openEditDetails(s)} title="Edit name, class, house, etc."
                          style={{ padding: "5px 10px", background: "#f0fdf4", color: "#166534", border: "1px solid #bbf7d0", borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
                          👤 Details
                        </button>
                        <button onClick={() => openEdit(s)} title="Enter or edit marks"
                          style={{ padding: "5px 10px", background: "#dbeafe", color: "#1e40af", border: "1px solid #bfdbfe", borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 3 }}>
                          ✏️ Marks
                          {!hasMarks(s) && <span style={{ background: "#f87171", color: "#fff", borderRadius: 20, fontSize: 10, padding: "1px 5px" }}>!</span>}
                        </button>
                        <button onClick={() => del(s.id, s.name)} title="Delete student"
                          style={{ padding: "5px 9px", background: "#fee2e2", color: "#991b1b", border: "1px solid #fecaca", borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {students.length > 0 && (
          <div style={{ padding: "10px 16px", borderTop: "1px solid #d1dbe8", fontSize: 11, color: "#aab4c0", display: "flex", justifyContent: "space-between" }}>
            <span>{students.length} student{students.length !== 1 ? "s" : ""} shown{selected.size > 0 ? ` · ${selected.size} selected` : ""}</span>
            <span>Rows with <span style={{ background: "#f87171", color: "#fff", borderRadius: 20, fontSize: 10, padding: "1px 5px" }}>!</span> have no marks entered yet</span>
          </div>
        )}
      </div>
    </div>
  );
}

const th  = { padding: "9px 14px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#6b7e96", textTransform: "uppercase", letterSpacing: "0.5px", borderBottom: "2px solid #d1dbe8", whiteSpace: "nowrap" };
const td  = { padding: "10px 14px", borderBottom: "1px solid #d1dbe8", verticalAlign: "middle", position: "relative" };
const lbl = { display: "block", fontSize: 11, fontWeight: 700, color: "#6b7e96", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.5px" };
const inp = { width: "100%", padding: "9px 12px", border: "1.5px solid #d1dbe8", borderRadius: 7, fontSize: 13, color: "#1a2535", background: "#fff" };
const btnPrimary   = { padding: "9px 20px", background: "#2563a8", color: "#fff", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" };
const btnSecondary = { padding: "9px 18px", background: "#f0fdf4", color: "#166534", border: "1.5px solid #bbf7d0", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" };
const btnOutline   = { padding: "9px 18px", background: "transparent", border: "1.5px solid #d1dbe8", borderRadius: 8, fontSize: 13, fontWeight: 600, color: "#1a2535", cursor: "pointer" };
const closeBtn     = { background: "#f0f4f8", border: "none", borderRadius: 8, padding: "7px 14px", fontSize: 14, cursor: "pointer", color: "#1a3a5c", fontWeight: 700, flexShrink: 0 };
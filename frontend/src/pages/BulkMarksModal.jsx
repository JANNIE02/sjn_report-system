// BulkMarksModal.jsx
import { useState, useEffect, useRef, useCallback } from "react";
import { updateStudent } from "../api";
import { getSubjectsForClass } from "./downloadClassList";

const TERMS    = ["T1", "T2", "T3"];
const TERM_KEY = { T1: "T1", T2: "T2", T3: "T3" };

function autoComment(cls, mk) {
  const PRE = ["BABY", "MIDDLE", "TOP"];
  const isPre = PRE.some(p => (cls || "").toUpperCase().replace(/[-_]/g, " ").trim() === p);
  const m = parseFloat(mk);
  if (isNaN(m)) return "AVOID MISSING EXAMS";
  if (isPre) {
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

// Migrate old flat marks → { T1: {...} }
function migrateMarks(marks) {
  if (!marks || typeof marks !== "object") return { T1: {} };
  const keys = Object.keys(marks);
  if (keys.length === 0) return { T1: {} };
  if (keys.every(k => TERMS.includes(k))) return marks;
  return { T1: marks };
}

const MARK_TYPES = ["BOT", "MT", "EOT"];
const MARK_KEY   = { BOT: "botMk", MT: "mtMk", EOT: "eotMk" };

function Spinner({ size = 14 }) {
  return (
    <span style={{
      width: size, height: size,
      border: `2px solid rgba(255,255,255,0.35)`,
      borderTopColor: "#fff",
      borderRadius: "50%",
      display: "inline-block",
      animation: "bmSpin 0.55s linear infinite",
      flexShrink: 0,
    }} />
  );
}

function ProgressBar({ done, total }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ flex: 1, height: 6, background: "#e2e8f0", borderRadius: 99, overflow: "hidden" }}>
        <div style={{
          height: "100%", width: `${pct}%`,
          background: "linear-gradient(90deg,#2563a8,#38bdf8)",
          borderRadius: 99, transition: "width 0.25s ease",
        }} />
      </div>
      <span style={{ fontSize: 11, color: "#6b7e96", minWidth: 32 }}>{pct}%</span>
    </div>
  );
}

function MarkCell({ value, onChange, onNext, rowIdx, inputRefs }) {
  return (
    <input
      ref={el => { if (inputRefs) inputRefs.current[rowIdx] = el; }}
      type="number"
      min={0} max={100}
      value={value}
      onChange={e => onChange(e.target.value)}
      onKeyDown={e => {
        if ((e.key === "Enter" || e.key === "ArrowDown") && onNext) { e.preventDefault(); onNext(rowIdx + 1); }
        if (e.key === "ArrowUp" && onNext) { e.preventDefault(); onNext(rowIdx - 1); }
      }}
      placeholder="—"
      style={{
        width: 72, padding: "6px 8px",
        border: "1.5px solid #d1dbe8", borderRadius: 6,
        fontSize: 13, textAlign: "center",
        color: "#1a2535", background: "#fff",
        outline: "none", transition: "border-color 0.12s",
      }}
      onFocus={e => e.target.style.borderColor = "#2563a8"}
      onBlur={e  => e.target.style.borderColor = "#d1dbe8"}
    />
  );
}

export default function BulkMarksModal({ classes, settings, students, onClose, onSaved }) {

  const [cls,            setCls]            = useState(classes[0] || "");
  const [subject,        setSubject]        = useState("");
  const [markType,       setMarkType]       = useState("BOT");

  // ── Default to currentTerm from settings, fall back to T1 ──
  const [term, setTerm] = useState(settings?.currentTerm || "T1");

  useEffect(() => {
    if (settings?.currentTerm) setTerm(settings.currentTerm);
  }, [settings?.currentTerm]);

  const [step,           setStep]           = useState("select");
  const [sharedInitials, setSharedInitials] = useState("");
  const [rows,    setRows]    = useState([]);
  const [saving,  setSaving]  = useState(false);
  const [saved,   setSaved]   = useState(0);
  const [errors,  setErrors]  = useState({});
  const [toast,   setToast]   = useState(null);

  const inputRefs = useRef({});
  const subjects  = getSubjectsForClass(cls, settings);

  useEffect(() => { setSubject(subjects[0] || ""); }, [cls]);

  const buildRows = useCallback(() => {
    const mk = MARK_KEY[markType];
    const classStudents = students
      .filter(s => (s.class || "").trim() === cls.trim())
      .sort((a, b) => (a.name || "").localeCompare(b.name || ""));

    const termMarks = (s) => {
      const nested = migrateMarks(s.marks);
      return (nested[term] || {})[subject] || {};
    };

    const existingInitials = classStudents
      .map(s => termMarks(s)?.initials || "")
      .filter(Boolean);
    const allSame = existingInitials.length > 0 && existingInitials.every(i => i === existingInitials[0]);
    setSharedInitials(allSame ? existingInitials[0] : "");

    setRows(classStudents.map(s => ({
      student:  s,
      mark:     termMarks(s)?.[mk]      ?? "",
      comment:  termMarks(s)?.comment   ?? "",
      dirty: false,
    })));
    setSaved(0);
    setErrors({});
  }, [students, cls, subject, markType, term]);

  const handleProceed = () => {
    if (!cls || !subject) return;
    buildRows();
    setStep("enter");
  };


    useEffect(() => {
    if (step === "enter" && cls && subject) {
      buildRows();
    }
  }, [step, cls, subject, markType, term, buildRows]);

  const handleSharedInitialsChange = (val) => {
    setSharedInitials(val);
    setRows(prev => prev.map(r => ({ ...r, dirty: true })));
  };

  const setMark = (idx, val) => setRows(prev => prev.map((r, i) =>
    i !== idx ? r : {
      ...r,
      mark: val,
      comment: r.comment || autoComment(cls, val),
      dirty: true,
    }
  ));

  const setComment = (idx, val) => setRows(prev => prev.map((r, i) =>
    i !== idx ? r : { ...r, comment: val, dirty: true }
  ));

  const focusRow = (idx) => { const el = inputRefs.current[idx]; if (el) el.focus(); };

  const saveAll = async () => {
    const dirty = rows.filter(r => r.dirty);
    if (!dirty.length && !sharedInitials) { showToast("No changes to save.", "info"); return; }

    const toSave = sharedInitials ? rows : dirty;

    setSaving(true);
    const mk = MARK_KEY[markType];
    const newErrors = {};

    const results = await Promise.allSettled(
      toSave.map(async (row) => {
        const nestedMarks  = migrateMarks(row.student.marks);
        const existingTerm = nestedMarks[term] || {};
        const existingSubj = existingTerm[subject] || {};

        await updateStudent(row.student.id, {
          marks: {
            ...nestedMarks,
            [term]: {
              ...existingTerm,
              [subject]: {
                ...existingSubj,
                [mk]:     row.mark,
                comment:  row.comment || autoComment(cls, row.mark),
                initials: sharedInitials || existingSubj.initials || "",
              },
            },
          },
        });
        return row.student.id;
      })
    );

    let successCount = 0;
    results.forEach((result, i) => {
      if (result.status === "fulfilled") {
        successCount++;
      } else {
        newErrors[toSave[i].student.id] = "Failed to save";
      }
    });

    setSaving(false);
    setSaved(successCount);
    setErrors(newErrors);

    if (Object.keys(newErrors).length === 0) {
      showToast(`✅ Saved ${term} marks for ${successCount} student${successCount !== 1 ? "s" : ""}!`, "success");
      setRows(prev => prev.map(r => ({ ...r, dirty: false })));
      onSaved?.();
    } else {
      showToast(`⚠️ Saved ${successCount}, ${Object.keys(newErrors).length} failed.`, "warn");
    }
  };

  const showToast = (msg, type = "default") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const dirtyCount = rows.filter(r => r.dirty).length;
  const entered    = rows.filter(r => r.mark !== "" && r.mark !== null && r.mark !== undefined).length;
  const hasChanges = dirtyCount > 0 || sharedInitials !== "";

  return (
    <>
      <style>{`
        @keyframes bmSpin   { to { transform: rotate(360deg); } }
        @keyframes bmFadeIn { from { opacity:0; transform:translateY(-6px); } to { opacity:1; transform:translateY(0); } }
        @keyframes bmPopIn  { from { opacity:0; transform:scale(0.96); } to { opacity:1; transform:scale(1); } }
        .bm-row:hover td { background: #f0f6ff !important; }
      `}</style>

      <div
        onClick={e => { if (e.target === e.currentTarget && !saving) onClose(); }}
        style={{
          position: "fixed", inset: 0,
          background: "rgba(10,20,40,0.52)",
          zIndex: 1200,
          display: "flex", alignItems: "flex-start", justifyContent: "center",
          overflowY: "auto", padding: "24px 16px",
        }}
      >
        <div style={{
          background: "#fff", borderRadius: 16,
          width: step === "enter" ? "min(1000px,98vw)" : "min(560px,98vw)",
          padding: 0, overflow: "hidden",
          boxShadow: "0 20px 64px rgba(0,0,0,0.26)",
          animation: "bmPopIn 0.18s ease",
          marginBottom: 24,
        }}>

          {/* HEADER */}
          <div style={{
            background: "linear-gradient(135deg,#1a3a5c 0%,#2563a8 100%)",
            padding: "20px 26px", color: "#fff",
            display: "flex", justifyContent: "space-between", alignItems: "flex-start",
          }}>
            <div>
              <div style={{ fontSize: 17, fontWeight: 800, letterSpacing: "0.2px" }}>📝 Bulk Mark Entry</div>
              {step === "enter" && (
                <div style={{ fontSize: 12, color: "#93c5fd", marginTop: 3 }}>
                  {cls} &nbsp;·&nbsp; {subject} &nbsp;·&nbsp; {term} &nbsp;·&nbsp; {markType} Marks
                  &nbsp;·&nbsp; {rows.length} student{rows.length !== 1 ? "s" : ""}
                  &nbsp;·&nbsp; {entered} entered
                </div>
              )}
              {step === "select" && (
                <div style={{ fontSize: 12, color: "#93c5fd", marginTop: 3 }}>
                  Choose a class, term, subject and assessment period
                </div>
              )}
            </div>
            <button onClick={onClose} disabled={saving}
              style={{ background: "rgba(255,255,255,0.15)", border: "none", borderRadius: 8, padding: "6px 12px", color: "#fff", fontSize: 14, fontWeight: 700, cursor: saving ? "not-allowed" : "pointer" }}>
              ✕
            </button>
          </div>

          {/* STEP 1: SELECT */}
          {step === "select" && (
            <div style={{ padding: 28 }}>

              {/* Current term banner */}
              {settings?.currentTerm && (
                <div style={{
                  background: "#eff6ff", border: "1px solid #bfdbfe",
                  borderRadius: 8, padding: "9px 14px", marginBottom: 20,
                  fontSize: 12, color: "#1e40af", display: "flex", alignItems: "center", gap: 8,
                }}>
                  <span>📅</span>
                  <span>
                    Current term is set to <strong>{settings.currentTerm}</strong> in Settings.
                    Change it there if you need a different default.
                  </span>
                </div>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginBottom: 24 }}>
                <div>
                  <label style={lbl}>Class *</label>
                  <select value={cls} onChange={e => setCls(e.target.value)} style={sel}>
                    {classes.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div>
                  <label style={lbl}>Term *</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    {TERMS.map(t => (
                      <button key={t} onClick={() => setTerm(t)}
                        style={{
                          flex: 1, padding: "9px 0",
                          background: term === t ? "#1a3a5c" : "#f0f4f8",
                          color:      term === t ? "#fff"    : "#1a3a5c",
                          border: `1.5px solid ${term === t ? "#1a3a5c" : "#d1dbe8"}`,
                          borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer",
                          position: "relative",
                        }}>
                        {t}
                        {/* dot indicator for current term */}
                        {t === settings?.currentTerm && (
                          <span style={{
                            position: "absolute", top: 4, right: 6,
                            width: 6, height: 6, borderRadius: "50%",
                            background: term === t ? "#38bdf8" : "#2563a8",
                          }} title="Current term" />
                        )}
                      </button>
                    ))}
                  </div>
                  <div style={{ fontSize: 10, color: "#94a3b8", marginTop: 4 }}>
                    • = current term from Settings
                  </div>
                </div>

                <div>
                  <label style={lbl}>Assessment Period *</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    {MARK_TYPES.map(t => (
                      <button key={t} onClick={() => setMarkType(t)}
                        style={{
                          flex: 1, padding: "9px 0",
                          background: markType === t ? "#2563a8" : "#f0f4f8",
                          color:      markType === t ? "#fff"    : "#1a3a5c",
                          border: `1.5px solid ${markType === t ? "#2563a8" : "#d1dbe8"}`,
                          borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer",
                        }}>
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={lbl}>Subject *</label>
                  {subjects.length === 0 ? (
                    <div style={{ padding: "10px 14px", background: "#fff7ed", border: "1.5px solid #fed7aa", borderRadius: 8, fontSize: 13, color: "#92400e" }}>
                      ⚠️ No subjects configured for <strong>{cls}</strong>. Check Settings → Subjects.
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {subjects.map(s => (
                        <button key={s} onClick={() => setSubject(s)}
                          style={{
                            padding: "8px 16px",
                            background: subject === s ? "#1a3a5c" : "#f0f4f8",
                            color:      subject === s ? "#fff"    : "#1a3a5c",
                            border: `1.5px solid ${subject === s ? "#1a3a5c" : "#d1dbe8"}`,
                            borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer",
                          }}>
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {cls && subject && (
                <div style={{ background: "#f0f6ff", border: "1px solid #bfdbfe", borderRadius: 8, padding: "10px 14px", fontSize: 13, color: "#1e40af", marginBottom: 20, display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 16 }}>👥</span>
                  <span>
                    <strong>{students.filter(s => (s.class || "").trim() === cls.trim()).length}</strong> learners
                    in <strong>{cls}</strong> — entering <strong>{term}</strong> <strong>{markType}</strong> marks for <strong>{subject}</strong>
                  </span>
                </div>
              )}

              <div style={{ display: "flex", gap: 10 }}>
                <button onClick={handleProceed} disabled={!cls || !subject}
                  style={{ ...btnPrimary, opacity: (!cls || !subject) ? 0.5 : 1, cursor: (!cls || !subject) ? "not-allowed" : "pointer" }}>
                  Continue → Enter Marks
                </button>
                <button onClick={onClose} style={btnOutline}>Cancel</button>
              </div>
            </div>
          )}

          {/* STEP 2: ENTER MARKS */}
          {step === "enter" && (
            <div>
              {/* sub-header controls */}
              <div style={{
                padding: "12px 24px", background: "#f8fafd",
                borderBottom: "1px solid #e2e8f0",
                display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
              }}>
                <select value={cls} onChange={e => setCls(e.target.value)} style={{ ...sel, width: "auto", minWidth: 90 }}>
                  {classes.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={subject} onChange={e => setSubject(e.target.value)} style={{ ...sel, width: "auto", minWidth: 110 }}>
                  {subjects.map(s => <option key={s} value={s}>{s}</option>)}
                </select>

                {/* Term pills */}
                {TERMS.map(t => (
                  <button key={t} onClick={() => setTerm(t)}
                    style={{
                      padding: "6px 14px",
                      background: term === t ? "#1a3a5c" : "#fff",
                      color:      term === t ? "#fff"    : "#6b7e96",
                      border: `1.5px solid ${term === t ? "#1a3a5c" : "#d1dbe8"}`,
                      borderRadius: 20, fontSize: 11, fontWeight: 700, cursor: "pointer",
                      position: "relative",
                    }}>
                    {t}
                    {t === settings?.currentTerm && (
                      <span style={{
                        position: "absolute", top: 3, right: 5,
                        width: 5, height: 5, borderRadius: "50%",
                        background: term === t ? "#38bdf8" : "#2563a8",
                      }} />
                    )}
                  </button>
                ))}

                {/* Mark type pills */}
                {MARK_TYPES.map(t => (
                  <button key={t} onClick={() => setMarkType(t)}
                    style={{
                      padding: "6px 14px",
                      background: markType === t ? "#2563a8" : "#fff",
                      color:      markType === t ? "#fff"    : "#6b7e96",
                      border: `1.5px solid ${markType === t ? "#2563a8" : "#d1dbe8"}`,
                      borderRadius: 20, fontSize: 11, fontWeight: 700, cursor: "pointer",
                    }}>
                    {t}
                  </button>
                ))}

                {/* SHARED INITIALS BOX */}
                <div style={{
                  display: "flex", alignItems: "center", gap: 8,
                  background: "#fff", border: "1.5px solid #2563a8",
                  borderRadius: 8, padding: "5px 10px 5px 12px",
                  marginLeft: 4,
                }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#2563a8", whiteSpace: "nowrap" }}>
                    ✍️ Teacher Initials
                  </span>
                  <input
                    value={sharedInitials}
                    onChange={e => handleSharedInitialsChange(e.target.value.toUpperCase())}
                    placeholder="e.g. MK"
                    maxLength={4}
                    style={{
                      width: 54, padding: "4px 6px",
                      border: "1.5px solid #d1dbe8", borderRadius: 6,
                      fontSize: 13, textAlign: "center", fontWeight: 700,
                      color: "#1a3a5c",
                    }}
                    onFocus={e => e.target.style.borderColor = "#2563a8"}
                    onBlur={e  => e.target.style.borderColor = "#d1dbe8"}
                  />
                  <span style={{ fontSize: 10, color: "#6b7e96", whiteSpace: "nowrap" }}>applies to all</span>
                </div>

                <button onClick={buildRows} title="Reload students / reset changes"
                  style={{ ...btnOutline, fontSize: 11, padding: "6px 12px", marginLeft: "auto" }}>
                  🔄 Reload
                </button>
              </div>

              {/* progress bar */}
              {hasChanges && (
                <div style={{ padding: "8px 24px", background: "#fffbeb", borderBottom: "1px solid #fde68a" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                    <span style={{ fontSize: 11, color: "#92400e", fontWeight: 600 }}>
                      {dirtyCount} unsaved change{dirtyCount !== 1 ? "s" : ""}
                      {sharedInitials ? ` · initials "${sharedInitials}" will apply to all ${rows.length} students` : ""}
                    </span>
                    <span style={{ fontSize: 11, color: "#92400e" }}>{entered} / {rows.length} marks entered</span>
                  </div>
                  <ProgressBar done={entered} total={rows.length} />
                </div>
              )}

              {/* table */}
              <div style={{ overflowX: "auto", maxHeight: "60vh", overflowY: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: "#f0f4f8", position: "sticky", top: 0, zIndex: 2 }}>
                      {["#", "Student", `Mark (${term} · ${markType})`, "Comment",
                        sharedInitials ? `Initials (${sharedInitials})` : "Initials"
                      ].map(h => (
                        <th key={h} style={th}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={5} style={{ padding: 40, textAlign: "center", color: "#6b7e96" }}>
                          <div style={{ fontSize: 28, marginBottom: 8 }}>🔍</div>
                          No learners found in <strong>{cls}</strong>
                        </td>
                      </tr>
                    )}
                    {rows.map((row, idx) => (
                      <tr key={row.student.id} className="bm-row"
                        style={{ background: idx % 2 === 0 ? "#fff" : "#fafbfd" }}>

                        <td style={{ ...td, color: "#aab4c0", fontSize: 12, width: 36, textAlign: "center" }}>
                          {idx + 1}
                        </td>

                        <td style={{ ...td, minWidth: 180 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <div style={{
                              width: 32, height: 32, borderRadius: 6, flexShrink: 0,
                              background: ["#dbeafe","#dcfce7","#fef3c7","#fce7f3","#ede9fe"][row.student.name.charCodeAt(0) % 5],
                              display: "flex", alignItems: "center", justifyContent: "center",
                              fontSize: 11, fontWeight: 800,
                              color: ["#1e40af","#166534","#92400e","#9d174d","#6b21a8"][row.student.name.charCodeAt(0) % 5],
                            }}>
                              {row.student.name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase()}
                            </div>
                            <div>
                              <div style={{ fontWeight: 700, color: "#1a3a5c" }}>{row.student.name}</div>
                              {row.student.studentId && (
                                <div style={{ fontSize: 10, color: "#94a3b8" }}>{row.student.studentId}</div>
                              )}
                            </div>
                          </div>
                          {errors[row.student.id] && (
                            <div style={{ fontSize: 10, color: "#ef4444", marginTop: 2 }}>⚠ {errors[row.student.id]}</div>
                          )}
                        </td>

                        <td style={{ ...td, textAlign: "center" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "center" }}>
                            <MarkCell
                              value={row.mark}
                              onChange={val => setMark(idx, val)}
                              onNext={focusRow}
                              rowIdx={idx}
                              inputRefs={inputRefs}
                            />
                            {row.dirty && (
                              <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#f59e0b", flexShrink: 0 }} title="Unsaved" />
                            )}
                          </div>
                        </td>

                        <td style={td}>
                          <input
                            value={row.comment}
                            onChange={e => setComment(idx, e.target.value)}
                            placeholder={autoComment(cls, row.mark)}
                            style={{
                              width: 150, padding: "6px 8px",
                              border: "1.5px solid #d1dbe8", borderRadius: 6,
                              fontSize: 12, color: "#1a2535",
                            }}
                            onFocus={e => e.target.style.borderColor = "#2563a8"}
                            onBlur={e  => e.target.style.borderColor = "#d1dbe8"}
                          />
                        </td>

                        <td style={{ ...td, textAlign: "center" }}>
                          {sharedInitials ? (
                            <span style={{
                              display: "inline-block",
                              background: "#eff6ff", color: "#2563a8",
                              border: "1.5px solid #bfdbfe",
                              borderRadius: 6, padding: "5px 10px",
                              fontSize: 13, fontWeight: 700,
                              letterSpacing: "1px",
                            }}>
                              {sharedInitials}
                            </span>
                          ) : (
                            <span style={{ color: "#d1dbe8", fontSize: 12 }}>—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* footer */}
              <div style={{
                padding: "14px 24px", borderTop: "1px solid #e2e8f0",
                background: "#f8fafd",
                display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap",
              }}>
                <button
                  onClick={saveAll}
                  disabled={saving || !hasChanges}
                  style={{
                    ...btnPrimary,
                    display: "flex", alignItems: "center", gap: 8,
                    opacity: (saving || !hasChanges) ? 0.6 : 1,
                    cursor:  (saving || !hasChanges) ? "not-allowed" : "pointer",
                    minWidth: 180, justifyContent: "center",
                  }}
                >
                  {saving
                    ? <><Spinner /> Saving…</>
                    : `💾 Save ${term} ${dirtyCount > 0 ? dirtyCount + " change" + (dirtyCount !== 1 ? "s" : "") : "All"}`
                  }
                </button>

                <button onClick={() => setStep("select")} disabled={saving}
                  style={{ ...btnOutline, fontSize: 12 }}>
                  ← Change Options
                </button>

                <div style={{ marginLeft: "auto", fontSize: 12, color: "#6b7e96" }}>
                  💡 Press <kbd style={{ background: "#e2e8f0", borderRadius: 4, padding: "1px 5px", fontSize: 11 }}>Enter</kbd> or <kbd style={{ background: "#e2e8f0", borderRadius: 4, padding: "1px 5px", fontSize: 11 }}>↓</kbd> to jump to next learner
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {toast && (
        <div style={{
          position: "fixed", top: 20, right: 24,
          background: toast.type === "success" ? "#166534" : toast.type === "warn" ? "#92400e" : "#1a3a5c",
          color: "#fff", padding: "12px 20px", borderRadius: 10,
          fontSize: 13, fontWeight: 600, zIndex: 9999,
          boxShadow: "0 4px 20px rgba(0,0,0,0.22)",
          animation: "bmFadeIn 0.2s ease",
        }}>
          {toast.msg}
        </div>
      )}
    </>
  );
}

const th  = { padding: "10px 14px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#6b7e96", textTransform: "uppercase", letterSpacing: "0.5px", borderBottom: "2px solid #d1dbe8", whiteSpace: "nowrap" };
const td  = { padding: "10px 14px", borderBottom: "1px solid #d1dbe8", verticalAlign: "middle" };
const lbl = { display: "block", fontSize: 11, fontWeight: 700, color: "#6b7e96", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.5px" };
const sel = { width: "100%", padding: "9px 12px", border: "1.5px solid #d1dbe8", borderRadius: 7, fontSize: 13, color: "#1a2535", background: "#fff", cursor: "pointer" };
const btnPrimary = { padding: "9px 20px", background: "#2563a8", color: "#fff", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" };
const btnOutline = { padding: "9px 18px", background: "transparent", border: "1.5px solid #d1dbe8", borderRadius: 8, fontSize: 13, fontWeight: 600, color: "#1a2535", cursor: "pointer" };
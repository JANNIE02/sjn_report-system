import React, { useEffect, useState } from "react";

const BASE = import.meta.env.VITE_API_URL || "http://localhost:4000";
const CURRENT_YEAR = new Date().getFullYear();
const TERMS = [1, 2, 3];

// ── Shared UI primitives ───────────────────────────────────
function Avatar({ name }) {
  const initials = (name || "?").split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase();
  const colors = ["#dbeafe","#dcfce7","#fef3c7","#fce7f3","#ede9fe"];
  const txts   = ["#1e40af","#166534","#92400e","#6b21a8","#9d174d"];
  const idx    = (name || "").charCodeAt(0) % colors.length;
  return (
    <div style={{ width: 30, height: 30, borderRadius: 5, background: colors[idx], display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 800, color: txts[idx], border: "1.5px solid #d1dbe8", flexShrink: 0 }}>
      {initials}
    </div>
  );
}

function Toast({ msg, type }) {
  return (
    <div style={{ position: "fixed", top: 20, right: 24, background: type === "success" ? "#166534" : type === "error" ? "#991b1b" : "#1a3a5c", color: "#fff", padding: "12px 20px", borderRadius: 10, fontSize: 13, fontWeight: 600, zIndex: 9999, boxShadow: "0 4px 20px rgba(0,0,0,0.2)", animation: "fadeIn 0.2s ease" }}>
      <style>{`@keyframes fadeIn { from { opacity:0; transform:translateY(-6px); } to { opacity:1; transform:translateY(0); } }`}</style>
      {msg}
    </div>
  );
}

function Spinner({ size = 14 }) {
  return (
    <span style={{ width: size, height: size, border: "2px solid rgba(255,255,255,0.35)", borderTopColor: "#fff", borderRadius: "50%", display: "inline-block", animation: "spin 0.55s linear infinite", flexShrink: 0 }}>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </span>
  );
}

const lbl        = { display: "block", fontSize: 11, fontWeight: 700, color: "#6b7e96", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.5px" };
const inp        = { width: "100%", padding: "9px 12px", border: "1.5px solid #d1dbe8", borderRadius: 7, fontSize: 13, color: "#1a2535", background: "#fff", boxSizing: "border-box" };
const btnPrimary = { padding: "9px 20px", background: "#2563a8", color: "#fff", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" };
const btnOutline = { padding: "9px 18px", background: "transparent", border: "1.5px solid #d1dbe8", borderRadius: 8, fontSize: 13, fontWeight: 600, color: "#1a2535", cursor: "pointer" };
const closeBtn   = { background: "#f0f4f8", border: "none", borderRadius: 8, padding: "7px 14px", fontSize: 14, cursor: "pointer", color: "#1a3a5c", fontWeight: 700, flexShrink: 0 };

function Overlay({ children, onClose }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(10,20,40,0.55)", zIndex: 1100, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{ background: "#fff", borderRadius: 16, width: "min(560px,96vw)", padding: 28, boxShadow: "0 16px 56px rgba(0,0,0,0.28)", animation: "popIn 0.15s ease", maxHeight: "90vh", overflowY: "auto" }}>
        <style>{`@keyframes popIn { from { transform:scale(0.94); opacity:0; } to { transform:scale(1); opacity:1; } }`}</style>
        {children}
      </div>
    </div>
  );
}

// ── MERGE MODAL ────────────────────────────────────────────
// Combine P.6A + P.6B → P.6
function MergeModal({ classes, students, term, year, onClose, onDone }) {
  const [sources,     setSources]     = useState([]);   // classes to merge FROM
  const [targetName,  setTargetName]  = useState("");   // merged class name
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState("");

  const toggleSource = (cls) => {
    setSources(prev => prev.includes(cls) ? prev.filter(c => c !== cls) : [...prev, cls]);
  };

  // Students in selected source classes
  const affectedStudents = students.filter(s => sources.includes(s.class));

  const handleSave = async () => {
    if (sources.length < 2)      { setError("Select at least 2 classes to merge."); return; }
    if (!targetName.trim())      { setError("Enter the merged class name."); return; }
    setSaving(true); setError("");
    try {
      // Reuse the reassign endpoint per source class batch
      for (const srcClass of sources) {
        const ids = students.filter(s => s.class === srcClass).map(s => s.id);
        if (!ids.length) continue;
        const res = await fetch(`${BASE}/api/students/reassign`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentIds: ids, newClass: targetName.trim().toUpperCase(), term, year }),
        });
        if (!res.ok) throw new Error("Failed");
      }
      onDone(`Merged ${sources.join(" + ")} → ${targetName.trim().toUpperCase()}`, affectedStudents.length);
    } catch {
      setError("Something went wrong. Please try again.");
    }
    setSaving(false);
  };

  return (
    <Overlay onClose={() => { if (!saving) onClose(); }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 17, fontWeight: 800, color: "#1a3a5c" }}>🔗 Merge Classes</div>
          <div style={{ fontSize: 12, color: "#6b7e96", marginTop: 3 }}>Term {term} · {year} — Combine streamed classes into one</div>
        </div>
        <button onClick={onClose} disabled={saving} style={closeBtn}>✕</button>
      </div>

      {/* How it works */}
      <div style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 8, padding: "10px 14px", marginBottom: 20, fontSize: 12, color: "#92400e" }}>
        <strong>Example:</strong> Select <em>P.6A</em> and <em>P.6B</em> as sources, enter <em>P.6</em> as the merged name.
        All students will be moved to <em>P.6</em> and the change will be logged to their history.
      </div>

      {/* Step 1 — pick source classes */}
      <div style={{ marginBottom: 20 }}>
        <label style={lbl}>Step 1 — Select classes to merge *</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {classes.map(c => (
            <button key={c} onClick={() => toggleSource(c)}
              style={{ padding: "7px 14px", background: sources.includes(c) ? "#1a3a5c" : "#f0f4f8", color: sources.includes(c) ? "#fff" : "#1a3a5c", border: `1.5px solid ${sources.includes(c) ? "#1a3a5c" : "#d1dbe8"}`, borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
              {c}
              {sources.includes(c) && <span style={{ marginLeft: 6, opacity: 0.7 }}>✓</span>}
            </button>
          ))}
        </div>
        {sources.length >= 2 && (
          <div style={{ marginTop: 10, fontSize: 12, color: "#6b7e96" }}>
            {affectedStudents.length} student{affectedStudents.length !== 1 ? "s" : ""} will be moved ({sources.map(s => { const n = students.filter(x => x.class === s).length; return `${s}: ${n}`; }).join(", ")})
          </div>
        )}
      </div>

      {/* Step 2 — merged class name */}
      <div style={{ marginBottom: 20 }}>
        <label style={lbl}>Step 2 — Merged class name *</label>
        <input value={targetName} onChange={e => setTargetName(e.target.value)}
          placeholder="e.g. P.6, P.7, P.4"
          style={inp} />
      </div>

      {/* Preview arrow */}
      {sources.length >= 1 && targetName.trim() && (
        <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 8, padding: "10px 14px", marginBottom: 16, fontSize: 13, color: "#166534", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {sources.map((s, i) => (
            <React.Fragment key={s}>
              <span style={{ background: "#dcfce7", borderRadius: 6, padding: "2px 10px", fontWeight: 700 }}>{s}</span>
              {i < sources.length - 1 && <span style={{ color: "#aab4c0" }}>+</span>}
            </React.Fragment>
          ))}
          <span style={{ color: "#aab4c0", margin: "0 4px" }}>→</span>
          <span style={{ background: "#166534", color: "#fff", borderRadius: 6, padding: "2px 10px", fontWeight: 700 }}>{targetName.trim().toUpperCase()}</span>
        </div>
      )}

      {error && <div style={{ color: "#991b1b", fontSize: 13, marginBottom: 12 }}>⚠️ {error}</div>}

      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={handleSave} disabled={saving || sources.length < 2 || !targetName.trim()}
          style={{ ...btnPrimary, opacity: (saving || sources.length < 2 || !targetName.trim()) ? 0.6 : 1, cursor: (saving || sources.length < 2 || !targetName.trim()) ? "not-allowed" : "pointer", display: "flex", alignItems: "center", gap: 8 }}>
          {saving ? <><Spinner />Merging…</> : "🔗 Confirm Merge"}
        </button>
        <button onClick={onClose} disabled={saving} style={btnOutline}>Cancel</button>
      </div>
    </Overlay>
  );
}

// ── SPLIT MODAL ────────────────────────────────────────────
// Divide P.7 → P.7A + P.7B (drag-assign students to streams)
function SplitModal({ classes, students, term, year, onClose, onDone }) {
  const [sourceClass, setSourceClass] = useState("");
  const [streams,     setStreams]      = useState(["", ""]);   // stream names
  const [assignments, setAssignments] = useState({});          // studentId → streamIndex
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState("");

  const sourceStudents = students.filter(s => s.class === sourceClass);

  const addStream = () => setStreams(prev => [...prev, ""]);
  const removeStream = (i) => {
    if (streams.length <= 2) return;
    setStreams(prev => prev.filter((_, idx) => idx !== i));
    setAssignments(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(id => { if (next[id] === i) delete next[id]; else if (next[id] > i) next[id]--; });
      return next;
    });
  };
  const setStreamName = (i, val) => setStreams(prev => prev.map((s, idx) => idx === i ? val : s));
  const assignStudent = (studentId, streamIdx) => {
    setAssignments(prev => ({ ...prev, [studentId]: streamIdx }));
  };
  const assignAll = (streamIdx) => {
    const next = {};
    sourceStudents.forEach(s => { next[s.id] = streamIdx; });
    setAssignments(next);
  };
  const autoDistribute = () => {
    const next = {};
    sourceStudents.forEach((s, i) => { next[s.id] = i % streams.length; });
    setAssignments(next);
  };

  const unassigned = sourceStudents.filter(s => assignments[s.id] === undefined);
  const streamValid = streams.every(s => s.trim()) && new Set(streams.map(s => s.trim().toUpperCase())).size === streams.length;

  const handleSave = async () => {
    if (!sourceClass)   { setError("Select a class to split."); return; }
    if (!streamValid)   { setError("All stream names must be filled in and unique."); return; }
    if (unassigned.length > 0) { setError(`${unassigned.length} student${unassigned.length !== 1 ? "s" : ""} not assigned to a stream.`); return; }
    setSaving(true); setError("");
    try {
      for (let i = 0; i < streams.length; i++) {
        const ids = sourceStudents.filter(s => assignments[s.id] === i).map(s => s.id);
        if (!ids.length) continue;
        const res = await fetch(`${BASE}/api/students/reassign`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentIds: ids, newClass: streams[i].trim().toUpperCase(), term, year }),
        });
        if (!res.ok) throw new Error("Failed");
      }
      onDone(`Split ${sourceClass} → ${streams.map(s => s.trim().toUpperCase()).join(", ")}`, sourceStudents.length);
    } catch {
      setError("Something went wrong. Please try again.");
    }
    setSaving(false);
  };

  return (
    <Overlay onClose={() => { if (!saving) onClose(); }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 17, fontWeight: 800, color: "#1a3a5c" }}>✂️ Split Class into Streams</div>
          <div style={{ fontSize: 12, color: "#6b7e96", marginTop: 3 }}>Term {term} · {year} — Divide one class into multiple streams</div>
        </div>
        <button onClick={onClose} disabled={saving} style={closeBtn}>✕</button>
      </div>

      <div style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 8, padding: "10px 14px", marginBottom: 20, fontSize: 12, color: "#92400e" }}>
        <strong>Example:</strong> Select <em>P.7</em>, name the streams <em>P.7A</em> and <em>P.7B</em>, then assign each student to a stream.
      </div>

      {/* Step 1 — source class */}
      <div style={{ marginBottom: 20 }}>
        <label style={lbl}>Step 1 — Class to split *</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {classes.map(c => (
            <button key={c} onClick={() => { setSourceClass(c); setAssignments({}); }}
              style={{ padding: "7px 14px", background: sourceClass === c ? "#1a3a5c" : "#f0f4f8", color: sourceClass === c ? "#fff" : "#1a3a5c", border: `1.5px solid ${sourceClass === c ? "#1a3a5c" : "#d1dbe8"}`, borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
              {c}
            </button>
          ))}
        </div>
        {sourceClass && <div style={{ marginTop: 8, fontSize: 12, color: "#6b7e96" }}>{sourceStudents.length} student{sourceStudents.length !== 1 ? "s" : ""} in {sourceClass}</div>}
      </div>

      {/* Step 2 — stream names */}
      <div style={{ marginBottom: 20 }}>
        <label style={lbl}>Step 2 — Name the streams *</label>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {streams.map((s, i) => (
            <div key={i} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <div style={{ width: 24, height: 24, borderRadius: "50%", background: streamColors[i % streamColors.length].bg, color: streamColors[i % streamColors.length].txt, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, flexShrink: 0 }}>
                {String.fromCharCode(65 + i)}
              </div>
              <input value={s} onChange={e => setStreamName(i, e.target.value)}
                placeholder={`Stream ${String.fromCharCode(65 + i)} name, e.g. ${sourceClass || "P.7"}${String.fromCharCode(65 + i)}`}
                style={{ ...inp, flex: 1 }} />
              {streams.length > 2 && (
                <button onClick={() => removeStream(i)} style={{ padding: "6px 10px", background: "#fee2e2", color: "#991b1b", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 700 }}>✕</button>
              )}
            </div>
          ))}
        </div>
        <button onClick={addStream} style={{ marginTop: 8, padding: "6px 14px", background: "#f0f4f8", color: "#2563a8", border: "1.5px solid #bfdbfe", borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
          + Add another stream
        </button>
      </div>

      {/* Step 3 — assign students */}
      {sourceClass && sourceStudents.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <label style={{ ...lbl, marginBottom: 0 }}>Step 3 — Assign students to streams *</label>
            <div style={{ display: "flex", gap: 6 }}>
              <button onClick={autoDistribute} style={{ padding: "4px 10px", background: "#eff6ff", color: "#2563a8", border: "1px solid #bfdbfe", borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
                ⚡ Auto-distribute
              </button>
            </div>
          </div>

          {unassigned.length > 0 && (
            <div style={{ background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: 6, padding: "6px 12px", marginBottom: 10, fontSize: 12, color: "#c2410c" }}>
              {unassigned.length} student{unassigned.length !== 1 ? "s" : ""} not yet assigned
            </div>
          )}

          <div style={{ border: "1px solid #e8eef4", borderRadius: 10, overflow: "hidden", maxHeight: 320, overflowY: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#f8fafd" }}>
                  <th style={{ padding: "8px 14px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#6b7e96", textTransform: "uppercase", letterSpacing: "0.5px" }}>Student</th>
                  {streams.map((s, i) => (
                    <th key={i} style={{ padding: "8px 10px", textAlign: "center", fontSize: 11, fontWeight: 700, color: streamColors[i % streamColors.length].txt }}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                        <span>{s.trim().toUpperCase() || `Stream ${String.fromCharCode(65 + i)}`}</span>
                        <button onClick={() => assignAll(i)} style={{ fontSize: 9, padding: "1px 6px", background: streamColors[i % streamColors.length].bg, color: streamColors[i % streamColors.length].txt, border: "none", borderRadius: 4, cursor: "pointer", fontWeight: 700 }}>All →</button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sourceStudents.map((s, ri) => (
                  <tr key={s.id} style={{ background: ri % 2 === 0 ? "#fff" : "#fafbfd", borderBottom: "1px solid #f0f4f8" }}>
                    <td style={{ padding: "8px 14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <Avatar name={s.name} />
                        <div>
                          <div style={{ fontWeight: 600, color: "#1a3a5c", fontSize: 12 }}>{s.name}</div>
                          {s.studentId && <div style={{ fontSize: 10, color: "#aab4c0" }}>{s.studentId}</div>}
                        </div>
                      </div>
                    </td>
                    {streams.map((_, i) => (
                      <td key={i} style={{ padding: "8px 10px", textAlign: "center" }}>
                        <input type="radio"
                          name={`student-${s.id}`}
                          checked={assignments[s.id] === i}
                          onChange={() => assignStudent(s.id, i)}
                          style={{ accentColor: streamColors[i % streamColors.length].accent, width: 16, height: 16, cursor: "pointer" }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Stream count summary */}
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            {streams.map((s, i) => {
              const count = sourceStudents.filter(st => assignments[st.id] === i).length;
              return (
                <div key={i} style={{ background: streamColors[i % streamColors.length].bg, borderRadius: 8, padding: "4px 12px", fontSize: 12, fontWeight: 700, color: streamColors[i % streamColors.length].txt }}>
                  {s.trim().toUpperCase() || `Stream ${String.fromCharCode(65 + i)}`}: {count} students
                </div>
              );
            })}
          </div>
        </div>
      )}

      {error && <div style={{ color: "#991b1b", fontSize: 13, marginBottom: 12 }}>⚠️ {error}</div>}

      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={handleSave} disabled={saving || !sourceClass || !streamValid}
          style={{ ...btnPrimary, opacity: (saving || !sourceClass || !streamValid) ? 0.6 : 1, cursor: (saving || !sourceClass || !streamValid) ? "not-allowed" : "pointer", display: "flex", alignItems: "center", gap: 8 }}>
          {saving ? <><Spinner />Splitting…</> : "✂️ Confirm Split"}
        </button>
        <button onClick={onClose} disabled={saving} style={btnOutline}>Cancel</button>
      </div>
    </Overlay>
  );
}

const streamColors = [
  { bg: "#dbeafe", txt: "#1e40af", accent: "#2563a8" },
  { bg: "#dcfce7", txt: "#166534", accent: "#16a34a" },
  { bg: "#fce7f3", txt: "#9d174d", accent: "#db2777" },
  { bg: "#fef3c7", txt: "#92400e", accent: "#d97706" },
  { bg: "#ede9fe", txt: "#6b21a8", accent: "#9333ea" },
];

// ── REASSIGN MODAL (move selected) ─────────────────────────
function ReassignModal({ selected, students, classes, term, year, onClose, onDone }) {
  const [targetClass, setTargetClass] = useState("");
  const [customClass, setCustomClass] = useState("");
  const [saving, setSaving]           = useState(false);
  const [error,  setError]            = useState("");

  const finalClass = targetClass === "__custom__" ? customClass.trim().toUpperCase() : targetClass;
  const selectedStudents = students.filter(s => selected.has(s.id));

  const handleSave = async () => {
    if (!finalClass) { setError("Please select or enter a class."); return; }
    setSaving(true); setError("");
    try {
      const res = await fetch(`${BASE}/api/students/reassign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentIds: [...selected], newClass: finalClass, term, year }),
      });
      if (!res.ok) throw new Error("Request failed");
      onDone(finalClass, selectedStudents.length);
    } catch {
      setError("Something went wrong. Please try again.");
    }
    setSaving(false);
  };

  return (
    <Overlay onClose={() => { if (!saving) onClose(); }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 17, fontWeight: 800, color: "#1a3a5c" }}>🔀 Move Students to New Class</div>
          <div style={{ fontSize: 12, color: "#6b7e96", marginTop: 3 }}>Term {term} · {year} · {selectedStudents.length} student{selectedStudents.length !== 1 ? "s" : ""} selected</div>
        </div>
        <button onClick={onClose} disabled={saving} style={closeBtn}>✕</button>
      </div>

      <div style={{ background: "#f8fafd", border: "1px solid #d1dbe8", borderRadius: 10, padding: "10px 14px", marginBottom: 20, maxHeight: 160, overflowY: "auto" }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: "#6b7e96", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 8 }}>Students being moved</div>
        {selectedStudents.map(s => (
          <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0", borderBottom: "1px solid #f0f4f8" }}>
            <Avatar name={s.name} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#1a3a5c" }}>{s.name}</div>
              <div style={{ fontSize: 10, color: "#aab4c0" }}>Currently in {s.class}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ marginBottom: 16 }}>
        <label style={lbl}>Move to class *</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
          {classes.map(c => (
            <button key={c} onClick={() => { setTargetClass(c); setCustomClass(""); }}
              style={{ padding: "7px 14px", background: targetClass === c ? "#1a3a5c" : "#f0f4f8", color: targetClass === c ? "#fff" : "#1a3a5c", border: `1.5px solid ${targetClass === c ? "#1a3a5c" : "#d1dbe8"}`, borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
              {c}
            </button>
          ))}
          <button onClick={() => setTargetClass("__custom__")}
            style={{ padding: "7px 14px", background: targetClass === "__custom__" ? "#2563a8" : "#f0f4f8", color: targetClass === "__custom__" ? "#fff" : "#2563a8", border: `1.5px solid ${targetClass === "__custom__" ? "#2563a8" : "#bfdbfe"}`, borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
            + New class name
          </button>
        </div>
        {targetClass === "__custom__" && (
          <input value={customClass} onChange={e => setCustomClass(e.target.value)} placeholder="e.g. P.6, P.7A, P.7B" style={{ ...inp, marginTop: 8 }} autoFocus />
        )}
      </div>

      {finalClass && (
        <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 8, padding: "9px 14px", marginBottom: 16, fontSize: 13, color: "#1e40af" }}>
          📌 {selectedStudents.length} student{selectedStudents.length !== 1 ? "s" : ""} will be moved to <strong>{finalClass}</strong>.
        </div>
      )}

      {error && <div style={{ color: "#991b1b", fontSize: 13, marginBottom: 12 }}>⚠️ {error}</div>}

      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={handleSave} disabled={saving || !finalClass}
          style={{ ...btnPrimary, opacity: (!finalClass || saving) ? 0.6 : 1, cursor: (!finalClass || saving) ? "not-allowed" : "pointer", display: "flex", alignItems: "center", gap: 8 }}>
          {saving ? <><Spinner />Moving…</> : "✅ Confirm Move"}
        </button>
        <button onClick={onClose} disabled={saving} style={btnOutline}>Cancel</button>
      </div>
    </Overlay>
  );
}

// ── HISTORY MODAL ──────────────────────────────────────────
function HistoryModal({ student, onClose }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${BASE}/api/students/${student.id}/class-history`)
      .then(r => r.json())
      .then(d => { setHistory(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [student.id]);

  return (
    <Overlay onClose={onClose}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 800, color: "#1a3a5c" }}>📋 Class History</div>
          <div style={{ fontSize: 12, color: "#6b7e96", marginTop: 2 }}>{student.name}</div>
        </div>
        <button onClick={onClose} style={closeBtn}>✕</button>
      </div>

      <div style={{ background: "#f8fafd", border: "1px solid #d1dbe8", borderRadius: 8, padding: "8px 14px", marginBottom: 16, fontSize: 13 }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: "#6b7e96", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 4 }}>Current class</div>
        <div style={{ fontWeight: 800, color: "#1a3a5c", fontSize: 15 }}>{student.class}</div>
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: 24, color: "#6b7e96" }}>Loading history…</div>
      ) : history.length === 0 ? (
        <div style={{ textAlign: "center", padding: 24, color: "#aab4c0", fontSize: 13 }}>
          <div style={{ fontSize: 28, marginBottom: 8 }}>📭</div>No class changes recorded yet.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {history.map((h, i) => (
            <div key={h.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", background: i % 2 === 0 ? "#fff" : "#f8fafd", border: "1px solid #e8eef4", borderRadius: 8 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#1a3a5c" }}>
                  <span style={{ color: "#991b1b" }}>{h.old_class}</span>
                  <span style={{ color: "#aab4c0", margin: "0 8px" }}>→</span>
                  <span style={{ color: "#166534" }}>{h.new_class}</span>
                </div>
                <div style={{ fontSize: 11, color: "#aab4c0", marginTop: 2 }}>Term {h.term} · {h.year}</div>
              </div>
              <div style={{ fontSize: 10, color: "#aab4c0" }}>{new Date(h.recorded_at).toLocaleDateString()}</div>
            </div>
          ))}
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <button onClick={onClose} style={btnOutline}>Close</button>
      </div>
    </Overlay>
  );
}

// ── MAIN ──────────────────────────────────────────────────
export default function ClassManager() {
  const [students,       setStudents]       = useState([]);
  const [classes,        setClasses]        = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [term,           setTerm]           = useState(1);
  const [year,           setYear]           = useState(CURRENT_YEAR);
  const [selected,       setSelected]       = useState(new Set());
  const [modal,          setModal]          = useState(null); // "reassign" | "merge" | "split"
  const [historyStudent, setHistoryStudent] = useState(null);
  const [toast,          setToast]          = useState(null);
  const [search,         setSearch]         = useState("");
  const [expandedClass,  setExpandedClass]  = useState("__all__");

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const load = async () => {
    setLoading(true);
    try {
      const res  = await fetch(`${BASE}/api/students`);
      const data = await res.json();
      const sorted = [...data].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
      setStudents(sorted);
      const cls = [...new Set(data.map(s => s.class).filter(Boolean))].sort();
      setClasses(cls);
    } catch {
      showToast("Failed to load students.", "error");
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const grouped = {};
  students.forEach(s => {
    if (!grouped[s.class]) grouped[s.class] = [];
    grouped[s.class].push(s);
  });

  const filteredClasses = classes.filter(c => {
    if (!search) return true;
    const q = search.toLowerCase();
    return c.toLowerCase().includes(q) || (grouped[c] || []).some(s => s.name.toLowerCase().includes(q));
  });

  const toggleStudent = (id) => setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleClass   = (cls) => {
    const ids = (grouped[cls] || []).map(s => s.id);
    const all = ids.every(id => selected.has(id));
    setSelected(prev => { const n = new Set(prev); all ? ids.forEach(id => n.delete(id)) : ids.forEach(id => n.add(id)); return n; });
  };
  const clearSelection = () => setSelected(new Set());

  const handleDone = (msg, count) => {
    setModal(null);
    clearSelection();
    showToast(`✅ ${msg} — ${count} student${count !== 1 ? "s" : ""} updated.`);
    load();
  };

  const selectedPerClass = {};
  students.filter(s => selected.has(s.id)).forEach(s => {
    selectedPerClass[s.class] = (selectedPerClass[s.class] || 0) + 1;
  });

  const isAllExpanded = expandedClass === "__all__";

  return (
    <div style={{ padding: 28, paddingBottom: selected.size > 0 ? 100 : 28 }}>
      {toast && <Toast msg={toast.msg} type={toast.type} />}

      {modal === "reassign" && (
        <ReassignModal selected={selected} students={students} classes={classes} term={term} year={year}
          onClose={() => setModal(null)}
          onDone={(cls, count) => handleDone(`${count} student${count !== 1 ? "s" : ""} moved to ${cls}`, count)} />
      )}
      {modal === "merge" && (
        <MergeModal classes={classes} students={students} term={term} year={year}
          onClose={() => setModal(null)}
          onDone={(msg, count) => handleDone(msg, count)} />
      )}
      {modal === "split" && (
        <SplitModal classes={classes} students={students} term={term} year={year}
          onClose={() => setModal(null)}
          onDone={(msg, count) => handleDone(msg, count)} />
      )}
      {historyStudent && (
        <HistoryModal student={historyStudent} onClose={() => setHistoryStudent(null)} />
      )}

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24, flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: "#1a3a5c", marginBottom: 4 }}>🏫 Class Manager</h1>
          <p style={{ fontSize: 13, color: "#6b7e96", margin: 0 }}>Manage class streams — combine or split classes between terms. All changes are logged to history.</p>
        </div>

        {/* Merge / Split action buttons */}
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={() => setModal("merge")}
            style={{ padding: "9px 18px", background: "#f0fdf4", color: "#166534", border: "1.5px solid #bbf7d0", borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 7 }}
            onMouseEnter={e => e.currentTarget.style.background = "#dcfce7"}
            onMouseLeave={e => e.currentTarget.style.background = "#f0fdf4"}>
            🔗 Merge Classes
          </button>
          <button onClick={() => setModal("split")}
            style={{ padding: "9px 18px", background: "#fff7ed", color: "#c2410c", border: "1.5px solid #fed7aa", borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 7 }}
            onMouseEnter={e => e.currentTarget.style.background = "#ffedd5"}
            onMouseLeave={e => e.currentTarget.style.background = "#fff7ed"}>
            ✂️ Split into Streams
          </button>
        </div>
      </div>

      {/* Term / Year / Search */}
      <div style={{ display: "flex", gap: 16, alignItems: "center", background: "#fff", border: "1px solid #d1dbe8", borderRadius: 12, padding: "14px 20px", marginBottom: 20, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: "#6b7e96", textTransform: "uppercase", letterSpacing: "0.5px" }}>Term:</span>
          <div style={{ display: "flex", gap: 6 }}>
            {TERMS.map(t => (
              <button key={t} onClick={() => setTerm(t)}
                style={{ padding: "6px 16px", background: term === t ? "#1a3a5c" : "#f0f4f8", color: term === t ? "#fff" : "#1a3a5c", border: `1.5px solid ${term === t ? "#1a3a5c" : "#d1dbe8"}`, borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                T{t}
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: "#6b7e96", textTransform: "uppercase", letterSpacing: "0.5px" }}>Year:</span>
          <input type="number" value={year} onChange={e => setYear(parseInt(e.target.value))}
            style={{ width: 80, padding: "6px 10px", border: "1.5px solid #d1dbe8", borderRadius: 8, fontSize: 13, color: "#1a3a5c", fontWeight: 700 }} />
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
          <div style={{ position: "relative" }}>
            <span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", fontSize: 13, color: "#aab4c0" }}>🔍</span>
            <input placeholder="Search class or student…" value={search} onChange={e => setSearch(e.target.value)}
              style={{ ...inp, paddingLeft: 32, width: 220 }} />
          </div>
          <button onClick={() => setExpandedClass(isAllExpanded ? null : "__all__")}
            style={{ ...btnOutline, fontSize: 12, padding: "7px 14px" }}>
            {isAllExpanded ? "⊟ Collapse all" : "⊞ Expand all"}
          </button>
        </div>
      </div>

      {/* Info banner */}
      <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 8, padding: "10px 14px", marginBottom: 20, fontSize: 12, color: "#1e40af", display: "flex", alignItems: "flex-start", gap: 8 }}>
        <span style={{ fontSize: 15, flexShrink: 0 }}>💡</span>
        <span>
          Use <strong>Merge Classes</strong> to combine streamed classes (e.g. P.6A + P.6B → P.6), or <strong>Split into Streams</strong> to divide a class (e.g. P.7 → P.7A + P.7B).
          You can also manually select students below and use <strong>Move Selected</strong> for individual reassignments. All changes are logged.
        </span>
      </div>

      {/* Classes list */}
      {loading ? (
        <div style={{ textAlign: "center", padding: 60, color: "#6b7e96" }}>
          <div style={{ fontSize: 32, marginBottom: 10 }}>⏳</div>Loading students…
        </div>
      ) : filteredClasses.length === 0 ? (
        <div style={{ textAlign: "center", padding: 60, color: "#6b7e96" }}>
          <div style={{ fontSize: 32, marginBottom: 10 }}>🔍</div>No classes found.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {filteredClasses.map(cls => {
            const classStudents = (grouped[cls] || []).filter(s =>
              !search || s.name.toLowerCase().includes(search.toLowerCase()) || cls.toLowerCase().includes(search.toLowerCase())
            );
            const allSelected  = classStudents.length > 0 && classStudents.every(s => selected.has(s.id));
            const someSelected = classStudents.some(s => selected.has(s.id)) && !allSelected;
            const selCount     = selectedPerClass[cls] || 0;
            const isExpanded   = isAllExpanded || expandedClass === cls;

            return (
              <div key={cls} style={{ background: "#fff", border: `1.5px solid ${selCount > 0 ? "#93c5fd" : "#d1dbe8"}`, borderRadius: 12, overflow: "hidden", boxShadow: selCount > 0 ? "0 0 0 3px #eff6ff" : "0 2px 8px rgba(26,58,92,0.06)", transition: "all 0.15s" }}>
                <div onClick={() => setExpandedClass(isExpanded && expandedClass !== "__all__" ? null : cls)}
                  style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 18px", background: selCount > 0 ? "#eff6ff" : "#f8fafd", cursor: "pointer", borderBottom: isExpanded ? "1px solid #e8eef4" : "none", userSelect: "none" }}>
                  <input type="checkbox" checked={allSelected}
                    ref={el => { if (el) el.indeterminate = someSelected; }}
                    onChange={e => { e.stopPropagation(); toggleClass(cls); }}
                    onClick={e => e.stopPropagation()}
                    style={{ width: 15, height: 15, accentColor: "#2563a8", cursor: "pointer", flexShrink: 0 }} />
                  <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ width: 36, height: 36, borderRadius: 8, background: "#1a3a5c", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, color: "#fff", flexShrink: 0 }}>
                      {cls.replace(/[^A-Z0-9]/gi, "").slice(0, 3).toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 800, color: "#1a3a5c" }}>{cls}</div>
                      <div style={{ fontSize: 11, color: "#6b7e96" }}>{classStudents.length} student{classStudents.length !== 1 ? "s" : ""}</div>
                    </div>
                    {selCount > 0 && (
                      <span style={{ background: "#2563a8", color: "#fff", borderRadius: 20, fontSize: 11, fontWeight: 700, padding: "2px 10px" }}>{selCount} selected</span>
                    )}
                  </div>
                  <span style={{ fontSize: 12, color: "#aab4c0", transition: "transform 0.15s", transform: isExpanded ? "rotate(90deg)" : "rotate(0deg)", display: "inline-block" }}>▶</span>
                </div>

                {isExpanded && (
                  <div>
                    {classStudents.length === 0 ? (
                      <div style={{ padding: 20, textAlign: "center", color: "#aab4c0", fontSize: 13 }}>No students found.</div>
                    ) : (
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                        <tbody>
                          {classStudents.map((s, i) => {
                            const isSel = selected.has(s.id);
                            return (
                              <tr key={s.id}
                                style={{ background: isSel ? "#dbeafe" : i % 2 === 0 ? "#fff" : "#fafbfd", cursor: "pointer" }}
                                onClick={() => toggleStudent(s.id)}
                                onMouseEnter={e => { if (!isSel) e.currentTarget.style.background = "#f0f6ff"; }}
                                onMouseLeave={e => { if (!isSel) e.currentTarget.style.background = i % 2 === 0 ? "#fff" : "#fafbfd"; }}>
                                <td style={{ padding: "9px 18px", width: 40 }} onClick={e => e.stopPropagation()}>
                                  <input type="checkbox" checked={isSel} onChange={() => toggleStudent(s.id)}
                                    style={{ width: 14, height: 14, accentColor: "#2563a8", cursor: "pointer" }} />
                                </td>
                                <td style={{ padding: "9px 8px", width: 40 }}><Avatar name={s.name} /></td>
                                <td style={{ padding: "9px 14px" }}>
                                  <div style={{ fontWeight: 700, color: "#1a3a5c" }}>{s.name}</div>
                                  {s.studentId && <div style={{ fontSize: 10, color: "#aab4c0" }}>{s.studentId}</div>}
                                </td>
                                <td style={{ padding: "9px 14px", color: "#6b7e96", fontSize: 12 }}>{s.sex === "M" ? "Male" : s.sex === "F" ? "Female" : "—"}</td>
                                <td style={{ padding: "9px 18px", textAlign: "right" }} onClick={e => e.stopPropagation()}>
                                  <button onClick={() => setHistoryStudent(s)}
                                    style={{ padding: "4px 10px", background: "#f0f4f8", color: "#1a3a5c", border: "1px solid #d1dbe8", borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
                                    📋 History
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Floating action bar */}
      {selected.size > 0 && (
        <div style={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)", zIndex: 800, display: "flex", alignItems: "center", gap: 12, background: "#1a3a5c", borderRadius: 14, padding: "12px 18px", boxShadow: "0 8px 32px rgba(26,58,92,0.38)", animation: "slideUp 0.2s ease", whiteSpace: "nowrap" }}>
          <style>{`@keyframes slideUp { from { transform:translateX(-50%) translateY(20px); opacity:0; } to { transform:translateX(-50%) translateY(0); opacity:1; } }`}</style>
          <div style={{ background: "#2563a8", borderRadius: 8, padding: "4px 11px", fontSize: 13, fontWeight: 800, color: "#fff" }}>{selected.size}</div>
          <span style={{ color: "#cbd8e8", fontSize: 13, fontWeight: 600 }}>student{selected.size !== 1 ? "s" : ""} selected</span>
          <div style={{ width: 1, height: 22, background: "rgba(255,255,255,0.15)" }} />
          <button onClick={() => setModal("reassign")}
            style={{ padding: "8px 20px", background: "#e8a020", color: "#1a3a5c", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 800, cursor: "pointer" }}
            onMouseEnter={e => e.currentTarget.style.background = "#d4911a"}
            onMouseLeave={e => e.currentTarget.style.background = "#e8a020"}>
            🔀 Move Selected
          </button>
          <button onClick={clearSelection}
            style={{ padding: "8px 14px", background: "transparent", color: "#93b3cf", border: "1px solid rgba(255,255,255,0.2)", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer" }}
            onMouseEnter={e => { e.currentTarget.style.color = "#fff"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.5)"; }}
            onMouseLeave={e => { e.currentTarget.style.color = "#93b3cf"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.2)"; }}>
            ✕ Clear
          </button>
        </div>
      )}
    </div>
  );
}
import React, { useEffect, useState } from "react";
import { getSettings, updateSettings } from "../api";

// ── Default subject sets per class group ───────────────────
const CLASS_SUBJECT_PRESETS = {
  "nursery": {
    label: "Nursery (Baby, Middle, Top)",
    subjects: ["Numbers", "English", "Social Development", "Health Habits", "Reading", "Art", "Writing"],
  },
  "lower_primary": {
  label: "Lower Primary (P.1 – P.3)",
  subjects: ["English", "Maths", "R.E", "Literacy I", "Literacy II"],  // ← change this
},
  "upper_primary": {
    label: "Upper Primary (P.4 – P.7)",
    subjects: ["SST", "Maths", "English", "Science"],
  },
};

// ── Determine class group from class name ──────────────────
export function getSubjectsForClass(cls, settings) {
  if (!cls) return settings.subjects || [];

  const upper = (cls || "").toUpperCase().replace(/[-_\s]/g, "");

  // Nursery check
  if (["BABY", "MIDDLE", "TOP"].some(p => upper === p || upper.startsWith(p))) {
    return (settings.classSubjects?.nursery) || CLASS_SUBJECT_PRESETS.nursery.subjects;
  }

  // Lower primary: P1, P2, P3 (with or without stream letter e.g. P.1A)
const lowerMatch = upper.match(/^P[.\-]?([123])[A-Z]?$/);
if (lowerMatch) {
  return (settings.classSubjects?.lower_primary) || CLASS_SUBJECT_PRESETS.lower_primary.subjects;
}

// Upper primary: P4–P7 (with or without stream letter e.g. P.5A, P.6B)
const upperMatch = upper.match(/^P[.\-]?([4567])[A-Z]?$/);
if (upperMatch) {
  return (settings.classSubjects?.upper_primary) || CLASS_SUBJECT_PRESETS.upper_primary.subjects;
}


  // Fallback to global subjects
  return settings.subjects || [];
}

// ── Subject editor sub-component ──────────────────────────
function SubjectGroup({ groupKey, preset, subjects, onChange }) {
  const [text, setText] = useState((subjects || preset.subjects).join("\n"));


  const handleChange = (val) => {
    setText(val);
    onChange(groupKey, val.split("\n").map(s => s.trim()).filter(Boolean));
  };

  const reset = () => {
    setText(preset.subjects.join("\n"));
    onChange(groupKey, preset.subjects);
  };

  return (
    <div style={groupCard}>
      <div style={groupHeader}>
        <div>
          <div style={{ fontWeight: 700, color: "#1a3a5c", fontSize: 14 }}>{preset.label}</div>
          <div style={{ fontSize: 11, color: "#6b7e96", marginTop: 2 }}>
            {(subjects || preset.subjects).length} subjects
          </div>
        </div>
        <button onClick={reset} style={resetBtn} title="Reset to defaults">
          ↺ Reset
        </button>
      </div>
      <div style={{ padding: "0 16px 14px" }}>
        <textarea
          value={text}
          onChange={e => handleChange(e.target.value)}
          rows={Math.max(4, (subjects || preset.subjects).length + 1)}
          style={{ ...inp, resize: "vertical", fontFamily: "monospace", fontSize: 12 }}
          placeholder="One subject per line…"
        />
        <div style={{ marginTop: 6, display: "flex", flexWrap: "wrap", gap: 5 }}>
          {(subjects || preset.subjects).map(s => (
            <span key={s} style={subjectTag}>{s}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Main Settings Component ────────────────────────────────
export default function Settings() {
  const [form,        setForm]       = useState(null);
  const [saved,       setSaved]      = useState(false);
  const [activeTab,   setActiveTab]  = useState("school");

  useEffect(() => { getSettings().then(setForm); }, []);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const setClassSubject = (groupKey, subjects) => {
    setForm(f => ({
      ...f,
      classSubjects: { ...(f.classSubjects || {}), [groupKey]: subjects },
    }));
  };

  const save = async () => {
    await updateSettings(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  if (!form) return <div style={{ padding: 28, color: "#6b7e96" }}>Loading…</div>;

  const FIELDS = [
    ["School Name",     "schoolName"],
    ["Address",         "address"],
    ["Tel / P.O Box",   "tel"],
    ["Academic Year",   "year"],
    ["Motto",           "motto"],
    ["Next Term Starts","termStart"],
    ["Next Term Ends",  "termEnd"],
  ];

  return (
    <div style={{ padding: 28 }}>
      <h1 style={{ fontSize: 20, fontWeight: 800, color: "#1a3a5c", marginBottom: 6 }}>Settings</h1>
      <p style={{ fontSize: 13, color: "#6b7e96", marginBottom: 20 }}>
        Configure school information and subjects per class group.
      </p>

      {saved && (
        <div style={{ background: "#dcfce7", color: "#166534", border: "1px solid #bbf7d0", borderRadius: 8, padding: "10px 16px", marginBottom: 16, fontSize: 13 }}>
          ✅ Settings saved successfully!
        </div>
      )}

      {/* Tab bar */}
      <div style={{ display: "flex", borderBottom: "2px solid #d1dbe8", marginBottom: 24 }}>
        {[
          ["school",   "🏫 School Info"],
          ["subjects", "📚 Subjects by Class"],
          ["global",   "🌐 Global Subjects"],
        ].map(([key, label]) => (
          <button key={key} onClick={() => setActiveTab(key)} style={{
            padding: "10px 22px", fontSize: 13, fontWeight: 600, border: "none",
            background: "transparent", cursor: "pointer",
            color: activeTab === key ? "#2563a8" : "#6b7e96",
            borderBottom: activeTab === key ? "2px solid #2563a8" : "2px solid transparent",
            marginBottom: -2,
          }}>
            {label}
          </button>
        ))}
      </div>

      {/* ── School Info Tab ── */}
      {activeTab === "school" && (
        <div style={{ background: "#fff", borderRadius: 10, border: "1px solid #d1dbe8", boxShadow: "0 2px 12px rgba(26,58,92,0.10)", padding: 24, maxWidth: 660 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
            {FIELDS.map(([label, key]) => (
              <div key={key}>
                <label style={lbl}>{label}</label>
                <input value={form[key] || ""} onChange={e => set(key, e.target.value)} style={inp} />
              </div>
            ))}
           <div>
  <label style={lbl}>Term (Report Label)</label>
  <select value={form.term || "THREE"} onChange={e => set("term", e.target.value)} style={inp}>
    {["ONE", "TWO", "THREE"].map(t => <option key={t}>{t}</option>)}
  </select>
</div>
<div>
  <label style={lbl}>Current Term (for Mark Entry)</label>
  <select value={form.currentTerm || "T1"} onChange={e => set("currentTerm", e.target.value)} style={inp}>
    {["T1", "T2", "T3"].map(t => <option key={t}>{t}</option>)}
  </select>
</div>
          </div>
          <button onClick={save} style={saveBtn}>💾 Save Settings</button>
        </div>
      )}

      {/* ── Per-Class Subjects Tab ── */}
      {activeTab === "subjects" && (
        <div>
          <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 8, padding: "12px 16px", marginBottom: 20, fontSize: 13, color: "#1e40af" }}>
            <strong>📋 How this works:</strong> When printing a report card, the system automatically picks the right subjects based on the student's class.
            <ul style={{ margin: "8px 0 0 18px", lineHeight: 1.7 }}>
              <li><strong>Nursery</strong> — matches: Baby, Middle, Top</li>
              <li><strong>Lower Primary</strong> — matches: P.1, P.2, P.3</li>
              <li><strong>Upper Primary</strong> — matches: P.4, P.5, P.6, P.7</li>
            </ul>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 16, marginBottom: 24 }}>
            {Object.entries(CLASS_SUBJECT_PRESETS).map(([key, preset]) => (
              <SubjectGroup
                key={key}
                groupKey={key}
                preset={preset}
                subjects={form.classSubjects?.[key]}
                onChange={setClassSubject}
              />
            ))}
          </div>

          {/* Preview section */}
          <div style={{ background: "#fff", borderRadius: 10, border: "1px solid #d1dbe8", padding: 20, marginBottom: 24 }}>
            <div style={{ fontWeight: 700, color: "#1a3a5c", fontSize: 14, marginBottom: 14 }}>🔍 Preview — Subjects by Class</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 }}>
              {[
                ["Baby / Middle / Top", "nursery"],
                ["P.1", "lower_primary"],
                ["P.2", "lower_primary"],
                ["P.3", "lower_primary"],
                ["P.4", "upper_primary"],
                ["P.5", "upper_primary"],
                ["P.6", "upper_primary"],
                ["P.7", "upper_primary"],
              ].map(([cls, groupKey]) => {
                const subjects = form.classSubjects?.[groupKey] || CLASS_SUBJECT_PRESETS[groupKey].subjects;
                return (
                  <div key={cls} style={{ background: "#f8fafd", border: "1px solid #d1dbe8", borderRadius: 8, padding: "10px 12px" }}>
                    <div style={{ fontWeight: 700, color: "#1a3a5c", fontSize: 13, marginBottom: 6 }}>{cls}</div>
                    {subjects.map(s => (
                      <div key={s} style={{ fontSize: 12, color: "#6b7e96", padding: "2px 0", borderBottom: "1px solid #f0f4f8" }}>{s}</div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>

          <button onClick={save} style={saveBtn}>💾 Save Subject Settings</button>
        </div>
      )}

      {/* ── Global Subjects Tab (fallback) ── */}
      {activeTab === "global" && (
        <div style={{ background: "#fff", borderRadius: 10, border: "1px solid #d1dbe8", boxShadow: "0 2px 12px rgba(26,58,92,0.10)", padding: 24, maxWidth: 480 }}>
          <div style={{ background: "#fef3c7", border: "1px solid #fde68a", borderRadius: 8, padding: "10px 14px", marginBottom: 16, fontSize: 12, color: "#92400e" }}>
            ⚠️ These are <strong>fallback subjects</strong> — used only if a student's class doesn't match Nursery, Lower or Upper Primary patterns.
          </div>
          <label style={lbl}>Subjects — one per line</label>
          <textarea
            value={(form.subjects || []).join("\n")}
            onChange={e => set("subjects", e.target.value.split("\n").map(s => s.trim()).filter(Boolean))}
            rows={12}
            style={{ ...inp, resize: "vertical" }}
          />
          <div style={{ marginTop: 16 }}>
            <button onClick={save} style={saveBtn}>💾 Save Global Subjects</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Styles ─────────────────────────────────────────────────
const lbl = {
  display: "block", fontSize: 11, fontWeight: 700, color: "#6b7e96",
  marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.5px",
};
const inp = {
  width: "100%", padding: "9px 12px", border: "1.5px solid #d1dbe8",
  borderRadius: 7, fontSize: 13, color: "#1a2535", background: "#fff",
  boxSizing: "border-box",
};
const saveBtn = {
  padding: "10px 24px", background: "#2563a8", color: "#fff",
  border: "none", borderRadius: 7, fontSize: 13, fontWeight: 600, cursor: "pointer",
};
const groupCard = {
  background: "#fff", borderRadius: 10, border: "1px solid #d1dbe8",
  boxShadow: "0 2px 8px rgba(26,58,92,0.07)", overflow: "hidden",
};
const groupHeader = {
  padding: "14px 16px", borderBottom: "1px solid #d1dbe8",
  background: "#f8fafd", display: "flex", justifyContent: "space-between", alignItems: "center",
};
const resetBtn = {
  padding: "5px 12px", background: "transparent", border: "1px solid #d1dbe8",
  borderRadius: 6, fontSize: 11, fontWeight: 600, color: "#6b7e96", cursor: "pointer",
};
const subjectTag = {
  background: "#eff6ff", color: "#2563a8", border: "1px solid #bfdbfe",
  borderRadius: 20, fontSize: 11, padding: "2px 9px", fontWeight: 600,
};
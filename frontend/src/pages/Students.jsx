import React, { useEffect, useState, useRef } from "react";
import { getStudents, deleteStudent, createStudent, updateStudent } from "../api";

const BASE = import.meta.env.VITE_API_URL || "http://localhost:4000";

const DIV_BG  = { "1":"#dcfce7","2":"#dbeafe","3":"#fef3c7","4":"#fce7f3","X":"#fee2e2" };
const DIV_TXT = { "1":"#166534","2":"#1e40af","3":"#92400e","4":"#9d174d","X":"#991b1b" };
const DIV_BAR = { "1":"#16a34a","2":"#2563eb","3":"#d97706","4":"#db2777","X":"#dc2626" };

// ── Helpers ────────────────────────────────────────────────
function Avatar({ student }) {
  if (student.photoUrl) {
    return (
      <img
        src={student.photoUrl}
        alt={student.name}
        style={{ width: 40, height: 48, objectFit: "cover", borderRadius: 6, border: "1.5px solid #d1dbe8", display: "block" }}
      />
    );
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

// ── View Marks Modal ───────────────────────────────────────
function ViewModal({ student, onClose, onEdit }) {
  const marks    = student.marks || {};
  const subjects = Object.keys(marks).filter(k => marks[k]?.botMk || marks[k]?.mtMk || marks[k]?.eotMk);

  return (
    <Overlay onClose={onClose}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <Avatar student={student} />
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#1a3a5c" }}>{student.name}</div>
            <div style={{ fontSize: 12, color: "#6b7e96", marginTop: 2 }}>
              {student.class} &nbsp;·&nbsp; {student.sex === "M" ? "Male" : "Female"} &nbsp;·&nbsp; {student.house || "No house"} &nbsp;·&nbsp; ID: {student.studentId || "—"}
            </div>
            <div style={{ marginTop: 6, display: "flex", gap: 8, flexWrap: "wrap" }}>
              <DivBadge div={student._calc?.division} />
              {student._calc?.average && <span style={{ fontSize: 12, color: "#6b7e96" }}>Avg: <strong style={{ color: "#1a3a5c" }}>{student._calc.average}</strong></span>}
              {student._calc?.position && <span style={{ fontSize: 12, color: "#6b7e96" }}>Position: <strong style={{ color: "#1a3a5c" }}>{student._calc.position} / {student._calc.outOf}</strong></span>}
            </div>
          </div>
        </div>
        <button onClick={onClose} style={closeBtn}>✕</button>
      </div>

      {subjects.length === 0 ? (
        <div style={{ padding: "32px 0", textAlign: "center", color: "#6b7e96", fontSize: 14 }}>
          No marks recorded yet.
          <br /><br />
          <button onClick={onEdit} style={btnPrimary}>✏️ Enter Marks Now</button>
        </div>
      ) : (
        <>
          <div style={{ overflowX: "auto", marginBottom: 20 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#f0f4f8" }}>
                  {["Subject","BOT","MT","EOT","Comment","Initials"].map(h => (
                    <th key={h} style={th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {subjects.map((subj, i) => {
                  const m = marks[subj] || {};
                  return (
                    <tr key={subj} style={{ background: i % 2 === 0 ? "#fff" : "#fafbfd" }}>
                      <td style={{ ...td, fontWeight: 700, color: "#1a3a5c" }}>{subj}</td>
                      <td style={{ ...td, textAlign: "center" }}>{m.botMk || "—"}</td>
                      <td style={{ ...td, textAlign: "center" }}>{m.mtMk  || "—"}</td>
                      <td style={{ ...td, textAlign: "center", fontWeight: 700, color: m.eotMk ? "#1a3a5c" : "#aab4c0" }}>{m.eotMk || "—"}</td>
                      <td style={{ ...td, fontSize: 12, color: "#6b7e96" }}>{m.comment || "—"}</td>
                      <td style={{ ...td, textAlign: "center", fontSize: 12 }}>{m.initials || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Summary row */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10, marginBottom: 16 }}>
            {[
              { label: "Class Teacher says", value: student.ctComment || "—" },
              { label: "Head Teacher says",  value: student.htComment || "—" },
              { label: "Conduct report",     value: student.conduct?.punctuality || "—" },
            ].map(({ label, value }) => (
              <div key={label} style={{ background: "#f8fafd", border: "1px solid #d1dbe8", borderRadius: 8, padding: "12px 14px" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#6b7e96", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: 5 }}>{label}</div>
                <div style={{ fontSize: 13, color: "#1a3a5c", fontStyle: "italic" }}>{value}</div>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={onEdit} style={btnPrimary}>✏️ Edit Marks</button>
            <button onClick={onClose} style={btnOutline}>Close</button>
          </div>
        </>
      )}
    </Overlay>
  );
}

// ── Edit Marks Modal ───────────────────────────────────────
function EditModal({ student, subjects, saving, onSave, onClose, onChange, onExtra, onConduct }) {
  return (
    <Overlay onClose={onClose} wide>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <Avatar student={student} />
          <div>
            <div style={{ fontSize: 17, fontWeight: 800, color: "#1a3a5c" }}>✏️ Enter Marks — {student.name}</div>
            <div style={{ fontSize: 12, color: "#6b7e96", marginTop: 2 }}>{student.class} · {student.sex} · ID: {student.studentId || "—"}</div>
          </div>
        </div>
        <button onClick={onClose} style={closeBtn}>✕</button>
      </div>

      <div style={{ marginBottom: 16, maxWidth: 320 }}>
        <label style={lbl}>Student ID / SchPay Number</label>
        <input value={student.studentId || ""} onChange={e => onExtra("studentId", e.target.value)} style={inp} placeholder="e.g. 1009022454" />
      </div>

      <div style={{ overflowX: "auto", marginBottom: 20 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ background: "#f0f4f8" }}>
              {["Subject","BOT Mark","MT Mark","EOT Mark","Comment","Initials"].map(h => (
                <th key={h} style={th}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {subjects.map((subj, i) => (
              <tr key={subj} style={{ background: i % 2 === 0 ? "#fff" : "#fafbfd" }}>
                <td style={{ ...td, fontWeight: 700, color: "#1a3a5c", minWidth: 150 }}>{subj}</td>
                {["botMk","mtMk","eotMk"].map(key => (
                  <td key={key} style={td}>
                    <input
                      type="number" min="0" max="100"
                      value={student.marks?.[subj]?.[key] ?? ""}
                      onChange={e => onChange(subj, key, e.target.value)}
                      style={{ width: 72, padding: "6px 8px", border: "1.5px solid #d1dbe8", borderRadius: 6, fontSize: 13, textAlign: "center" }}
                      placeholder="0–100"
                    />
                  </td>
                ))}
                <td style={td}>
                  <select
                    value={student.marks?.[subj]?.comment ?? ""}
                    onChange={e => onChange(subj, "comment", e.target.value)}
                    style={{ padding: "6px 8px", border: "1.5px solid #d1dbe8", borderRadius: 6, fontSize: 12, minWidth: 100 }}
                  >
                    <option value="">—</option>
                    {["Excellent","V.Good","Good","Tried","Fair","Poor"].map(c => <option key={c}>{c}</option>)}
                  </select>
                </td>
                <td style={td}>
                  <input
                    value={student.marks?.[subj]?.initials ?? ""}
                    onChange={e => onChange(subj, "initials", e.target.value)}
                    style={{ width: 60, padding: "6px 8px", border: "1.5px solid #d1dbe8", borderRadius: 6, fontSize: 13, textAlign: "center" }}
                    placeholder="e.g. MK"
                    maxLength={4}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginBottom: 20 }}>
        {[
          { label: "Class Teacher Comment", field: "ctComment", value: student.ctComment || "", handler: (v) => onExtra("ctComment", v) },
          { label: "Head Teacher Comment",  field: "htComment", value: student.htComment || "", handler: (v) => onExtra("htComment", v) },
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
        <button onClick={onSave} disabled={saving} style={btnPrimary}>{saving ? "Saving…" : "💾 Save Marks"}</button>
        <button onClick={onClose} style={btnOutline}>Cancel</button>
      </div>
    </Overlay>
  );
}

// ── Overlay wrapper ────────────────────────────────────────
function Overlay({ children, onClose, wide }) {
  return (
    <div
      style={{ position: "fixed", inset: 0, background: "rgba(10,20,40,0.5)", zIndex: 999, display: "flex", alignItems: "flex-start", justifyContent: "center", overflowY: "auto", padding: "24px 16px" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{ background: "#fff", borderRadius: 14, width: wide ? "min(1020px,98vw)" : "min(720px,98vw)", padding: 28, boxShadow: "0 12px 48px rgba(0,0,0,0.22)", marginBottom: 24 }}>
        {children}
      </div>
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────
export default function Students() {
  const [students,     setStudents]     = useState([]);
  const [search,       setSearch]       = useState("");
  const [cls,          setCls]          = useState("");
  const [classes,      setClasses]      = useState([]);
  const [showForm,     setShowForm]     = useState(false);
  const [viewStudent,  setViewStudent]  = useState(null);
  const [editStudent,  setEditStudent]  = useState(null);
  const [subjects,     setSubjects]     = useState([]);
  const [form,         setForm]         = useState({ name: "", class: "", sex: "M", house: "", studentId: "" });
  const [photoPreview, setPhotoPreview] = useState(null);
  const [photoBase64,  setPhotoBase64]  = useState("");
  const [saving,       setSaving]       = useState(false);
  const [toast,        setToast]        = useState("");
  const fileRef = useRef();

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(""), 3000); };

  const load = () =>
    getStudents({ search, class: cls }).then(d => {
      setStudents(d);
      setClasses([...new Set(d.map(s => s.class).filter(Boolean))].sort());
    });

  useEffect(() => { load(); }, [search, cls]);
  useEffect(() => {
    fetch(`${BASE}/api/subjects`).then(r => r.json()).then(setSubjects);
  }, []);

  const del = async (id, name) => {
    if (!window.confirm(`Delete ${name}? This cannot be undone.`)) return;
    await deleteStudent(id);
    showToast(`${name} deleted.`);
    load();
  };

  const handlePhotoChange = (e) => {
  const file = e.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = (evt) => {
    // Compress image before uploading
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const MAX = 400;
      let w = img.width, h = img.height;
      if (w > h && w > MAX) { h = (h * MAX) / w; w = MAX; }
      else if (h > MAX) { w = (w * MAX) / h; h = MAX; }
      canvas.width = w; canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      const compressed = canvas.toDataURL("image/jpeg", 0.7);
      setPhotoPreview(compressed);
      setPhotoBase64(compressed);
    };
    img.src = evt.target.result;
  };
  reader.readAsDataURL(file);
};
  
  const resetForm = () => {
    setForm({ name: "", class: "", sex: "M", house: "", studentId: "" });
    setPhotoPreview(null); setPhotoBase64(""); setShowForm(false);
  };

  const handleAdd = async () => {
    if (!form.name.trim()) return alert("Please enter the student's full name.");
    if (!form.class.trim()) return alert("Please enter the student's class.");
    setSaving(true);
    await createStudent({ ...form, photoBase64, marks: {}, ctComment: "", htComment: "", ctInitials: "", conduct: {} });
    setSaving(false);
    showToast(`✅ ${form.name} added successfully!`);
    resetForm();
    load();
  };

  const openEdit = (s) => {
    setViewStudent(null);
    setEditStudent(JSON.parse(JSON.stringify(s)));
  };

  const setMark   = (subj, key, val) => setEditStudent(prev => ({ ...prev, marks: { ...prev.marks, [subj]: { ...(prev.marks?.[subj] || {}), [key]: val } } }));
  const setExtra  = (field, val)     => setEditStudent(prev => ({ ...prev, [field]: val }));
  const setConduct = (key, val)      => setEditStudent(prev => ({ ...prev, conduct: { ...(prev.conduct || {}), [key]: val } }));

  const saveMarks = async () => {
    setSaving(true);
    await updateStudent(editStudent.id, {
      marks:      editStudent.marks,
      ctComment:  editStudent.ctComment,
      htComment:  editStudent.htComment,
      ctInitials: editStudent.ctInitials,
      conduct:    editStudent.conduct,
      studentId:  editStudent.studentId,
    });
    setSaving(false);
    showToast(`✅ Marks saved for ${editStudent.name}`);
    setEditStudent(null);
    load();
  };

  const hasMarks = (s) => {
    const m = s.marks || {};
    return Object.values(m).some(v => v?.botMk || v?.mtMk || v?.eotMk);
  };

  return (
    <div style={{ padding: 28 }}>

      {/* Toast notification */}
      {toast && (
        <div style={{ position: "fixed", top: 20, right: 24, background: "#1a3a5c", color: "#fff", padding: "12px 20px", borderRadius: 10, fontSize: 13, fontWeight: 600, zIndex: 9999, boxShadow: "0 4px 20px rgba(0,0,0,0.2)" }}>
          {toast}
        </div>
      )}

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: "#1a3a5c", marginBottom: 2 }}>Students</h1>
          <p style={{ fontSize: 13, color: "#6b7e96", margin: 0 }}>{students.length} student{students.length !== 1 ? "s" : ""} {cls ? `in ${cls}` : "total"}</p>
        </div>
        <button onClick={() => setShowForm(v => !v)} style={{ ...btnPrimary, display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> Add Student
        </button>
      </div>

      {/* Add student form */}
      {showForm && (
        <div style={{ background: "#fff", border: "2px solid #2563a8", borderRadius: 12, padding: 24, marginBottom: 20, boxShadow: "0 4px 24px rgba(37,99,168,0.12)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
            <div style={{ fontWeight: 800, color: "#1a3a5c", fontSize: 16 }}>➕ New Student</div>
            <span style={{ fontSize: 12, color: "#6b7e96" }}>Fields marked * are required</span>
          </div>

          <div style={{ display: "flex", gap: 24, alignItems: "flex-start", flexWrap: "wrap" }}>
            {/* Photo upload */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
              <div
                onClick={() => fileRef.current.click()}
                style={{ width: 100, height: 120, border: "2px dashed #d1dbe8", borderRadius: 10, background: "#f8fafd", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", overflow: "hidden", transition: "border-color 0.15s" }}
                onMouseEnter={e => e.currentTarget.style.borderColor = "#2563a8"}
                onMouseLeave={e => e.currentTarget.style.borderColor = "#d1dbe8"}
              >
                {photoPreview
                  ? <img src={photoPreview} alt="preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  : <>
                      <span style={{ fontSize: 32, marginBottom: 6 }}>📷</span>
                      <span style={{ fontSize: 11, color: "#6b7e96", textAlign: "center", lineHeight: 1.4 }}>Click to add photo</span>
                    </>
                }
              </div>
              <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handlePhotoChange} />
              {photoPreview && (
                <button onClick={() => { setPhotoPreview(null); setPhotoBase64(""); }} style={{ fontSize: 11, color: "#991b1b", background: "none", border: "none", cursor: "pointer" }}>✕ Remove photo</button>
              )}
              <span style={{ fontSize: 10, color: "#aaa" }}>Optional</span>
            </div>

            {/* Form fields */}
            <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, minWidth: 280 }}>
              <div>
                <label style={lbl}>Full Name *</label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} style={inp} placeholder="e.g. Baingana Samuel" />
              </div>
              <div>
                <label style={lbl}>Class *</label>
                <input value={form.class} onChange={e => setForm(f => ({ ...f, class: e.target.value }))} style={inp} placeholder="e.g. P.5A" />
              </div>
              <div>
                <label style={lbl}>Sex</label>
                <select value={form.sex} onChange={e => setForm(f => ({ ...f, sex: e.target.value }))} style={inp}>
                  <option value="M">Male</option>
                  <option value="F">Female</option>
                </select>
              </div>
              <div>
                <label style={lbl}>House</label>
                <input value={form.house} onChange={e => setForm(f => ({ ...f, house: e.target.value }))} style={inp} placeholder="e.g. Nile" />
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={lbl}>Student ID / SchPay Number</label>
                <input value={form.studentId} onChange={e => setForm(f => ({ ...f, studentId: e.target.value }))} style={inp} placeholder="e.g. 1009022454" />
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
            <button onClick={handleAdd} disabled={saving} style={btnPrimary}>{saving ? "Saving…" : "💾 Save Student"}</button>
            <button onClick={resetForm} style={btnOutline}>Cancel</button>
          </div>
        </div>
      )}

      {/* View modal */}
      {viewStudent && (
        <ViewModal
          student={viewStudent}
          onClose={() => setViewStudent(null)}
          onEdit={() => openEdit(viewStudent)}
        />
      )}

      {/* Edit marks modal */}
      {editStudent && (
        <EditModal
          student={editStudent}
          subjects={subjects}
          saving={saving}
          onSave={saveMarks}
          onClose={() => setEditStudent(null)}
          onChange={setMark}
          onExtra={setExtra}
          onConduct={setConduct}
        />
      )}

      {/* Filters */}
      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
          <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", fontSize: 14, color: "#aab4c0", pointerEvents: "none" }}>🔍</span>
          <input
            placeholder="Search by name…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ ...inp, paddingLeft: 34 }}
          />
        </div>
        <select value={cls} onChange={e => setCls(e.target.value)} style={{ ...inp, width: "auto", minWidth: 140 }}>
          <option value="">All Classes</option>
          {classes.map(c => <option key={c}>{c}</option>)}
        </select>
        {(search || cls) && (
          <button onClick={() => { setSearch(""); setCls(""); }} style={{ ...btnOutline, fontSize: 12, padding: "8px 14px", color: "#6b7e96" }}>
            ✕ Clear filters
          </button>
        )}
      </div>

      {/* Help tip */}
      <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 8, padding: "10px 14px", marginBottom: 16, fontSize: 12, color: "#1e40af", display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 16 }}>💡</span>
        <span>Click <strong>👁️ View</strong> to see a student's marks and report details. Click <strong>✏️ Marks</strong> to enter or update marks.</span>
      </div>

      {/* Table */}
      <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #d1dbe8", boxShadow: "0 2px 16px rgba(26,58,92,0.08)", overflow: "hidden" }}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ background: "#f0f4f8" }}>
                {["#","Student","Class","Sex","House","ID / SchPay","Average","Division","Position","Actions"].map(h => (
                  <th key={h} style={th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {students.length === 0 && (
                <tr>
                  <td colSpan={10} style={{ padding: 40, textAlign: "center", color: "#6b7e96" }}>
                    <div style={{ fontSize: 32, marginBottom: 8 }}>🔍</div>
                    <div style={{ fontWeight: 700, marginBottom: 4 }}>No students found</div>
                    <div style={{ fontSize: 12 }}>{search || cls ? "Try clearing your filters" : "Add a student to get started"}</div>
                  </td>
                </tr>
              )}
              {students.map((s, i) => (
                <tr
                  key={s.id}
                  style={{ background: i % 2 === 0 ? "#fff" : "#fafbfd", transition: "background 0.1s" }}
                  onMouseEnter={e => e.currentTarget.style.background = "#f0f6ff"}
                  onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? "#fff" : "#fafbfd"}
                >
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
                  <td style={{ ...td, fontSize: 11, color: "#6b7e96", fontFamily: "monospace" }}>{s.studentId || "—"}</td>
                  <td style={{ ...td, textAlign: "center", fontWeight: 700, color: "#1a3a5c" }}>{s._calc?.average ?? "—"}</td>
                  <td style={{ ...td, textAlign: "center" }}><DivBadge div={s._calc?.division} /></td>
                  <td style={{ ...td, textAlign: "center", color: "#6b7e96" }}>
                    {s._calc?.position ? `${s._calc.position} / ${s._calc.outOf}` : "—"}
                  </td>
                  <td style={{ ...td, minWidth: 180 }}>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button
                        onClick={() => setViewStudent(s)}
                        title="View marks and report details"
                        style={{ padding: "5px 12px", background: "#f0f4f8", color: "#1a3a5c", border: "1px solid #d1dbe8", borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}
                      >
                        👁️ View
                      </button>
                      <button
                        onClick={() => openEdit(s)}
                        title="Enter or edit marks"
                        style={{ padding: "5px 12px", background: "#dbeafe", color: "#1e40af", border: "1px solid #bfdbfe", borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}
                      >
                        ✏️ Marks
                        {!hasMarks(s) && <span style={{ background: "#f87171", color: "#fff", borderRadius: 20, fontSize: 10, padding: "1px 5px", marginLeft: 2 }}>!</span>}
                      </button>
                      <button
                        onClick={() => del(s.id, s.name)}
                        title="Delete student"
                        style={{ padding: "5px 10px", background: "#fee2e2", color: "#991b1b", border: "1px solid #fecaca", borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                      >
                        🗑️
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {students.length > 0 && (
          <div style={{ padding: "10px 16px", borderTop: "1px solid #d1dbe8", fontSize: 11, color: "#aab4c0", display: "flex", justifyContent: "space-between" }}>
            <span>{students.length} student{students.length !== 1 ? "s" : ""} shown</span>
            <span>Rows with <span style={{ background: "#f87171", color: "#fff", borderRadius: 20, fontSize: 10, padding: "1px 5px" }}>!</span> have no marks entered yet</span>
          </div>
        )}
      </div>
    </div>
  );
}

const th  = { padding: "9px 14px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#6b7e96", textTransform: "uppercase", letterSpacing: "0.5px", borderBottom: "2px solid #d1dbe8", whiteSpace: "nowrap" };
const td  = { padding: "10px 14px", borderBottom: "1px solid #d1dbe8", verticalAlign: "middle" };
const lbl = { display: "block", fontSize: 11, fontWeight: 700, color: "#6b7e96", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.5px" };
const inp = { width: "100%", padding: "9px 12px", border: "1.5px solid #d1dbe8", borderRadius: 7, fontSize: 13, color: "#1a2535", background: "#fff" };
const btnPrimary = { padding: "9px 20px", background: "#2563a8", color: "#fff", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" };
const btnOutline = { padding: "9px 18px", background: "transparent", border: "1.5px solid #d1dbe8", borderRadius: 8, fontSize: 13, fontWeight: 600, color: "#1a2535", cursor: "pointer" };
const closeBtn   = { background: "#f0f4f8", border: "none", borderRadius: 8, padding: "7px 14px", fontSize: 14, cursor: "pointer", color: "#1a3a5c", fontWeight: 700, flexShrink: 0 };
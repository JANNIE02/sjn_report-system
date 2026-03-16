
import React, { useEffect, useState, useRef } from "react";
import { getStudents, deleteStudent, createStudent, updateStudent } from "../api";

const DIV_COLORS = { "1":"#dcfce7","2":"#dbeafe","3":"#fef3c7","4":"#fce7f3","X":"#fee2e2" };
const DIV_TEXT   = { "1":"#166534","2":"#1e40af","3":"#92400e","4":"#9d174d","X":"#991b1b" };

export default function Students() {
  const [students,     setStudents]     = useState([]);
  const [search,       setSearch]       = useState("");
  const [cls,          setCls]          = useState("");
  const [classes,      setClasses]      = useState([]);
  const [showForm,     setShowForm]     = useState(false);
  const [editStudent,  setEditStudent]  = useState(null);
  const [subjects,     setSubjects]     = useState([]);
  const [form,         setForm]         = useState({ name:"", class:"", sex:"M", house:"", studentId:"" });
  const [photoPreview, setPhotoPreview] = useState(null);
  const [photoBase64,  setPhotoBase64]  = useState("");
  const [saving,       setSaving]       = useState(false);
  const fileRef = useRef();

  const load = () =>
    getStudents({ search, class: cls }).then(d => {
      setStudents(d);
      setClasses([...new Set(d.map(s => s.class).filter(Boolean))].sort());
    });

  useEffect(() => { load(); }, [search, cls]);

  useEffect(() => {
    fetch("http://localhost:4000/api/subjects")
      .then(r => r.json()).then(setSubjects);
  }, []);

  const del = async (id, name) => {
    if (!window.confirm(`Delete ${name}?`)) return;
    await deleteStudent(id); load();
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => { setPhotoPreview(evt.target.result); setPhotoBase64(evt.target.result); };
    reader.readAsDataURL(file);
  };

  const resetForm = () => {
    setForm({ name:"", class:"", sex:"M", house:"", studentId:"" });
    setPhotoPreview(null); setPhotoBase64(""); setShowForm(false);
  };

  const handleAdd = async () => {
    if (!form.name.trim()) return alert("Name is required");
    setSaving(true);
    await createStudent({ ...form, photoBase64, marks:{}, ctComment:"", htComment:"", ctInitials:"", conduct:{} });
    setSaving(false); resetForm(); load();
  };

  const openMarks = (s) => setEditStudent(JSON.parse(JSON.stringify(s)));

  const setMark = (subj, key, val) => {
    setEditStudent(prev => ({
      ...prev,
      marks: { ...prev.marks, [subj]: { ...(prev.marks[subj]||{}), [key]: val } }
    }));
  };

  const setExtra = (field, val) => setEditStudent(prev => ({ ...prev, [field]: val }));
  const setConduct = (key, val) => setEditStudent(prev => ({ ...prev, conduct: { ...(prev.conduct||{}), [key]: val } }));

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
    setSaving(false); setEditStudent(null); load();
  };

  return (
    <div style={{ padding:28 }}>

      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
        <h1 style={{ fontSize:20, fontWeight:800, color:"#1a3a5c" }}>Students</h1>
        <button onClick={() => setShowForm(true)} style={btnPrimary}>+ Add Student</button>
      </div>

      {/* Add student form */}
      {showForm && (
        <div style={{ background:"#fff", border:"1px solid #d1dbe8", borderRadius:10, padding:24, marginBottom:20, boxShadow:"0 2px 12px rgba(26,58,92,0.10)" }}>
          <div style={{ fontWeight:700, color:"#1a3a5c", marginBottom:18, fontSize:15 }}>New Student</div>
          <div style={{ display:"flex", gap:24, alignItems:"flex-start", flexWrap:"wrap" }}>
            <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:10 }}>
              <div onClick={() => fileRef.current.click()} style={{ width:100, height:120, border:"2px dashed #d1dbe8", borderRadius:8, background:"#f8fafd", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", cursor:"pointer", overflow:"hidden" }}>
                {photoPreview
                  ? <img src={photoPreview} alt="preview" style={{ width:"100%", height:"100%", objectFit:"cover" }} />
                  : <><span style={{ fontSize:28, marginBottom:4 }}>📷</span><span style={{ fontSize:11, color:"#6b7e96", textAlign:"center" }}>Click to add photo</span></>
                }
              </div>
              <input ref={fileRef} type="file" accept="image/*" style={{ display:"none" }} onChange={handlePhotoChange} />
              {photoPreview && <button onClick={() => { setPhotoPreview(null); setPhotoBase64(""); }} style={{ fontSize:11, color:"#991b1b", background:"none", border:"none", cursor:"pointer" }}>✕ Remove</button>}
              <span style={{ fontSize:10, color:"#aaa" }}>Optional</span>
            </div>
            <div style={{ flex:1, display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
              {[["Full Name","name"],["Class","class"],["House","house"],["Student ID / SchPay","studentId"]].map(([l,k]) => (
                <div key={k}><label style={lbl}>{l}</label><input value={form[k]||""} onChange={e => setForm(f => ({...f,[k]:e.target.value}))} style={inp} /></div>
              ))}
              <div><label style={lbl}>Sex</label>
                <select value={form.sex} onChange={e => setForm(f => ({...f,sex:e.target.value}))} style={inp}>
                  <option value="M">Male</option><option value="F">Female</option>
                </select>
              </div>
            </div>
          </div>
          <div style={{ display:"flex", gap:10, marginTop:18 }}>
            <button onClick={handleAdd} disabled={saving} style={btnPrimary}>{saving?"Saving…":"💾 Save Student"}</button>
            <button onClick={resetForm} style={btnOutline}>Cancel</button>
          </div>
        </div>
      )}

      {/* Marks editor modal */}
      {editStudent && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.45)", zIndex:999, display:"flex", alignItems:"flex-start", justifyContent:"center", overflowY:"auto", padding:"24px 16px" }}>
          <div style={{ background:"#fff", borderRadius:12, width:"min(980px,98vw)", padding:28, boxShadow:"0 8px 40px rgba(0,0,0,0.2)" }}>

            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
              <div>
                <div style={{ fontSize:17, fontWeight:800, color:"#1a3a5c" }}>✏️ Enter Marks — {editStudent.name}</div>
                <div style={{ fontSize:12, color:"#6b7e96", marginTop:2 }}>{editStudent.class} · {editStudent.sex} · ID: {editStudent.studentId||"—"}</div>
              </div>
              <button onClick={() => setEditStudent(null)} style={{ background:"#f0f4f8", border:"none", borderRadius:7, padding:"6px 14px", fontSize:13, cursor:"pointer" }}>✕ Close</button>
            </div>

            {/* Student ID field */}
            <div style={{ marginBottom:16, maxWidth:300 }}>
              <label style={lbl}>Student ID / SchPay Number</label>
              <input value={editStudent.studentId||""} onChange={e => setExtra("studentId", e.target.value)} style={inp} placeholder="e.g. 1009022454" />
            </div>

            {/* Marks table */}
            <div style={{ overflowX:"auto", marginBottom:20 }}>
              <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
                <thead>
                  <tr style={{ background:"#f0f4f8" }}>
                    <th style={th}>Subject</th>
                    <th style={th}>BOT Mark</th>
                    <th style={th}>MT Mark</th>
                    <th style={th}>EOT Mark</th>
                    <th style={th}>Comment</th>
                    <th style={th}>Initials</th>
                  </tr>
                </thead>
                <tbody>
                  {subjects.map((subj, i) => (
                    <tr key={subj} style={{ background:i%2===0?"#fff":"#fafbfd" }}>
                      <td style={{ ...td, fontWeight:600, color:"#1a3a5c", minWidth:160 }}>{subj}</td>
                      {["botMk","mtMk","eotMk"].map(key => (
                        <td key={key} style={td}>
                          <input
                            type="number" min="0" max="100"
                            value={editStudent.marks?.[subj]?.[key] ?? ""}
                            onChange={e => setMark(subj, key, e.target.value)}
                            style={{ width:72, padding:"6px 8px", border:"1.5px solid #d1dbe8", borderRadius:6, fontSize:13, textAlign:"center" }}
                            placeholder="0–100"
                          />
                        </td>
                      ))}
                      {/* Per-subject comment */}
                      <td style={td}>
                        <select
                          value={editStudent.marks?.[subj]?.comment ?? ""}
                          onChange={e => setMark(subj, "comment", e.target.value)}
                          style={{ padding:"6px 8px", border:"1.5px solid #d1dbe8", borderRadius:6, fontSize:12, minWidth:100 }}
                        >
                          <option value="">—</option>
                          <option>Excellent</option>
                          <option>V.Good</option>
                          <option>Good</option>
                          <option>Tried</option>
                          <option>Fair</option>
                          <option>Poor</option>
                        </select>
                      </td>
                      {/* Per-subject initials */}
                      <td style={td}>
                        <input
                          value={editStudent.marks?.[subj]?.initials ?? ""}
                          onChange={e => setMark(subj, "initials", e.target.value)}
                          style={{ width:60, padding:"6px 8px", border:"1.5px solid #d1dbe8", borderRadius:6, fontSize:13, textAlign:"center" }}
                          placeholder="e.g. MK"
                          maxLength={4}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Comments, conduct, initials */}
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:14, marginBottom:20 }}>
              <div>
                <label style={lbl}>Class Teacher Comment</label>
                <textarea rows={3} value={editStudent.ctComment||""} onChange={e => setExtra("ctComment", e.target.value)} style={{ ...inp, resize:"vertical" }} placeholder="e.g. Work for a better first grade" />
              </div>
              <div>
                <label style={lbl}>Head Teacher Comment</label>
                <textarea rows={3} value={editStudent.htComment||""} onChange={e => setExtra("htComment", e.target.value)} style={{ ...inp, resize:"vertical" }} placeholder="e.g. Strive for Div I" />
              </div>
              <div>
                <label style={lbl}>Conduct Report</label>
                <textarea rows={3} value={editStudent.conduct?.punctuality||""} onChange={e => setConduct("punctuality", e.target.value)} style={{ ...inp, resize:"vertical" }} placeholder="e.g. Good" />
              </div>
            </div>

            <div style={{ display:"flex", gap:10 }}>
              <button onClick={saveMarks} disabled={saving} style={btnPrimary}>{saving?"Saving…":"💾 Save Marks"}</button>
              <button onClick={() => setEditStudent(null)} style={btnOutline}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div style={{ display:"flex", gap:10, marginBottom:16, flexWrap:"wrap" }}>
        <input placeholder="🔍 Search by name…" value={search} onChange={e => setSearch(e.target.value)} style={{ ...inp, flex:1, minWidth:200 }} />
        <select value={cls} onChange={e => setCls(e.target.value)} style={{ ...inp, width:"auto" }}>
          <option value="">All Classes</option>
          {classes.map(c => <option key={c}>{c}</option>)}
        </select>
        <span style={{ alignSelf:"center", fontSize:13, color:"#6b7e96" }}>{students.length} student{students.length!==1?"s":""}</span>
      </div>

      {/* Table */}
      <div style={{ background:"#fff", borderRadius:10, border:"1px solid #d1dbe8", boxShadow:"0 2px 12px rgba(26,58,92,0.10)", overflow:"hidden" }}>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
            <thead>
              <tr style={{ background:"#f0f4f8" }}>
                {["#","Photo","Name","Class","Sex","House","ID","Average","Division","Position","Actions"].map(h => (
                  <th key={h} style={th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {students.length===0 && <tr><td colSpan={11} style={{ padding:28, textAlign:"center", color:"#6b7e96" }}>No students found.</td></tr>}
              {students.map((s,i) => (
                <tr key={s.id} style={{ background:i%2===0?"#fff":"#fafbfd" }}>
                  <td style={td}>{i+1}</td>
                  <td style={td}>
                    {s.photoUrl
                      ? <img src={`http://localhost:4000${s.photoUrl}`} alt={s.name} style={{ width:36, height:44, objectFit:"cover", borderRadius:4, border:"1px solid #d1dbe8" }} />
                      : <div style={{ width:36, height:44, background:"#f0f4f8", borderRadius:4, border:"1px solid #d1dbe8", display:"flex", alignItems:"center", justifyContent:"center", fontSize:18 }}>👤</div>
                    }
                  </td>
                  <td style={td}><strong>{s.name}</strong></td>
                  <td style={td}>{s.class}</td>
                  <td style={td}>{s.sex}</td>
                  <td style={td}>{s.house}</td>
                  <td style={{ ...td, fontSize:11, color:"#6b7e96" }}>{s.studentId||"—"}</td>
                  <td style={td}>{s._calc?.average ?? "—"}</td>
                  <td style={td}>
                    <span style={{ background:DIV_COLORS[s._calc?.division]||"#eee", color:DIV_TEXT[s._calc?.division]||"#333", padding:"3px 9px", borderRadius:20, fontSize:11, fontWeight:700 }}>
                      Div {s._calc?.division}
                    </span>
                  </td>
                  <td style={td}>{s._calc?.position ?? "—"} / {s._calc?.outOf ?? "—"}</td>
                  <td style={td}>
                    <div style={{ display:"flex", gap:6 }}>
                      <button onClick={() => openMarks(s)} style={{ padding:"5px 11px", background:"#dbeafe", color:"#1e40af", border:"none", borderRadius:6, fontSize:12, fontWeight:600, cursor:"pointer" }}>✏️ Marks</button>
                      <button onClick={() => del(s.id, s.name)} style={{ padding:"5px 11px", background:"#fee2e2", color:"#991b1b", border:"none", borderRadius:6, fontSize:12, fontWeight:600, cursor:"pointer" }}>🗑️</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const th  = { padding:"9px 14px", textAlign:"left", fontSize:11, fontWeight:700, color:"#6b7e96", textTransform:"uppercase", letterSpacing:"0.5px", borderBottom:"2px solid #d1dbe8", whiteSpace:"nowrap" };
const td  = { padding:"9px 14px", borderBottom:"1px solid #d1dbe8", verticalAlign:"middle" };
const lbl = { display:"block", fontSize:11, fontWeight:700, color:"#6b7e96", marginBottom:4, textTransform:"uppercase", letterSpacing:"0.5px" };
const inp = { width:"100%", padding:"9px 12px", border:"1.5px solid #d1dbe8", borderRadius:7, fontSize:13, color:"#1a2535", background:"#fff" };
const btnPrimary = { padding:"9px 18px", background:"#2563a8", color:"#fff", border:"none", borderRadius:7, fontSize:13, fontWeight:600, cursor:"pointer" };
const btnOutline = { padding:"9px 18px", background:"transparent", border:"1.5px solid #d1dbe8", borderRadius:7, fontSize:13, fontWeight:600, color:"#1a2535", cursor:"pointer" };
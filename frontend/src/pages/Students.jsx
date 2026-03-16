import React, { useEffect, useState } from "react";
import { getStudents, deleteStudent, createStudent } from "../api";

const DIV_COLORS = { "1":"#dcfce7","2":"#dbeafe","3":"#fef3c7","4":"#fce7f3","X":"#fee2e2" };
const DIV_TEXT   = { "1":"#166534","2":"#1e40af","3":"#92400e","4":"#9d174d","X":"#991b1b" };

export default function Students() {
  const [students, setStudents] = useState([]);
  const [search,   setSearch]   = useState("");
  const [cls,      setCls]      = useState("");
  const [classes,  setClasses]  = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form,     setForm]     = useState({ name:"", class:"", sex:"M", house:"" });
  const [saving,   setSaving]   = useState(false);

  const load = () =>
    getStudents({ search, class: cls }).then(d => {
      setStudents(d);
      setClasses([...new Set(d.map(s => s.class).filter(Boolean))].sort());
    });

  useEffect(() => { load(); }, [search, cls]);

  const del = async (id, name) => {
    if (!window.confirm(`Delete ${name}?`)) return;
    await deleteStudent(id);
    load();
  };

  const handleAdd = async () => {
    if (!form.name.trim()) return alert("Name is required");
    setSaving(true);
    await createStudent({ ...form, marks: {}, ctComment:"", htComment:"", ctInitials:"", conduct:{} });
    setSaving(false);
    setShowForm(false);
    setForm({ name:"", class:"", sex:"M", house:"" });
    load();
  };

  return (
    <div style={{ padding: 28 }}>

      {/* Header */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
        <h1 style={{ fontSize:20, fontWeight:800, color:"#1a3a5c" }}>Students</h1>
        <button onClick={() => setShowForm(true)} style={btnPrimary}>+ Add Student</button>
      </div>

      {/* Add student form */}
      {showForm && (
        <div style={{ background:"#fff", border:"1px solid #d1dbe8", borderRadius:10, padding:20, marginBottom:20, boxShadow:"0 2px 12px rgba(26,58,92,0.10)" }}>
          <div style={{ fontWeight:700, color:"#1a3a5c", marginBottom:14, fontSize:15 }}>New Student</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr 1fr", gap:12, marginBottom:14 }}>
            {[["Full Name","name","text"],["Class","class","text"],["House","house","text"]].map(([l,k,t]) => (
              <div key={k}>
                <label style={lbl}>{l}</label>
                <input type={t} value={form[k]||""} onChange={e => setForm(f => ({...f,[k]:e.target.value}))} style={inp} />
              </div>
            ))}
            <div>
              <label style={lbl}>Sex</label>
              <select value={form.sex} onChange={e => setForm(f => ({...f,sex:e.target.value}))} style={inp}>
                <option value="M">Male</option>
                <option value="F">Female</option>
              </select>
            </div>
          </div>
          <div style={{ display:"flex", gap:10 }}>
            <button onClick={handleAdd} disabled={saving} style={btnPrimary}>{saving ? "Saving…" : "💾 Save"}</button>
            <button onClick={() => setShowForm(false)} style={btnOutline}>Cancel</button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div style={{ display:"flex", gap:10, marginBottom:16, flexWrap:"wrap" }}>
        <input
          placeholder="🔍 Search by name…"
          value={search} onChange={e => setSearch(e.target.value)}
          style={{ ...inp, flex:1, minWidth:200 }}
        />
        <select value={cls} onChange={e => setCls(e.target.value)} style={{ ...inp, width:"auto" }}>
          <option value="">All Classes</option>
          {classes.map(c => <option key={c}>{c}</option>)}
        </select>
        <span style={{ alignSelf:"center", fontSize:13, color:"#6b7e96" }}>
          {students.length} student{students.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Table */}
      <div style={{ background:"#fff", borderRadius:10, border:"1px solid #d1dbe8", boxShadow:"0 2px 12px rgba(26,58,92,0.10)", overflow:"hidden" }}>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
            <thead>
              <tr style={{ background:"#f0f4f8" }}>
                {["#","Name","Class","Sex","House","EOT Agg","Average","Division","Position","Actions"].map(h => (
                  <th key={h} style={th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {students.length === 0 && (
                <tr><td colSpan={10} style={{ padding:28, textAlign:"center", color:"#6b7e96" }}>No students found.</td></tr>
              )}
              {students.map((s, i) => (
                <tr key={s.id} style={{ background: i%2===0 ? "#fff" : "#fafbfd" }}>
                  <td style={td}>{i+1}</td>
                  <td style={td}><strong>{s.name}</strong></td>
                  <td style={td}>{s.class}</td>
                  <td style={td}>{s.sex}</td>
                  <td style={td}>{s.house}</td>
                  <td style={td}>{s._calc?.totalAgg ?? "—"}</td>
                  <td style={td}>{s._calc?.average ?? "—"}</td>
                  <td style={td}>
                    <span style={{
                      background: DIV_COLORS[s._calc?.division]||"#eee",
                      color: DIV_TEXT[s._calc?.division]||"#333",
                      padding:"3px 9px", borderRadius:20, fontSize:11, fontWeight:700
                    }}>
                      Div {s._calc?.division}
                    </span>
                  </td>
                  <td style={td}>{s._calc?.position ?? "—"} / {s._calc?.outOf ?? "—"}</td>
                  <td style={td}>
                    <button
                      onClick={() => del(s.id, s.name)}
                      style={{ padding:"5px 11px", background:"#fee2e2", color:"#991b1b", border:"none", borderRadius:6, fontSize:12, fontWeight:600 }}
                    >
                      🗑️ Delete
                    </button>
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
const btnPrimary = { padding:"9px 18px", background:"#2563a8", color:"#fff", border:"none", borderRadius:7, fontSize:13, fontWeight:600 };
const btnOutline = { padding:"9px 18px", background:"transparent", border:"1.5px solid #d1dbe8", borderRadius:7, fontSize:13, fontWeight:600, color:"#1a2535" };

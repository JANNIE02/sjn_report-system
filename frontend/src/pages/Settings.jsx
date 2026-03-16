import React, { useEffect, useState } from "react";
import { getSettings, updateSettings } from "../api";

export default function Settings() {
  const [form,  setForm]  = useState(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => { getSettings().then(setForm); }, []);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const save = async () => {
    await updateSettings(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  if (!form) return <div style={{ padding:28, color:"#6b7e96" }}>Loading…</div>;

  const FIELDS = [
    ["School Name",    "schoolName"],
    ["Address",        "address"],
    ["Tel / P.O Box",  "tel"],
    ["Academic Year",  "year"],
    ["Motto",          "motto"],
    ["Next Term Starts","termStart"],
    ["Next Term Ends",  "termEnd"],
  ];

  return (
    <div style={{ padding: 28 }}>
      <h1 style={{ fontSize:20, fontWeight:800, color:"#1a3a5c", marginBottom:22 }}>School Settings</h1>

      {saved && (
        <div style={{ background:"#dcfce7", color:"#166534", border:"1px solid #bbf7d0", borderRadius:8, padding:"10px 16px", marginBottom:16, fontSize:13 }}>
          ✅ Settings saved successfully!
        </div>
      )}

      <div style={{ background:"#fff", borderRadius:10, border:"1px solid #d1dbe8", boxShadow:"0 2px 12px rgba(26,58,92,0.10)", padding:24, maxWidth:660 }}>

        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:14 }}>
          {FIELDS.map(([label, key]) => (
            <div key={key}>
              <label style={lbl}>{label}</label>
              <input value={form[key]||""} onChange={e => set(key, e.target.value)} style={inp} />
            </div>
          ))}
          <div>
            <label style={lbl}>Term</label>
            <select value={form.term||"THREE"} onChange={e => set("term", e.target.value)} style={inp}>
              {["ONE","TWO","THREE"].map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
        </div>

        <div style={{ marginBottom:18 }}>
          <label style={lbl}>Subjects — one per line</label>
          <textarea
            value={(form.subjects||[]).join("\n")}
            onChange={e => set("subjects", e.target.value.split("\n").map(s => s.trim()).filter(Boolean))}
            rows={11}
            style={{ ...inp, resize:"vertical" }}
          />
        </div>

        <button onClick={save} style={{ padding:"10px 24px", background:"#2563a8", color:"#fff", border:"none", borderRadius:7, fontSize:13, fontWeight:600, cursor:"pointer" }}>
          💾 Save Settings
        </button>
      </div>
    </div>
  );
}

const lbl = { display:"block", fontSize:11, fontWeight:700, color:"#6b7e96", marginBottom:5, textTransform:"uppercase", letterSpacing:"0.5px" };
const inp = { width:"100%", padding:"9px 12px", border:"1.5px solid #d1dbe8", borderRadius:7, fontSize:13, color:"#1a2535", background:"#fff" };

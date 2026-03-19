import React, { useEffect, useState, useRef } from "react";
import { getStudents, getSettings } from "../api";
import * as XLSX from "xlsx";

export default function Reports() {
  const [students,    setStudents]    = useState([]);
  const [settings,    setSettings]    = useState(null);
  const [cls,         setCls]         = useState("");
  const [classes,     setClasses]     = useState([]);
  const [preview,     setPreview]     = useState([]);
  const [previewPage, setPreviewPage] = useState(0);
  const [activeTab,   setActiveTab]   = useState("print");
  const [xlsRows,     setXlsRows]     = useState([]);
  const [xlsHeaders,  setXlsHeaders]  = useState([]);
  const [mapping,     setMapping]     = useState({});
  const [importMsg,   setImportMsg]   = useState("");
  const [selectedId,  setSelectedId]  = useState("");
  const fileRef = useRef();

  useEffect(() => {
    getStudents().then(d => {
      setStudents(d);
      setClasses([...new Set(d.map(s => s.class).filter(Boolean))].sort());
    });
    getSettings().then(setSettings);
  }, []);

const doPrint = (list) => {
  const old = document.getElementById("sjn-print-root");
  if (old) old.remove();

  const container = document.createElement("div");
  container.id = "sjn-print-root";
  container.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;z-index:99999;background:#fff;overflow:auto;";
  document.body.appendChild(container);
  container.innerHTML = list.map(s => buildCardHTML(s, settings)).join("");

  const images = container.querySelectorAll("img");
  const imagePromises = Array.from(images).map(img =>
    new Promise(res => { img.onload = res; img.onerror = res; if (img.complete) res(); })
  );

  Promise.all(imagePromises).then(() => {
    setTimeout(() => {
      window.print();

      // Multiple cleanup strategies — whichever fires first wins
      let cleaned = false;
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        container.remove();
        window.removeEventListener("afterprint", cleanup);
        clearInterval(pollInterval);
      };

      // Strategy 1: afterprint event
      window.addEventListener("afterprint", cleanup);

      // Strategy 2: Poll — if print dialog is gone (document visible), clean up
      const pollInterval = setInterval(() => {
        if (!document.hidden) {
          // Small extra delay to let afterprint fire first if it will
          setTimeout(cleanup, 300);
        }
      }, 500);

      // Strategy 3: Hard fallback — always clean up after 30 seconds max
      setTimeout(cleanup, 30000);
    }, 500);
  });
};
  const printAll    = () => doPrint(cls ? students.filter(s => s.class === cls) : students);
  const printSingle = () => { if (!selectedId) return alert("Select a student first."); doPrint(students.filter(s => s.id === selectedId)); };

  const previewClass  = () => { setPreview(cls ? students.filter(s => s.class === cls) : students); setPreviewPage(0); };
  const previewSingle = () => { if (!selectedId) return alert("Select a student first."); setPreview(students.filter(s => s.id === selectedId)); setPreviewPage(0); };
  const clearPreview  = () => { setPreview([]); setPreviewPage(0); };

  const handleFile = (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const wb   = XLSX.read(evt.target.result, { type:"binary" });
      const ws   = wb.Sheets[wb.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json(ws, { defval:"" });
      if (!data.length) return alert("No data found.");
      setXlsRows(data); setXlsHeaders(Object.keys(data[0]));
      const autoMap = {};
      Object.keys(data[0]).forEach(h => {
        const hl = h.toLowerCase();
        if (hl.includes("name"))             autoMap.name  = h;
        if (hl.includes("class"))            autoMap.class = h;
        if (hl === "sex" || hl === "gender") autoMap.sex   = h;
        if (hl.includes("house"))            autoMap.house = h;
      });
      setMapping(autoMap); setImportMsg("");
    };
    reader.readAsBinaryString(file);
  };

  const confirmImport = async () => {
    if (!mapping.name) return alert("Map the Name column first.");
    const BASE = `${import.meta.env.VITE_API_URL || "http://localhost:4000"}/api`; let added = 0;
    for (const row of xlsRows) {
      const name  = (row[mapping.name]  || "").toString().trim();
      const klass = (row[mapping.class] || "").toString().trim();
      const sex   = (row[mapping.sex]   || "M").toString().trim();
      const house = (row[mapping.house] || "").toString().trim();
      if (!name) continue;
      await fetch(`${BASE}/students`, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ name, class:klass, sex, house, marks:{}, ctComment:"", htComment:"", ctInitials:"", conduct:{} }) });
      added++;
    }
    setImportMsg(`✅ Imported ${added} students!`); setXlsRows([]); setXlsHeaders([]);
    const fresh = await fetch(`const API = import.meta.env.VITE_API_URL || "http://localhost:4000";/api/students`).then(r => r.json());
    setStudents(fresh); setClasses([...new Set(fresh.map(s => s.class).filter(Boolean))].sort());
  };

  if (!settings) return <div style={{ padding:28, color:"#6b7e96" }}>Loading…</div>;

  const filteredStudents = cls ? students.filter(s => s.class === cls) : students;

  // Preview pagination
  const PAGE_SIZE   = 10;
  const totalPages  = Math.ceil(preview.length / PAGE_SIZE);
  const visibleCards = preview.slice(previewPage * PAGE_SIZE, (previewPage + 1) * PAGE_SIZE);

  return (
    <div style={{ padding:28 }}>
      <style>{`
        @media print {
          body > *:not(#sjn-print-root) { display:none !important; }
          #sjn-print-root { display:block !important; position:static !important; }
          #sjn-print-root > div {
            page-break-after: always !important;
            break-after: page !important;
          }
          @page { size: A4 portrait; margin: 5mm; }
        }
      `}</style>

      <h1 style={{ fontSize:20, fontWeight:800, color:"#1a3a5c", marginBottom:22 }}>Reports</h1>

      {/* Tabs */}
      <div style={{ display:"flex", borderBottom:"2px solid #d1dbe8", marginBottom:24 }}>
        {[["print","🖨️ Print Reports"],["marks","📊 Import Marks"],["import","📥 Import Students"]].map(([key,label]) => (
          <button key={key} onClick={() => setActiveTab(key)} style={{ padding:"10px 22px", fontSize:13, fontWeight:600, border:"none", background:"transparent", cursor:"pointer", color:activeTab===key?"#2563a8":"#6b7e96", borderBottom:activeTab===key?"2px solid #2563a8":"2px solid transparent", marginBottom:-2 }}>{label}</button>
        ))}
      </div>

      {/* ── PRINT TAB ── */}
      {activeTab === "print" && (
        <>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20, marginBottom:20 }}>
            <div style={uiCard}>
              <div style={uiCardHead}>🏫 By Class</div>
              <div style={{ padding:20 }}>
                <label style={lbl}>Select Class</label>
                <select value={cls} onChange={e => { setCls(e.target.value); setSelectedId(""); clearPreview(); }} style={{ ...inp, marginBottom:16 }}>
                  <option value="">— All Classes —</option>
                  {classes.map(c => <option key={c}>{c}</option>)}
                </select>
                <div style={{ display:"flex", gap:10 }}>
                  <button onClick={previewClass} style={btnOutline}>👁️ Preview</button>
                  <button onClick={printAll}     style={btnPrimary}>🖨️ Print Class</button>
                </div>
              </div>
            </div>
            <div style={uiCard}>
              <div style={uiCardHead}>👤 Individual Student</div>
              <div style={{ padding:20 }}>
                <label style={lbl}>Select Student</label>
                <select value={selectedId} onChange={e => { setSelectedId(e.target.value); clearPreview(); }} style={{ ...inp, marginBottom:16 }}>
                  <option value="">— Choose a student —</option>
                  {filteredStudents.map(s => <option key={s.id} value={s.id}>{s.name} ({s.class})</option>)}
                </select>
                <div style={{ display:"flex", gap:10 }}>
                  <button onClick={previewSingle} style={btnOutline}>👁️ Preview</button>
                  <button onClick={printSingle}   style={btnPrimary}>🖨️ Print</button>
                </div>
              </div>
            </div>
          </div>

          {preview.length > 0 && (
            <div style={uiCard}>
              {/* Preview header */}
              <div style={{ padding:"14px 20px", borderBottom:"1px solid #d1dbe8", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <span style={{ fontWeight:700, color:"#1a3a5c", fontSize:15 }}>
                  Preview — {preview.length} card{preview.length !== 1 ? "s" : ""}
                </span>
                <div style={{ display:"flex", gap:10 }}>
                  <button onClick={() => doPrint(preview)} style={btnPrimary}>🖨️ Print {preview.length} Card{preview.length !== 1 ? "s" : ""}</button>
                  <button onClick={clearPreview} style={btnOutline}>✕ Close</button>
                </div>
              </div>

              {/* Pagination controls */}
              {totalPages > 1 && (
                <div style={{ display:"flex", gap:8, alignItems:"center", padding:"10px 20px", borderBottom:"1px solid #d1dbe8", background:"#f8fafd" }}>
                  <button
                    onClick={() => setPreviewPage(p => Math.max(0, p - 1))}
                    disabled={previewPage === 0}
                    style={{ ...btnOutline, opacity: previewPage === 0 ? 0.4 : 1 }}
                  >← Prev</button>
                  <span style={{ fontSize:13, color:"#6b7e96" }}>
                    Page {previewPage + 1} of {totalPages} · showing {visibleCards.length} of {preview.length} students
                  </span>
                  <button
                    onClick={() => setPreviewPage(p => Math.min(totalPages - 1, p + 1))}
                    disabled={previewPage === totalPages - 1}
                    style={{ ...btnOutline, opacity: previewPage === totalPages - 1 ? 0.4 : 1 }}
                  >Next →</button>
                </div>
              )}

              {/* Cards */}
              <div style={{ padding:24, background:"#dde3ea" }}>
                {visibleCards.map(s => (
                  <div key={s.id} style={{ marginBottom:40 }}>
                    <div style={{ fontSize:11, fontWeight:700, color:"#6b7e96", marginBottom:8, textTransform:"uppercase", letterSpacing:"0.5px" }}>
                      {s.name} — {s.class}
                    </div>
                    <div style={{ transform:"scale(0.80)", transformOrigin:"top left", width:"125%", boxShadow:"0 4px 24px rgba(0,0,0,0.2)" }}>
                      <ReportCard s={s} settings={settings} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* ── MARKS IMPORT TAB ── */}
      {activeTab === "marks" && (
        <MarksImport />
      )}

      {/* ── STUDENTS IMPORT TAB ── */}
      {activeTab === "import" && (
        <div>
          {importMsg && <div style={{ background:"#dcfce7", color:"#166534", border:"1px solid #bbf7d0", borderRadius:8, padding:"12px 16px", marginBottom:16, fontSize:13 }}>{importMsg}</div>}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20, marginBottom:20 }}>
            <div style={uiCard}>
              <div style={uiCardHead}>📂 Upload Excel / Google Sheets</div>
              <div style={{ padding:20 }}>
                <p style={{ fontSize:13, color:"#6b7e96", marginBottom:14 }}>In Google Sheets: <strong>File → Download → Microsoft Excel (.xlsx)</strong></p>
                <div onClick={() => fileRef.current.click()} style={{ border:"2.5px dashed #d1dbe8", borderRadius:10, padding:"32px 20px", textAlign:"center", cursor:"pointer", background:"#f8fafd" }}
                  onDragOver={e=>{e.preventDefault();e.currentTarget.style.borderColor="#2563a8";}}
                  onDragLeave={e=>{e.currentTarget.style.borderColor="#d1dbe8";}}
                  onDrop={e=>{e.preventDefault();e.currentTarget.style.borderColor="#d1dbe8";const f=e.dataTransfer.files[0];if(f)handleFile({target:{files:[f]}});}}>
                  <div style={{ fontSize:36, marginBottom:8 }}>📊</div>
                  <p style={{ fontSize:13, color:"#6b7e96" }}><strong style={{ color:"#2563a8" }}>Click to browse</strong> or drag & drop</p>
                  <p style={{ fontSize:11, color:"#aaa", marginTop:4 }}>.xlsx or .xls</p>
                </div>
                <input ref={fileRef} type="file" accept=".xlsx,.xls" style={{ display:"none" }} onChange={handleFile} />
              </div>
            </div>
            <div style={uiCard}>
              <div style={uiCardHead}>ℹ️ Expected Format</div>
              <div style={{ padding:20, fontSize:13, color:"#6b7e96" }}>
                <p style={{ marginBottom:12 }}>Column headers in <strong>row 1</strong>:</p>
                {[["Name","Required"],["Class","e.g. P.7A"],["Sex / Gender","M or F"],["House","House name"]].map(([c,d])=>(
                  <div key={c} style={{ display:"flex", gap:10, marginBottom:6 }}><span style={{ fontWeight:700, color:"#1a3a5c", minWidth:80 }}>{c}</span><span>{d}</span></div>
                ))}
              </div>
            </div>
          </div>
          {xlsHeaders.length > 0 && (
            <div style={uiCard}>
              <div style={uiCardHead}>🗂️ Map Columns — {xlsRows.length} rows</div>
              <div style={{ padding:20 }}>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, maxWidth:540, marginBottom:20 }}>
                  {[["name","Name (required)"],["class","Class"],["sex","Sex / Gender"],["house","House"]].map(([field,label])=>(
                    <div key={field}><label style={lbl}>{label}</label>
                      <select value={mapping[field]||""} onChange={e=>setMapping(m=>({...m,[field]:e.target.value}))} style={inp}>
                        <option value="">— not mapped —</option>
                        {xlsHeaders.map(h=><option key={h} value={h}>{h}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
                <div style={{ overflowX:"auto", marginBottom:20 }}>
                  <table style={{ borderCollapse:"collapse", fontSize:12, whiteSpace:"nowrap" }}>
                    <thead><tr style={{ background:"#f0f4f8" }}>{xlsHeaders.map(h=><th key={h} style={{ padding:"6px 12px", border:"1px solid #d1dbe8", fontWeight:700, color:"#6b7e96" }}>{h}</th>)}</tr></thead>
                    <tbody>{xlsRows.slice(0,5).map((row,i)=><tr key={i}>{xlsHeaders.map(h=><td key={h} style={{ padding:"6px 12px", border:"1px solid #d1dbe8" }}>{row[h]}</td>)}</tr>)}</tbody>
                  </table>
                </div>
                <div style={{ display:"flex", gap:10 }}>
                  <button onClick={confirmImport} style={btnPrimary}>✅ Import {xlsRows.length} Students</button>
                  <button onClick={()=>{setXlsRows([]);setXlsHeaders([]);}} style={btnOutline}>Cancel</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── MARKS IMPORT COMPONENT ─────────────────────────────────
function MarksImport() {
  const [students, setStudents] = useState([]);
  const [classes,  setClasses]  = useState([]);
  const [cls,      setCls]      = useState("");
  const [subjects, setSubjects] = useState([]);
  const [marks,    setMarks]    = useState({});
  const [saving,   setSaving]   = useState(false);
  const [msg,      setMsg]      = useState("");

  useEffect(() => {
    fetch(`${BASE}/students`).then(r=>r.json()).then(d => {
      setStudents(d);
      setClasses([...new Set(d.map(s=>s.class).filter(Boolean))].sort());
    });
    fetch(`${BASE}/subjects`).then(r=>r.json()).then(setSubjects);
  }, []);

  const filtered = cls ? students.filter(s => s.class === cls) : students;

  useEffect(() => {
    const m = {};
    filtered.forEach(s => {
      m[s.id] = {};
      subjects.forEach(subj => {
        m[s.id][subj] = {
          botMk: s.marks?.[subj]?.botMk ?? "",
          mtMk:  s.marks?.[subj]?.mtMk  ?? "",
          eotMk: s.marks?.[subj]?.eotMk ?? "",
        };
      });
    });
    setMarks(m);
  }, [cls, students, subjects]);

  const setMark = (sid, subj, key, val) => {
    setMarks(prev => ({
      ...prev,
      [sid]: { ...prev[sid], [subj]: { ...(prev[sid]?.[subj]||{}), [key]: val } }
    }));
  };

  const saveAll = async () => {
    setSaving(true); setMsg("");
    for (const s of filtered) {
      await fetch(`const API = import.meta.env.VITE_API_URL || "http://localhost:4000";/api/students/${s.id}`, {
        method:"PUT",
        headers:{"Content-Type":"application/json"},
        body: JSON.stringify({ marks: marks[s.id] || {} })
      });
    }
    setSaving(false);
    setMsg(`✅ Marks saved for ${filtered.length} students!`);
  };

  return (
    <div>
      {msg && <div style={{ background:"#dcfce7", color:"#166534", border:"1px solid #bbf7d0", borderRadius:8, padding:"12px 16px", marginBottom:16, fontSize:13 }}>{msg}</div>}

      <div style={{ display:"flex", gap:12, marginBottom:20, alignItems:"center", flexWrap:"wrap" }}>
        <select value={cls} onChange={e => setCls(e.target.value)} style={{ padding:"9px 12px", border:"1.5px solid #d1dbe8", borderRadius:7, fontSize:13, minWidth:160 }}>
          <option value="">— Select a Class —</option>
          {classes.map(c => <option key={c}>{c}</option>)}
        </select>
        <span style={{ fontSize:13, color:"#6b7e96" }}>{filtered.length} students</span>
        <button onClick={saveAll} disabled={saving} style={{ marginLeft:"auto", padding:"9px 20px", background:"#2563a8", color:"#fff", border:"none", borderRadius:7, fontSize:13, fontWeight:600, cursor:"pointer" }}>
          {saving ? "Saving…" : "💾 Save All Marks"}
        </button>
      </div>

      {filtered.length === 0 && (
        <div style={{ padding:32, textAlign:"center", color:"#6b7e96", background:"#fff", borderRadius:10, border:"1px solid #d1dbe8" }}>
          Select a class above to start entering marks.
        </div>
      )}

      {filtered.length > 0 && (
        <div style={{ overflowX:"auto", background:"#fff", borderRadius:10, border:"1px solid #d1dbe8" }}>
          <table style={{ borderCollapse:"collapse", fontSize:12, whiteSpace:"nowrap" }}>
            <thead>
              <tr style={{ background:"#f0f4f8" }}>
                <th style={{ padding:"8px 14px", border:"1px solid #d1dbe8", fontWeight:700, color:"#6b7e96", position:"sticky", left:0, background:"#f0f4f8", minWidth:160, zIndex:2 }}>Student</th>
                {subjects.map(subj => (
                  <th key={subj} colSpan={3} style={{ padding:"8px 12px", border:"1px solid #d1dbe8", fontWeight:700, color:"#1a3a5c", textAlign:"center", minWidth:180 }}>{subj}</th>
                ))}
              </tr>
              <tr style={{ background:"#fafbfd" }}>
                <th style={{ padding:"6px 14px", border:"1px solid #d1dbe8", position:"sticky", left:0, background:"#fafbfd", zIndex:2 }}></th>
                {subjects.map(subj => (
                  ["BOT","MT","EOT"].map(t => (
                    <th key={subj+t} style={{ padding:"6px 8px", border:"1px solid #d1dbe8", fontWeight:600, color:"#6b7e96", textAlign:"center", minWidth:58 }}>{t}</th>
                  ))
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, i) => (
                <tr key={s.id} style={{ background: i%2===0?"#fff":"#fafbfd" }}>
                  <td style={{ padding:"6px 14px", border:"1px solid #d1dbe8", fontWeight:600, color:"#1a3a5c", position:"sticky", left:0, background:i%2===0?"#fff":"#fafbfd", zIndex:1 }}>{s.name}</td>
                  {subjects.map(subj => (
                    ["botMk","mtMk","eotMk"].map(key => (
                      <td key={subj+key} style={{ padding:"4px 6px", border:"1px solid #d1dbe8", textAlign:"center" }}>
                        <input
                          type="number" min="0" max="100"
                          value={marks[s.id]?.[subj]?.[key] ?? ""}
                          onChange={e => setMark(s.id, subj, key, e.target.value)}
                          style={{ width:52, padding:"4px 6px", border:"1px solid #d1dbe8", borderRadius:4, fontSize:12, textAlign:"center" }}
                        />
                      </td>
                    ))
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── REPORT CARD REACT COMPONENT ────────────────────────────
function ReportCard({ s, settings }) {
  const subjects = settings.subjects || [];
  const marks    = s.marks || {};
  const rows     = subjects.map(subj => ({ subj, ...(marks[subj]||{}) })).filter(r => r.botMk||r.mtMk||r.eotMk);

  const sumMk  = (key) => rows.reduce((a,r) => a+(parseFloat(r[key])||0), 0);
  const n      = rows.length || 1;
  const botTotal = sumMk("botMk"); const botAgg = sumMk("botAgg");
  const mtTotal  = sumMk("mtMk");  const mtAgg  = sumMk("mtAgg");
  const eotTotal = sumMk("eotMk"); const eotAgg = sumMk("eotAgg");
  const termLabel = settings.term==="ONE"?"T1":settings.term==="TWO"?"T2":"T3";
  const B = "1px solid #999";

  return (
    <div style={{ width:"200mm", background:"#f9d6dc", fontFamily:"Arial, sans-serif", padding:"8mm 10mm", boxSizing:"border-box" }}>
      <div style={{ textAlign:"center", marginBottom:"3mm" }}>
        <div style={{ fontSize:"22pt", fontWeight:900, letterSpacing:"0.5px" }}>STANDARD JUNIOR NTUNGAMO</div>
        <div style={{ fontSize:"8pt" }}>RUKUNGIRI ROAD, P.O BOX 146, NTUNGAMO</div>
        <div style={{ fontSize:"8pt" }}>TEL:0772670106/0753711301</div>
        <div style={{ fontSize:"9.5pt", fontWeight:700, marginTop:"2mm", textDecoration:"underline" }}>
          PRIMARY LEVEL END OF TERM REPORT {settings.year} {termLabel}
        </div>
      </div>

      <div style={{ display:"flex", gap:"4mm", marginBottom:"3mm", alignItems:"flex-start" }}>
        <div style={{ display:"flex", flexDirection:"column", alignItems:"center", flexShrink:0 }}>
          <div style={{ fontSize:"8pt", fontWeight:700, marginBottom:"0.5mm" }}>{s._calc?.position||""}</div>
          {s.photoUrl
            ? <img src={`const API = import.meta.env.VITE_API_URL || "http://localhost:4000";${s.photoUrl}`} alt={s.name} style={{ width:"20mm", height:"24mm", objectFit:"cover", border:B }} />
            : <div style={{ width:"20mm", height:"24mm", border:B, background:"#fff" }}></div>
          }
        </div>
        <div style={{ flex:1, fontSize:"8.5pt" }}>
          <div style={{ fontSize:"11pt", fontWeight:900, marginBottom:"2mm" }}>{s.name}</div>
          <div style={{ marginBottom:"1.5mm" }}><span style={{ fontWeight:700 }}>Class </span><span style={{ borderBottom:"1px solid #555", display:"inline-block", minWidth:"18mm" }}>{s.class||""}</span></div>
          <div style={{ marginBottom:"1.5mm" }}><span style={{ fontWeight:700 }}>Sex </span><span style={{ borderBottom:"1px solid #555", display:"inline-block", minWidth:"8mm" }}>{s.sex||""}</span></div>
          <div><span style={{ fontWeight:700 }}>House </span><span style={{ borderBottom:"1px solid #555", display:"inline-block", minWidth:"18mm" }}>{s.house||""}</span></div>
        </div>
        <div style={{ border:B, background:"#fff", flexShrink:0, minWidth:"45mm" }}>
          <div style={{ textAlign:"center", fontWeight:700, fontSize:"8.5pt", borderBottom:B, padding:"1.5mm 3mm", background:"#ece0e2" }}>POSITIONING</div>
          <div style={{ display:"flex", borderBottom:B }}>
            <div style={{ flex:1, borderRight:B, padding:"1.5mm 2mm", fontWeight:700, fontSize:"7.5pt" }}>POSITION (CLASS)</div>
            <div style={{ flex:1, padding:"1.5mm 2mm", fontWeight:700, fontSize:"8pt", textAlign:"center" }}>{s._calc?.position||""} out of {s._calc?.outOf||""}</div>
          </div>
        </div>
      </div>

      <table style={{ width:"100%", borderCollapse:"collapse", fontSize:"7.5pt", marginBottom:"2mm" }}>
        <thead>
          <tr style={{ background:"#e8c0c6" }}>
            <th style={TH("left","22mm")}>SUBJECT</th>
            <th style={TH("center")} colSpan={2}>BOT</th>
            <th style={TH("center")} colSpan={2}>MT</th>
            <th style={TH("center")} colSpan={2}>EOT</th>
            <th style={TH("center")} colSpan={2}>FINAL</th>
            <th style={TH("center","30mm")}>TEACHER COMMENTS</th>
            <th style={TH("center","12mm")}>INITIALS</th>
          </tr>
          <tr style={{ background:"#eedcde" }}>
            <th style={TH("left","22mm")}></th>
            <th style={TH("center","9mm")}>MK</th><th style={TH("center","8mm")}>AG</th>
            <th style={TH("center","9mm")}>MK</th><th style={TH("center","8mm")}>AG</th>
            <th style={TH("center","9mm")}>MK</th><th style={TH("center","8mm")}>AG</th>
            <th style={TH("center","9mm")}>MK</th><th style={TH("center","8mm")}>AG</th>
            <th style={TH("center")}></th>
            <th style={TH("center")}></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r,i) => (
            <tr key={r.subj} style={{ background:i%2===0?"#fff8f9":"#fff" }}>
              <td style={TD("left",true)}>{r.subj}</td>
              <td style={TD("center")}>{r.botMk||""}</td><td style={TD("center")}>{r.botAgg||""}</td>
              <td style={TD("center")}>{r.mtMk||""}</td><td style={TD("center")}>{r.mtAgg||""}</td>
              <td style={TD("center")}>{r.eotMk||""}</td><td style={TD("center")}>{r.eotAgg||""}</td>
              <td style={TD("center",false,true)}>{r.eotMk||""}</td>
              <td style={TD("center",false,true)}>{r.eotAgg||""}</td>
              <td style={TD("left")}>{r.comment||""}</td>
              <td style={TD("center")}>{r.initials||""}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <table style={{ width:"100%", borderCollapse:"collapse", fontSize:"7.5pt", marginBottom:"2mm" }}>
        <thead>
          <tr style={{ background:"#e8c0c6" }}>
            <th style={TH("center","28mm")} colSpan={2}>SUMMARY OF TERM PERFORMNCE</th>
            <th style={TH("center")}>BOT</th>
            <th style={TH("center")}>MT</th>
            <th style={TH("center")}>EOT</th>
            <th style={TH("center")}>FINAL</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["TOTAL",     botTotal,                    mtTotal,                    eotTotal,                    eotTotal],
            ["AVERAGE",   (botTotal/n).toFixed(2),     (mtTotal/n).toFixed(2),     (eotTotal/n).toFixed(2),     (eotTotal/n).toFixed(2)],
            ["AGGREGATE", botAgg,                      mtAgg,                      eotAgg,                      eotAgg],
            ["DIVISION",  "—",                         "—",                        s._calc?.division||"—",      s._calc?.division||"—"],
          ].map(([param,b,m,e,f]) => (
            <tr key={param}>
              <td style={TD("left",true,"",true)} colSpan={2}>{param}</td>
              <td style={TD("center")}>{b}</td>
              <td style={TD("center")}>{m}</td>
              <td style={TD("center")}>{e}</td>
              <td style={{ ...TD("center"), fontWeight:700 }}>{f}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <table style={{ width:"100%", borderCollapse:"collapse", fontSize:"7pt", marginBottom:"2mm" }}>
        <tbody>
          <tr>
            <td style={{ border:"1px solid #999", padding:"1mm 2mm", fontWeight:700, fontSize:"7.5pt", background:"#eedcde", width:"24mm" }}>GRADING SYSTEM</td>
            {[["D1","85-100"],["D2","70-84"],["D3","55-69"],["D4","40-54"],["D5","30-39"],["D6","20-29"],["D7","10-19"],["D8","5-9"],["D9","0-4"]].map(([g,r]) => (
              <td key={g} style={{ border:"1px solid #999", padding:"1mm 2mm", textAlign:"center", background:"#fff" }}>
                <div style={{ fontWeight:700 }}>{g}</div><div>{r}</div>
              </td>
            ))}
          </tr>
        </tbody>
      </table>

      <div style={{ border:"1px solid #999", padding:"2mm 3mm", marginBottom:"2mm", background:"#fff", fontSize:"8.5pt" }}>
        <div style={{ fontWeight:700, marginBottom:"1mm" }}>Conduct Report</div>
        <div style={{ borderBottom:"1px solid #555", minHeight:"8mm", fontStyle:"italic" }}>{s.conduct?.punctuality||""}</div>
      </div>

      <div style={{ border:"1px solid #999", padding:"2mm 3mm", marginBottom:"2mm", background:"#fff", fontSize:"8.5pt" }}>
        <div style={{ fontWeight:700, marginBottom:"1mm" }}>Class Teacher's Comments</div>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end" }}>
          <div style={{ fontStyle:"italic", flex:1, minHeight:"8mm" }}>{s.ctComment||""}</div>
          <div style={{ textAlign:"center", marginLeft:"4mm", flexShrink:0 }}>
            <div style={{ fontSize:"7.5pt", marginBottom:"1mm" }}>Signature</div>
            <div style={{ borderBottom:"1px solid #555", width:"30mm" }}></div>
          </div>
        </div>
      </div>

      <div style={{ border:"1px solid #999", padding:"2mm 3mm", marginBottom:"3mm", background:"#fff", fontSize:"8.5pt" }}>
        <div style={{ fontWeight:700, marginBottom:"1mm" }}>Head Teacher's Comments</div>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end" }}>
          <div style={{ fontStyle:"italic", flex:1, minHeight:"8mm" }}>{s.htComment||""}</div>
          <div style={{ textAlign:"center", marginLeft:"4mm", flexShrink:0 }}>
            <div style={{ fontSize:"7.5pt", marginBottom:"1mm" }}>Signature</div>
            <div style={{ borderBottom:"1px solid #555", width:"30mm" }}></div>
          </div>
        </div>
      </div>

      <div style={{ fontSize:"8.5pt", marginBottom:"1.5mm" }}>
        <span style={{ fontWeight:700 }}>Next Term Starts </span>
        <span style={{ borderBottom:"1px solid #555", display:"inline-block", minWidth:"28mm", marginRight:"6mm" }}>{settings.termStart}</span>
        <span style={{ fontWeight:700 }}>And Ends </span>
        <span style={{ borderBottom:"1px solid #555", display:"inline-block", minWidth:"28mm" }}>{settings.termEnd}</span>
      </div>
      <div style={{ fontSize:"7.5pt", textAlign:"center", marginBottom:12 }}>
        THIS REPORT IS NOT VALID WITHOUT THE HEADTEACHER'S STAMP AND SIGNATURE
      </div>
      <div style={{ textAlign:"center", fontSize:"9pt", fontStyle:"italic", letterSpacing:"3px" }}>EXPLORE THE HEIGHT</div>
    </div>
  );
}

// ── HTML STRING VERSION for printing ──────────────────────
function buildCardHTML(s, settings) {
  const subjects = settings.subjects || [];
  const marks    = s.marks || {};
  const rows     = subjects.map(subj => ({ subj, ...(marks[subj]||{}) })).filter(r => r.botMk||r.mtMk||r.eotMk);
  const sumMk    = (key) => rows.reduce((a,r) => a+(parseFloat(r[key])||0), 0);
  const n        = rows.length || 1;
  const botTotal = sumMk("botMk"); const botAgg = sumMk("botAgg");
  const mtTotal  = sumMk("mtMk");  const mtAgg  = sumMk("mtAgg");
  const eotTotal = sumMk("eotMk"); const eotAgg = sumMk("eotAgg");
  const termLabel = settings.term==="ONE"?"T1":settings.term==="TWO"?"T2":"T3";
  const div = s._calc?.division || "—";
  const border = "1px solid #999";

  const thStyle = (align="center", extra="") =>
    `border:${border};padding:1.5mm 2mm;font-weight:700;font-size:7.5pt;text-align:${align};background:#e8c0c6;${extra}`;
  const tdStyle = (align="center", bold=false, extra="") =>
    `border:${border};padding:1.5mm 2mm;font-size:7.5pt;text-align:${align};${bold?"font-weight:700;":""}background:#fff;${extra}`;

  const markRows = rows.map((r,i) => `
    <tr style="background:${i%2===0?"#fff8f9":"#fff"}">
      <td style="${tdStyle("left",true)}">${r.subj}</td>
      <td style="${tdStyle()}">${r.botMk||""}</td><td style="${tdStyle()}">${r.botAgg||""}</td>
      <td style="${tdStyle()}">${r.mtMk||""}</td><td style="${tdStyle()}">${r.mtAgg||""}</td>
      <td style="${tdStyle()}">${r.eotMk||""}</td><td style="${tdStyle()}">${r.eotAgg||""}</td>
      <td style="${tdStyle("center",true)}">${r.eotMk||""}</td>
      <td style="${tdStyle("center",true)}">${r.eotAgg||""}</td>
      <td style="${tdStyle("left")}">${r.comment||""}</td>
      <td style="${tdStyle()}">${r.initials||""}</td>
    </tr>`).join("");

  const summaryRows = [
    ["TOTAL",     botTotal,                  mtTotal,                  eotTotal,                  eotTotal],
    ["AVERAGE",   (botTotal/n).toFixed(2),   (mtTotal/n).toFixed(2),   (eotTotal/n).toFixed(2),   (eotTotal/n).toFixed(2)],
    ["AGGREGATE", botAgg,                    mtAgg,                    eotAgg,                    eotAgg],
    ["DIVISION",  "—",                       "—",                      div,                       div],
  ].map(([p,b,m,e,f]) => `
    <tr>
      <td colspan="2" style="${tdStyle("left",true,"background:#eedcde;")}">${p}</td>
      <td style="${tdStyle()}">${b}</td>
      <td style="${tdStyle()}">${m}</td>
      <td style="${tdStyle()}">${e}</td>
      <td style="${tdStyle("center",true)}">${f}</td>
    </tr>`).join("");

  const gradingCells = [["D1","85-100"],["D2","70-84"],["D3","55-69"],["D4","40-54"],["D5","30-39"],["D6","20-29"],["D7","10-19"],["D8","5-9"],["D9","0-4"]]
    .map(([g,r]) => `<td style="border:${border};padding:1mm 2mm;text-align:center;font-size:7pt;background:#fff;"><div style="font-weight:700;">${g}</div><div>${r}</div></td>`).join("");

  const photoHTML = s.photoUrl
    ? `<img src="const API = import.meta.env.VITE_API_URL || "http://localhost:4000";${s.photoUrl}" style="width:20mm;height:24mm;object-fit:cover;border:${border};" />`
    : `<div style="width:20mm;height:24mm;border:${border};background:#fff;"></div>`;

  return `
  <div style="width:200mm;background:#f9d6dc;font-family:Arial,sans-serif;padding:8mm 10mm;box-sizing:border-box;page-break-after:always;break-after:page;">
    <div style="text-align:center;margin-bottom:3mm;">
      <div style="font-size:22pt;font-weight:900;">STANDARD JUNIOR NTUNGAMO</div>
      <div style="font-size:8pt;">RUKUNGIRI ROAD, P.O BOX 146, NTUNGAMO</div>
      <div style="font-size:8pt;">TEL:0772670106/0753711301</div>
      <div style="font-size:9.5pt;font-weight:700;margin-top:2mm;text-decoration:underline;">
        PRIMARY LEVEL END OF TERM REPORT ${settings.year} ${termLabel}
      </div>
    </div>
    <div style="display:flex;gap:4mm;margin-bottom:3mm;align-items:flex-start;">
      <div style="display:flex;flex-direction:column;align-items:center;flex-shrink:0;">
        <div style="font-size:8pt;font-weight:700;margin-bottom:1mm;">${s._calc?.position||""}</div>
        ${photoHTML}
      </div>
      <div style="flex:1;font-size:8.5pt;">
        <div style="font-size:11pt;font-weight:900;margin-bottom:2mm;">${s.name}</div>
        <div style="margin-bottom:1.5mm;"><span style="font-weight:700;">Class </span><span style="border-bottom:1px solid #555;display:inline-block;min-width:18mm;">${s.class||""}</span></div>
        <div style="margin-bottom:1.5mm;"><span style="font-weight:700;">Sex </span><span style="border-bottom:1px solid #555;display:inline-block;min-width:8mm;">${s.sex||""}</span></div>
        <div><span style="font-weight:700;">House </span><span style="border-bottom:1px solid #555;display:inline-block;min-width:18mm;">${s.house||""}</span></div>
      </div>
      <div style="border:${border};background:#fff;flex-shrink:0;min-width:45mm;">
        <div style="text-align:center;font-weight:700;font-size:8.5pt;border-bottom:${border};padding:1.5mm 3mm;background:#ece0e2;">POSITIONING</div>
        <div style="display:flex;border-bottom:${border};">
          <div style="flex:1;border-right:${border};padding:1.5mm 2mm;font-weight:700;font-size:7.5pt;">POSITION (CLASS)</div>
          <div style="flex:1;padding:1.5mm 2mm;font-weight:700;font-size:8pt;text-align:center;">${s._calc?.position||""} out of ${s._calc?.outOf||""}</div>
        </div>
      </div>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:7.5pt;margin-bottom:2mm;">
      <thead>
        <tr style="background:#e8c0c6;">
          <th style="${thStyle("left","width:22mm;")}">SUBJECT</th>
          <th style="${thStyle()}" colspan="2">BOT</th>
          <th style="${thStyle()}" colspan="2">MT</th>
          <th style="${thStyle()}" colspan="2">EOT</th>
          <th style="${thStyle()}" colspan="2">FINAL</th>
          <th style="${thStyle("center","width:30mm;")}">TEACHER COMMENTS</th>
          <th style="${thStyle("center","width:12mm;")}">INITIALS</th>
        </tr>
        <tr style="background:#eedcde;">
          <th style="${thStyle("left")}"></th>
          <th style="${thStyle("center","width:9mm;")}">MK</th><th style="${thStyle("center","width:8mm;")}">AG</th>
          <th style="${thStyle("center","width:9mm;")}">MK</th><th style="${thStyle("center","width:8mm;")}">AG</th>
          <th style="${thStyle("center","width:9mm;")}">MK</th><th style="${thStyle("center","width:8mm;")}">AG</th>
          <th style="${thStyle("center","width:9mm;")}">MK</th><th style="${thStyle("center","width:8mm;")}">AG</th>
          <th style="${thStyle()}"></th><th style="${thStyle()}"></th>
        </tr>
      </thead>
      <tbody>${markRows}</tbody>
    </table>
    <table style="width:100%;border-collapse:collapse;font-size:7.5pt;margin-bottom:2mm;">
      <thead>
        <tr style="background:#e8c0c6;">
          <th colspan="2" style="${thStyle("center")}">SUMMARY OF TERM PERFORMNCE</th>
          <th style="${thStyle()}">BOT</th><th style="${thStyle()}">MT</th>
          <th style="${thStyle()}">EOT</th><th style="${thStyle()}">FINAL</th>
        </tr>
      </thead>
      <tbody>${summaryRows}</tbody>
    </table>
    <table style="width:100%;border-collapse:collapse;font-size:7pt;margin-bottom:2mm;">
      <tbody><tr>
        <td style="border:${border};padding:1mm 2mm;font-weight:700;font-size:7.5pt;background:#eedcde;width:24mm;">GRADING SYSTEM</td>
        ${gradingCells}
      </tr></tbody>
    </table>
    <div style="border:${border};padding:2mm 3mm;margin-bottom:2mm;background:#fff;font-size:8.5pt;">
      <div style="font-weight:700;margin-bottom:1mm;">Conduct Report</div>
      <div style="border-bottom:1px solid #555;min-height:8mm;font-style:italic;">${s.conduct?.punctuality||""}</div>
    </div>
    <div style="border:${border};padding:2mm 3mm;margin-bottom:2mm;background:#fff;font-size:8.5pt;">
      <div style="font-weight:700;margin-bottom:1mm;">Class Teacher's Comments</div>
      <div style="display:flex;justify-content:space-between;align-items:flex-end;">
        <div style="font-style:italic;flex:1;min-height:8mm;">${s.ctComment||""}</div>
        <div style="text-align:center;margin-left:4mm;flex-shrink:0;">
          <div style="font-size:7.5pt;margin-bottom:1mm;">Signature</div>
          <div style="border-bottom:1px solid #555;width:30mm;"></div>
        </div>
      </div>
    </div>
    <div style="border:${border};padding:2mm 3mm;margin-bottom:3mm;background:#fff;font-size:8.5pt;">
      <div style="font-weight:700;margin-bottom:1mm;">Head Teacher's Comments</div>
      <div style="display:flex;justify-content:space-between;align-items:flex-end;">
        <div style="font-style:italic;flex:1;min-height:8mm;">${s.htComment||""}</div>
        <div style="text-align:center;margin-left:4mm;flex-shrink:0;">
          <div style="font-size:7.5pt;margin-bottom:1mm;">Signature</div>
          <div style="border-bottom:1px solid #555;width:30mm;"></div>
        </div>
      </div>
    </div>
    <div style="font-size:8.5pt;margin-bottom:1.5mm;">
      <span style="font-weight:700;">Next Term Starts </span>
      <span style="border-bottom:1px solid #555;display:inline-block;min-width:28mm;margin-right:6mm;">${settings.termStart}</span>
      <span style="font-weight:700;">And Ends </span>
      <span style="border-bottom:1px solid #555;display:inline-block;min-width:28mm;">${settings.termEnd}</span>
    </div>
    <div style="font-size:7.5pt;text-align:center;margin-bottom:14mm;">
      THIS REPORT IS NOT VALID WITHOUT THE HEADTEACHER'S STAMP AND SIGNATURE
    </div>
    <div style="text-align:center;font-size:9pt;font-style:italic;letter-spacing:3px;">EXPLORE THE HEIGHT</div>
  </div>`;
}

function TH(align="center", width="") {
  return { border:"1px solid #999", padding:"1.5mm 2mm", fontWeight:700, fontSize:"7.5pt", textAlign:align, background:"#e8c0c6", width:width||undefined };
}
function TD(align="center", bold=false, highlight=false, header=false) {
  return { border:"1px solid #999", padding:"1.5mm 2mm", fontSize:"7.5pt", textAlign:align, fontWeight:bold||highlight?"700":"400", background:header?"#eedcde":"#fff" };
}

const uiCard     = { background:"#fff", borderRadius:10, border:"1px solid #d1dbe8", boxShadow:"0 2px 12px rgba(26,58,92,0.10)", overflow:"hidden" };
const uiCardHead = { padding:"14px 20px", borderBottom:"1px solid #d1dbe8", fontWeight:700, color:"#1a3a5c", fontSize:15 };
const lbl        = { display:"block", fontSize:11, fontWeight:700, color:"#6b7e96", marginBottom:5, textTransform:"uppercase", letterSpacing:"0.5px" };
const inp        = { width:"100%", padding:"9px 12px", border:"1.5px solid #d1dbe8", borderRadius:7, fontSize:13, color:"#1a2535", background:"#fff" };
const btnPrimary = { padding:"9px 18px", background:"#2563a8", color:"#fff", border:"none", borderRadius:7, fontSize:13, fontWeight:600, cursor:"pointer" };
const btnOutline = { padding:"9px 18px", background:"transparent", border:"1.5px solid #d1dbe8", borderRadius:7, fontSize:13, fontWeight:600, color:"#1a2535", cursor:"pointer" };
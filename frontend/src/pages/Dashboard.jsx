import React, { useEffect, useState, useRef } from "react";
import { getStats, getStudents } from "../api";

const DIV_BG  = { "1":"#dcfce7","2":"#dbeafe","3":"#fef3c7","4":"#fce7f3","X":"#fee2e2" };
const DIV_TXT = { "1":"#166534","2":"#1e40af","3":"#92400e","4":"#9d174d","X":"#991b1b" };
const DIV_BAR = { "1":"#16a34a","2":"#2563eb","3":"#d97706","4":"#db2777","X":"#dc2626" };

export default function Dashboard() {
  const [students,     setStudents]     = useState([]);
  const [classes,      setClasses]      = useState([]);
  const [filterClass,  setFilterClass]  = useState("");
  const [filterDiv,    setFilterDiv]    = useState("");
  const [sortBy,       setSortBy]       = useState("name");
  const [search,       setSearch]       = useState("");
  const [activeMetric, setActiveMetric] = useState("all");
  const [openId,       setOpenId]       = useState(null);

  useEffect(() => {
    getStudents().then(d => {
      setStudents(d);
      setClasses([...new Set(d.map(s => s.class).filter(Boolean))].sort());
    });
  }, []);

  const total  = students.length;
  const d1     = students.filter(s => s._calc?.division === "1").length;
  const passed = students.filter(s => ["1","2","3","4"].includes(s._calc?.division)).length;
  const dx     = students.filter(s => s._calc?.division === "X").length;

  const divCounts = ["1","2","3","4","X"].reduce((acc, d) => {
    acc[d] = students.filter(s => s._calc?.division === d).length;
    return acc;
  }, {});

  const handleMetric = (key) => {
    setActiveMetric(key);
    if (key === "1") setFilterDiv("1");
    else if (key === "X") setFilterDiv("X");
    else if (key === "pass") setFilterDiv("");
    else setFilterDiv("");
  };

  function highlight(text, q) {
    if (!q) return text;
    const idx = text.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark style={{ background: "#fef3c7", color: "#92400e", borderRadius: 2 }}>{text.slice(idx, idx + q.length)}</mark>
        {text.slice(idx + q.length)}
      </>
    );
  }

  const filtered = students
    .filter(s => {
      if (search && !(s.name || "").toLowerCase().includes(search.toLowerCase())) return false;
      if (filterClass && s.class !== filterClass) return false;
      if (filterDiv && s._calc?.division !== filterDiv) return false;
      if (activeMetric === "1" && s._calc?.division !== "1") return false;
      if (activeMetric === "X" && s._calc?.division !== "X") return false;
      if (activeMetric === "pass" && !["1","2","3","4"].includes(s._calc?.division)) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "avg_desc") return (parseFloat(b._calc?.average) || 0) - (parseFloat(a._calc?.average) || 0);
      if (sortBy === "avg_asc")  return (parseFloat(a._calc?.average) || 0) - (parseFloat(b._calc?.average) || 0);
      if (sortBy === "agg")      return (parseFloat(a._calc?.aggregate) || 999) - (parseFloat(b._calc?.aggregate) || 999);
      if (sortBy === "pos")      return (parseInt(a._calc?.position) || 999) - (parseInt(b._calc?.position) || 999);
      return (a.name || "").localeCompare(b.name || "");
    });

  return (
    <div style={{ padding: 28 }}>
      <h1 style={{ fontSize: 20, fontWeight: 800, color: "#1a3a5c", marginBottom: 22 }}>Dashboard</h1>

      {/* Metric cards — clickable filters */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 20 }}>
        {[
          { key: "all",  label: "Total students",  value: total,   sub: "click to show all"  },
          { key: "1",    label: "Division 1",       value: d1,      sub: "click to filter"    },
          { key: "pass", label: "Passed (Div 1–4)", value: passed,  sub: "click to filter"    },
          { key: "X",    label: "Need support",     value: dx,      sub: "division X"         },
        ].map(({ key, label, value, sub }) => (
          <div
            key={key}
            onClick={() => handleMetric(key)}
            style={{
              background: "#f0f4f8", borderRadius: 10, padding: "16px 18px", cursor: "pointer",
              border: activeMetric === key ? "2px solid #2563a8" : "2px solid transparent",
              transition: "border-color 0.15s"
            }}
          >
            <div style={{ fontSize: 12, color: "#6b7e96", marginBottom: 4 }}>{label}</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: "#1a3a5c", lineHeight: 1 }}>{value}</div>
            <div style={{ fontSize: 11, color: "#aab4c0", marginTop: 4 }}>{sub}</div>
          </div>
        ))}
      </div>

      {/* Division bars — also clickable */}
      <div style={card}>
        <div style={cardHead}>Division breakdown — click a bar to filter</div>
        <div style={{ padding: "14px 18px" }}>
          {["1","2","3","4","X"].map(d => {
            const count = divCounts[d];
            const pct   = total ? Math.round((count / total) * 100) : 0;
            return (
              <div
                key={d}
                onClick={() => handleMetric(d === "X" ? "X" : d)}
                style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10, cursor: "pointer" }}
              >
                <span style={{ width: 64, fontSize: 12, fontWeight: 600, color: "#1a3a5c" }}>Division {d}</span>
                <div style={{ flex: 1, background: "#f0f4f8", borderRadius: 4, height: 8, overflow: "hidden" }}>
                  <div style={{ width: `${pct}%`, height: "100%", borderRadius: 4, background: DIV_BAR[d], transition: "width 0.5s ease" }} />
                </div>
                <span style={{ width: 28, fontSize: 12, textAlign: "right", color: "#1a3a5c", fontWeight: 600 }}>{count}</span>
                <span style={{ width: 34, fontSize: 11, color: "#6b7e96" }}>{pct}%</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Student table */}
      <div style={card}>
        <div style={{ ...cardHead, flexWrap: "wrap", gap: 8 }}>
          <span style={{ fontWeight: 700, color: "#1a3a5c", fontSize: 14 }}>
            Students <span style={{ fontWeight: 400, color: "#6b7e96", fontSize: 12 }}>({filtered.length} of {total})</span>
          </span>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <input
              type="text"
              placeholder="Search by name…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={searchInput}
            />
            <select value={filterClass} onChange={e => { setFilterClass(e.target.value); setActiveMetric("all"); }} style={sel}>
              <option value="">All classes</option>
              {classes.map(c => <option key={c}>{c}</option>)}
            </select>
            <select value={filterDiv} onChange={e => { setFilterDiv(e.target.value); setActiveMetric("all"); }} style={sel}>
              <option value="">All divisions</option>
              {["1","2","3","4","X"].map(d => <option key={d} value={d}>Division {d}</option>)}
            </select>
            <select value={sortBy} onChange={e => setSortBy(e.target.value)} style={sel}>
              <option value="name">Name A–Z</option>
              <option value="avg_desc">Average ↓</option>
              <option value="avg_asc">Average ↑</option>
              <option value="agg">Aggregate ↑</option>
              <option value="pos">Position</option>
            </select>
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          {filtered.length === 0 ? (
            <div style={{ padding: 32, textAlign: "center", fontSize: 13, color: "#6b7e96" }}>No students match</div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ background: "#f0f4f8" }}>
                  {["Name","Class","Division","Average","Aggregate","Position","Performance"].map(h => (
                    <th key={h} style={th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((s, i) => {
                  const d      = s._calc?.division;
                  const avg    = parseFloat(s._calc?.average) || 0;
                  const pct    = Math.min(100, avg);
                  const isOpen = openId === s.id;
                  const marks  = s.marks || {};

                  return (
                    <React.Fragment key={s.id}>
                      <tr
                        onClick={() => setOpenId(isOpen ? null : s.id)}
                        style={{
                          background: isOpen ? "#eff6ff" : i % 2 === 0 ? "#fff" : "#fafbfd",
                          cursor: "pointer",
                          transition: "background 0.1s"
                        }}
                      >
                        <td style={td}><strong>{highlight(s.name || "—", search)}</strong></td>
                        <td style={td}>{s.class || "—"}</td>
                        <td style={{ ...td, textAlign: "center" }}>
                          {d && DIV_BG[d]
                            ? <span style={{ background: DIV_BG[d], color: DIV_TXT[d], padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>Div {d}</span>
                            : <span style={{ color: "#aab4c0" }}>—</span>
                          }
                        </td>
                        <td style={{ ...td, textAlign: "right" }}>{s._calc?.average || "—"}</td>
                        <td style={{ ...td, textAlign: "right" }}>{s._calc?.aggregate || "—"}</td>
                        <td style={{ ...td, textAlign: "right", color: "#6b7e96" }}>
                          {s._calc?.position ? `${s._calc.position} / ${s._calc.outOf}` : "—"}
                        </td>
                        <td style={{ ...td, minWidth: 120 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <div style={{ flex: 1, background: "#f0f4f8", borderRadius: 4, height: 6, overflow: "hidden" }}>
                              <div style={{ width: `${pct}%`, height: "100%", borderRadius: 4, background: DIV_BAR[d] || "#aaa", transition: "width 0.4s" }} />
                            </div>
                            <span style={{ fontSize: 11, color: "#6b7e96", minWidth: 28 }}>{avg ? `${Math.round(avg)}%` : ""}</span>
                          </div>
                        </td>
                      </tr>

                      {/* Expandable subject breakdown */}
                      {isOpen && (
                        <tr>
                          <td colSpan={7} style={{ padding: 0, borderBottom: "1px solid #d1dbe8" }}>
                            <div style={{ padding: "16px 20px", background: "#f8fafd" }}>
                              <div style={{ fontSize: 12, fontWeight: 700, color: "#1a3a5c", marginBottom: 12 }}>
                                Subject breakdown — EOT marks
                              </div>
                              {Object.keys(marks).length === 0 ? (
                                <span style={{ fontSize: 12, color: "#6b7e96" }}>No marks recorded</span>
                              ) : (
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "8px 24px" }}>
                                  {Object.entries(marks).map(([subj, m]) => {
                                    const eot = parseFloat(m.eotMk) || 0;
                                    return (
                                      <div key={subj} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
                                        <span style={{ width: 120, color: "#6b7e96", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{subj}</span>
                                        <div style={{ flex: 1, background: "#e5e9ee", borderRadius: 3, height: 6, overflow: "hidden" }}>
                                          <div style={{ width: `${eot}%`, height: "100%", borderRadius: 3, background: "#2563a8" }} />
                                        </div>
                                        <span style={{ width: 28, textAlign: "right", fontWeight: 700, color: "#1a3a5c" }}>{eot || "—"}</span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        <div style={{ padding: "8px 16px", borderTop: "1px solid #d1dbe8", fontSize: 11, color: "#aab4c0" }}>
          Showing {filtered.length} of {total} students · click any row to see subject breakdown
        </div>
      </div>
    </div>
  );
}

const card        = { background: "#fff", borderRadius: 10, border: "1px solid #d1dbe8", boxShadow: "0 2px 12px rgba(26,58,92,0.08)", overflow: "hidden", marginBottom: 14 };
const cardHead    = { padding: "12px 16px", borderBottom: "1px solid #d1dbe8", fontWeight: 700, color: "#1a3a5c", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "space-between" };
const sel         = { padding: "5px 8px", border: "1px solid #d1dbe8", borderRadius: 6, fontSize: 12, color: "#1a2535", background: "#fff" };
const searchInput = { padding: "5px 10px", border: "1px solid #d1dbe8", borderRadius: 6, fontSize: 12, color: "#1a2535", background: "#fff", width: 180 };
const th          = { padding: "9px 14px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#6b7e96", textTransform: "uppercase", letterSpacing: "0.5px", borderBottom: "2px solid #d1dbe8" };
const td          = { padding: "9px 14px", borderBottom: "1px solid #d1dbe8", verticalAlign: "middle" };
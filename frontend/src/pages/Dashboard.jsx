import React, { useEffect, useState } from "react";
import { getStats, getStudents } from "../api";

const DIV_COLORS = { "1":"#dcfce7","2":"#dbeafe","3":"#fef3c7","4":"#fce7f3","X":"#fee2e2" };
const DIV_TEXT   = { "1":"#166534","2":"#1e40af","3":"#92400e","4":"#9d174d","X":"#991b1b" };
const DIV_BAR    = { "1":"#16a34a","2":"#2563eb","3":"#d97706","4":"#db2777","X":"#dc2626" };

function StatCard({ icon, value, label, bg }) {
  return (
    <div style={{
      background: "#fff", borderRadius: 10, padding: "20px 22px",
      boxShadow: "0 2px 12px rgba(26,58,92,0.10)", border: "1px solid #d1dbe8",
      display: "flex", alignItems: "center", gap: 16
    }}>
      <div style={{
        width: 46, height: 46, borderRadius: 10, background: bg,
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20
      }}>{icon}</div>
      <div>
        <div style={{ fontSize: 28, fontWeight: 800, color: "#1a3a5c", lineHeight: 1 }}>{value}</div>
        <div style={{ fontSize: 12, color: "#6b7e96", marginTop: 3 }}>{label}</div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [stats,  setStats]  = useState(null);
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    getStats().then(setStats);
    getStudents().then(d => setRecent(d.slice(0, 8)));
  }, []);

  if (!stats) return <div style={{ padding: 28, color: "#6b7e96" }}>Loading…</div>;

  return (
    <div style={{ padding: 28 }}>
      <h1 style={{ fontSize: 20, fontWeight: 800, color: "#1a3a5c", marginBottom: 22 }}>Dashboard</h1>

      {/* Stats row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16, marginBottom: 24 }}>
        <StatCard icon="👨‍🎓" value={stats.total}              label="Total Students"  bg="#dbeafe" />
        <StatCard icon="🏫"  value={stats.classCount}         label="Classes"         bg="#dcfce7" />
        <StatCard icon="🏆"  value={stats.divCounts?.["1"]||0} label="Division 1"      bg="#fef3c7" />
        <StatCard icon="📄"  value={stats.total}              label="Reports Ready"   bg="#ede9fe" />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>

        {/* Recent students */}
        <div style={{ background:"#fff", borderRadius:10, border:"1px solid #d1dbe8", boxShadow:"0 2px 12px rgba(26,58,92,0.10)", overflow:"hidden" }}>
          <div style={{ padding:"14px 20px", borderBottom:"1px solid #d1dbe8", fontWeight:700, color:"#1a3a5c" }}>
            📋 Recent Students
          </div>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
            <thead>
              <tr style={{ background:"#f0f4f8" }}>
                {["Name","Class","Division","Avg"].map(h => (
                  <th key={h} style={{ padding:"9px 14px", textAlign:"left", fontSize:11, fontWeight:700, color:"#6b7e96", textTransform:"uppercase", letterSpacing:"0.5px", borderBottom:"2px solid #d1dbe8" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recent.map(s => (
                <tr key={s.id}>
                  <td style={td}><strong>{s.name}</strong></td>
                  <td style={td}>{s.class}</td>
                  <td style={td}>
                    <span style={{ background: DIV_COLORS[s._calc?.division]||"#eee", color: DIV_TEXT[s._calc?.division]||"#333", padding:"2px 9px", borderRadius:20, fontSize:11, fontWeight:700 }}>
                      Div {s._calc?.division}
                    </span>
                  </td>
                  <td style={td}>{s._calc?.average}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Division bars */}
        <div style={{ background:"#fff", borderRadius:10, border:"1px solid #d1dbe8", boxShadow:"0 2px 12px rgba(26,58,92,0.10)", padding:20 }}>
          <div style={{ fontWeight:700, color:"#1a3a5c", marginBottom:18 }}>📈 Division Summary</div>
          {["1","2","3","4","X"].map(d => {
            const count = stats.divCounts?.[d] || 0;
            const pct   = stats.total ? Math.round((count / stats.total) * 100) : 0;
            return (
              <div key={d} style={{ marginBottom: 14 }}>
                <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, fontWeight:600, marginBottom:5 }}>
                  <span>Division {d}</span>
                  <span style={{ color:"#6b7e96" }}>{count} students ({pct}%)</span>
                </div>
                <div style={{ background:"#f0f4f8", borderRadius:4, height:9, overflow:"hidden" }}>
                  <div style={{ background: DIV_BAR[d], width:`${pct}%`, height:"100%", borderRadius:4, transition:"width 0.6s ease" }} />
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </div>
  );
}

const td = { padding:"9px 14px", borderBottom:"1px solid #d1dbe8", verticalAlign:"middle" };

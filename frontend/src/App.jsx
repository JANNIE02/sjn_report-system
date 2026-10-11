import React from "react";
import { Routes, Route, NavLink, useLocation } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Students  from "./pages/Students";
import Reports   from "./pages/Reports";
import Settings  from "./pages/Settings";
import ClassManager from "./pages/Classmanager";
import Landing from "./pages/Landing";

const NAV = [
  { to: "/dashboard", icon: "📊", label: "Dashboard" },
  { to: "/students", icon: "👨‍🎓", label: "Students"  },
  { to: "/reports",  icon: "📄", label: "Reports"   },
  { to: "/settings", icon: "⚙️",  label: "Settings"  },
  { to: "/classmanager", icon: "🏫", label: "Class Manager" },
];

export default function App() {
  const { pathname } = useLocation();

  // The welcome screen is shown on its own, without the sidebar.
  if (pathname === "/") return <Landing />;

  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>

      {/* ── SIDEBAR ── */}
      <aside style={{
        width: 220, background: "#1a3a5c", display: "flex",
        flexDirection: "column", position: "fixed", top: 0, bottom: 0, left: 0, zIndex: 100
      }}>
        {/* Logo */}
        <div style={{
          padding: "24px 18px 16px", borderBottom: "1px solid rgba(255,255,255,0.1)",
          textAlign: "center"
        }}>
          <div style={{
            width: 52, height: 52, borderRadius: "50%", background: "#e8a020",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 20, fontWeight: 900, color: "#1a3a5c", margin: "0 auto 10px"
          }}>SJN</div>
          <div style={{ color: "#fff", fontSize: 13, fontWeight: 700, lineHeight: 1.4 }}>
            Standard Junior<br />Ntungamo
          </div>
          <div style={{ color: "rgba(255,255,255,0.4)", fontSize: 10, marginTop: 4 }}>
            Report Generator v3
          </div>
        </div>

        {/* Nav links */}
        <nav style={{ flex: 1, paddingTop: 12 }}>
          {NAV.map(n => (
            <NavLink key={n.to} to={n.to} end={n.to === "/"} style={({ isActive }) => ({
              display: "flex", alignItems: "center", gap: 10,
              padding: "11px 20px", fontSize: 13, color: isActive ? "#fff" : "rgba(255,255,255,0.65)",
              fontWeight: isActive ? 600 : 400,
              borderLeft: `3px solid ${isActive ? "#e8a020" : "transparent"}`,
              background: isActive ? "rgba(255,255,255,0.10)" : "transparent",
              transition: "all 0.18s"
            })}>
              <span>{n.icon}</span> {n.label}
            </NavLink>
          ))}
        </nav>

        <div style={{
          padding: "14px 18px", borderTop: "1px solid rgba(255,255,255,0.1)",
          color: "rgba(255,255,255,0.3)", fontSize: 10
        }}>
          &copy; 2026 SJN. All rights reserved.
        </div>
      </aside>

      {/* ── MAIN ── */}
      <div style={{ marginLeft: 220, flex: 1 }}>
        <Routes>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/students" element={<Students />}  />
          <Route path="/reports"  element={<Reports />}   />
          <Route path="/settings" element={<Settings />}  />
          <Route path="/classmanager" element={<ClassManager />} />

        </Routes>
      </div>
    </div>
  );
}

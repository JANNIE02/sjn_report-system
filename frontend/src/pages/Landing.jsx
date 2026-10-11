import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getStats, getSettings } from "../api";

const LINKS = [
  { to: "/reports",      title: "Report cards",  text: "Preview and print report cards for any class." },
  { to: "/students",     title: "Students",      text: "Add students, enter marks and write comments." },
  { to: "/dashboard",    title: "Results",       text: "See divisions and how each class is performing." },
  { to: "/classmanager", title: "Class manager", text: "Move students between classes at the start of a term." },
  { to: "/settings",     title: "School settings", text: "Update school details, subjects and term dates." },
];

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function termLabel(settings) {
  const term = (settings?.term || "").toString().trim();
  const year = (settings?.year || "").toString().trim();
  if (!term && !year) return "";
  const t = term ? term.charAt(0).toUpperCase() + term.slice(1).toLowerCase() : "";
  return [t && `Term ${t}`, year].filter(Boolean).join(", ");
}

export default function Landing() {
  const [stats, setStats]       = useState(null);
  const [settings, setSettings] = useState(null);
  const [slow, setSlow]         = useState(false);

  useEffect(() => {
    let alive = true;
    // The free hosting plan can take a while to wake up, so say so instead of showing blanks.
    const timer = setTimeout(() => alive && setSlow(true), 4000);
    getStats().then(d => alive && setStats(d)).catch(() => {});
    getSettings().then(d => alive && setSettings(d)).catch(() => {});
    return () => { alive = false; clearTimeout(timer); };
  }, []);

  const term = termLabel(settings);
  const loading = !stats;

  return (
    <div className="lp">
      {/* ── Hero: sunrise over the ridge ── */}
      <header className="lp-hero">
        <div className="lp-sun" aria-hidden="true" />
        <div className="lp-hero-text">
          <p className="lp-greet">{greeting()}</p>
          <h1 className="lp-title">Welcome to {settings?.schoolName
            ? settings.schoolName.toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
            : "Standard Junior Ntungamo"}</h1>
          <p className="lp-lead">
            Enter marks, check results and print report cards{term ? ` for ${term}` : ""}, all in one place.
          </p>
          <div className="lp-actions">
            <Link to="/reports" className="lp-btn lp-btn-primary">Open report cards</Link>
            <Link to="/students" className="lp-btn lp-btn-ghost">Go to students</Link>
          </div>
        </div>

        <svg className="lp-ridge" viewBox="0 0 1200 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <path d="M0 150 L90 96 L150 128 L260 52 L340 112 L430 78 L540 136 L650 70 L760 124 L860 60 L960 118 L1080 84 L1200 130 L1200 220 L0 220 Z" fill="#4f7ca3" opacity="0.55" />
          <path d="M0 178 L120 132 L210 160 L330 112 L440 156 L560 120 L690 164 L800 126 L930 162 L1050 128 L1200 168 L1200 220 L0 220 Z" fill="#1f4468" />
          <path d="M0 204 C160 186 300 196 460 200 C640 206 800 188 980 198 C1080 203 1150 200 1200 196 L1200 220 L0 220 Z" fill="#f0f4f8" />
        </svg>
      </header>

      <main className="lp-body">
        {/* ── School at a glance ── */}
        <section aria-label="School at a glance" className="lp-glance">
          <div>
            <span className="lp-num">{loading ? "–" : stats.total}</span>
            <span className="lp-lab">students enrolled</span>
          </div>
          <div>
            <span className="lp-num">{loading ? "–" : stats.classCount}</span>
            <span className="lp-lab">classes</span>
          </div>
          <div>
            <span className="lp-num">{loading ? "–" : (stats.divCounts?.["1"] || 0)}</span>
            <span className="lp-lab">in Division 1</span>
          </div>
        </section>
        {loading && slow && (
          <p className="lp-note" role="status">
            The server is starting up. Your numbers will appear in a moment.
          </p>
        )}

        {/* ── Where to go ── */}
        <section aria-labelledby="lp-start">
          <h2 id="lp-start" className="lp-h2">Where would you like to start?</h2>
          <ul className="lp-links">
            {LINKS.map(l => (
              <li key={l.to}>
                <Link to={l.to} className="lp-link">
                  <span className="lp-link-title">{l.title}</span>
                  <span className="lp-link-text">{l.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <footer className="lp-foot">
          {settings?.motto
            ? settings.motto.toLowerCase().replace(/^\w/, c => c.toUpperCase())
            : "Explore the height"}
        </footer>
      </main>
    </div>
  );
}

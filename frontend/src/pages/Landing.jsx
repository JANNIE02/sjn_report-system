import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getSettings } from "../api";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const titleCase = (s) => s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

export default function Landing() {
  const navigate = useNavigate();
  const [settings, setSettings] = useState(null);
  const [ready, setReady]       = useState(false);
  const [slow, setSlow]         = useState(false);

  // While the person reads the welcome, wake the server so the system opens quickly.
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => alive && setSlow(true), 2500);
    getSettings()
      .then(d => { if (alive) setSettings(d); })
      .catch(() => {})
      .finally(() => { if (alive) setReady(true); });
    return () => { alive = false; clearTimeout(timer); };
  }, []);

  const school = settings?.schoolName ? titleCase(settings.schoolName) : "Standard Junior Ntungamo";
  const motto  = settings?.motto ? settings.motto.charAt(0).toUpperCase() + settings.motto.slice(1).toLowerCase() : "Explore the height";

  return (
    <div className="sp">
      <div className="sp-sun" aria-hidden="true" />

      <main className="sp-text">
        <p className="sp-greet">{greeting()}</p>
        <h1 className="sp-title">Welcome to {school}</h1>
        <p className="sp-lead">Enter marks, check results and print report cards, all in one place.</p>

        <button className="sp-btn" onClick={() => navigate("/dashboard")} autoFocus>
          Continue
        </button>
        <p className="sp-hint">Click to proceed to the system</p>
        {!ready && slow && (
          <p className="sp-status" role="status">The server is starting up. This can take up to a minute.</p>
        )}
      </main>

      <p className="sp-motto">{motto}</p>

      <svg className="sp-ridge" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <path d="M0 170 L90 110 L150 146 L260 58 L340 126 L430 88 L540 154 L650 78 L760 140 L860 66 L960 134 L1080 94 L1200 148 L1200 260 L0 260 Z" fill="#4f7ca3" opacity="0.55" />
        <path d="M0 206 L120 152 L210 184 L330 128 L440 178 L560 138 L690 188 L800 144 L930 184 L1050 146 L1200 190 L1200 260 L0 260 Z" fill="#1f4468" />
        <path d="M0 238 C160 218 300 230 460 234 C640 240 800 220 980 232 C1080 237 1150 234 1200 228 L1200 260 L0 260 Z" fill="#0f2540" />
      </svg>
    </div>
  );
}

// ClassListDownloadBar.jsx
// Drop this component anywhere in your Reports or Students page
// to give users a "Download Filled List" and "Download Blank Template" button.
//
// Props:
//   students   – array of student objects for the current class view
//   className  – string, e.g. "P.7" or "Baby"
//   settings   – school settings object from your settings store/context
//
// Example usage in Reports.jsx or Students.jsx:
//   <ClassListDownloadBar students={filteredStudents} className={selectedClass} settings={settings} />

import { useState } from "react";
import {
  downloadFilledClassList,
  downloadEmptyClassList,
} from "./downloadClassList";

export default function ClassListDownloadBar({ students = [], className = "", settings = {} }) {
  const [filledLoading, setFilledLoading] = useState(false);
  const [emptyLoading, setEmptyLoading] = useState(false);

  const handleFilled = () => {
    if (!className) return alert("Please select a class first.");
    setFilledLoading(true);
    setTimeout(() => {
      downloadFilledClassList(students, className, settings);
      setFilledLoading(false);
    }, 80);
  };

  const handleEmpty = () => {
    if (!className) return alert("Please select a class first.");
    setEmptyLoading(true);
    setTimeout(() => {
      downloadEmptyClassList(className, settings);
      setEmptyLoading(false);
    }, 80);
  };

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "10px",
        flexWrap: "wrap",
        padding: "10px 14px",
        background: "#f0f5fb",
        borderRadius: "10px",
        border: "1px solid #d0dce9",
        marginBottom: "16px",
      }}
    >
      {/* Label */}
      <span
        style={{
          fontSize: "12px",
          fontWeight: 700,
          color: "#1a3a5c",
          marginRight: "4px",
          whiteSpace: "nowrap",
        }}
      >
        📄 Class List:
      </span>

      {/* Download Filled */}
      <button
        onClick={handleFilled}
        disabled={filledLoading || !students.length}
        title={
          !students.length
            ? "No student data loaded for this class"
            : `Download filled results sheet for ${className}`
        }
        style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          padding: "7px 14px",
          background: students.length ? "#1a3a5c" : "#9ab0c7",
          color: "#fff",
          border: "none",
          borderRadius: "7px",
          fontSize: "12px",
          fontWeight: 700,
          cursor: students.length ? "pointer" : "not-allowed",
          transition: "background 0.15s",
          whiteSpace: "nowrap",
        }}
        onMouseEnter={(e) => {
          if (students.length) e.currentTarget.style.background = "#2e5a8c";
        }}
        onMouseLeave={(e) => {
          if (students.length) e.currentTarget.style.background = "#1a3a5c";
        }}
      >
        {filledLoading ? (
          <>⏳ Preparing…</>
        ) : (
          <>
            ⬇️ Download Filled List
            {className && (
              <span
                style={{
                  background: "rgba(255,255,255,0.18)",
                  borderRadius: "4px",
                  padding: "1px 6px",
                  fontSize: "10px",
                  fontWeight: 600,
                }}
              >
                {className}
              </span>
            )}
          </>
        )}
      </button>

      {/* Download Blank */}
      <button
        onClick={handleEmpty}
        disabled={emptyLoading || !className}
        title={`Download blank class list template for ${className}`}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          padding: "7px 14px",
          background: "#fff",
          color: "#1a3a5c",
          border: "2px solid #1a3a5c",
          borderRadius: "7px",
          fontSize: "12px",
          fontWeight: 700,
          cursor: className ? "pointer" : "not-allowed",
          transition: "background 0.15s, color 0.15s",
          whiteSpace: "nowrap",
        }}
        onMouseEnter={(e) => {
          if (className) {
            e.currentTarget.style.background = "#e8f0f8";
          }
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = "#fff";
        }}
      >
        {emptyLoading ? (
          <>⏳ Preparing…</>
        ) : (
          <>
            📋 Download Blank Template
            {className && (
              <span
                style={{
                  background: "#e8f0f8",
                  borderRadius: "4px",
                  padding: "1px 6px",
                  fontSize: "10px",
                  fontWeight: 600,
                  color: "#1a3a5c",
                }}
              >
                {className}
              </span>
            )}
          </>
        )}
      </button>

      {/* Info hint */}
      {!students.length && className && (
        <span style={{ fontSize: "10px", color: "#888", fontStyle: "italic" }}>
          No students loaded — blank template still available
        </span>
      )}
    </div>
  );
}

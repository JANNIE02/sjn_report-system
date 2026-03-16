/**
 * db.js  –  JSON file persistence layer for SJN Report Generator
 *
 * No Python, no compilation, no extra tools needed.
 * All data is saved to ./sjn_data.json next to server.js.
 * This file IS your database — back it up like any important file.
 */

const fs   = require("fs");
const path = require("path");

const DB_PATH = path.join(__dirname, "sjn_data.json");

// ── Load or create database ────────────────────────────────
function load() {
  if (!fs.existsSync(DB_PATH)) {
    return { students: {}, settings: {} };
  }
  try {
    return JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
  } catch {
    console.error("⚠️  Could not read database file. Starting fresh.");
    return { students: {}, settings: {} };
  }
}

function save(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf8");
}

// ── Students ───────────────────────────────────────────────
module.exports = {
  getAllStudents() {
    return Object.values(load().students || {});
  },

  getStudentById(id) {
    return load().students[id] || null;
  },

  insertStudent(s) {
    const data = load();
    data.students[s.id] = s;
    save(data);
  },

  updateStudent(s) {
    const data = load();
    if (!data.students[s.id]) return;
    data.students[s.id] = { ...data.students[s.id], ...s };
    save(data);
  },

  deleteStudent(id) {
    const data = load();
    delete data.students[id];
    save(data);
  },

  // ── Settings ─────────────────────────────────────────────
  getSetting(key) {
    return load().settings[key] ?? null;
  },

  setSetting(key, value) {
    const data = load();
    data.settings[key] = value;
    save(data);
  },

  // ── Bulk replace (used by restore.js) ────────────────────
  replaceAll(students, settings) {
    const studentsMap = {};
    students.forEach(s => { studentsMap[s.id] = s; });
    save({ students: studentsMap, settings });
  },
};

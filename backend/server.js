/**
 * server.js  –  SJN Report Generator Backend (JSON + photo upload edition)
 */

const express  = require("express");
const cors     = require("cors");
const path     = require("path");
const fs       = require("fs");
const db       = require("./db");
const { calcStudent } = require("./data");

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));

// Serve built React frontend
const DIST = path.join(__dirname, "..", "frontend", "dist");
app.use(express.static(DIST));

// Serve photos
const PHOTOS_DIR = path.join(__dirname, "photos");
if (!fs.existsSync(PHOTOS_DIR)) fs.mkdirSync(PHOTOS_DIR);
app.use("/photos", express.static(PHOTOS_DIR));

// Helpers
function getSettings() {
  const KEYS = ["schoolName","address","tel","year","term","motto","termStart","termEnd","subjects"];
  const out = {};
  KEYS.forEach(k => { const v = db.getSetting(k); if (v !== null) out[k] = v; });
  return out;
}

function reassignPositions(students) {
  const byClass = {};
  students.forEach(s => {
    if (!byClass[s.class]) byClass[s.class] = [];
    byClass[s.class].push(s);
  });
  Object.values(byClass).forEach(cls => {
    cls.sort((a, b) => (a._calc?.totalAgg ?? 999) - (b._calc?.totalAgg ?? 999));
    cls.forEach((s, i) => { s._calc.position = i + 1; s._calc.outOf = cls.length; });
  });
}

function loadAndCalc() {
  const raw = db.getAllStudents();
  const calculated = raw.map(s => calcStudent(s));
  reassignPositions(calculated);
  return calculated;
}

function savePhoto(id, base64String) {
  const matches = base64String.match(/^data:image\/(\w+);base64,(.+)$/);
  if (!matches) return "";
  const ext      = matches[1];
  const imgData  = matches[2];
  const filename = `${id}.${ext}`;
  fs.writeFileSync(path.join(PHOTOS_DIR, filename), Buffer.from(imgData, "base64"));
  return `/photos/${filename}`;
}

// STUDENTS
app.get("/api/students", (req, res) => {
  const { class: cls, division, search } = req.query;
  let result = loadAndCalc();
  if (cls)      result = result.filter(s => s.class === cls);
  if (division) result = result.filter(s => s._calc?.division === division);
  if (search)   result = result.filter(s => s.name.toLowerCase().includes(search.toLowerCase()));
  res.json(result);
});

app.get("/api/students/:id", (req, res) => {
  const raw = db.getStudentById(req.params.id);
  if (!raw) return res.status(404).json({ error: "Not found" });
  const all = loadAndCalc();
  res.json(all.find(x => x.id === req.params.id) || calcStudent(raw));
});

app.post("/api/students", (req, res) => {
  const id = "stu_" + Date.now();
  let photoUrl = "";
  if (req.body.photoBase64) {
    photoUrl = savePhoto(id, req.body.photoBase64);
  }
  const { photoBase64, ...studentData } = req.body;
  const s = calcStudent({ ...studentData, id, photoUrl, studentId: studentData.studentId || "" });
  const { _calc, ...toStore } = s;
  db.insertStudent(toStore);
  const all = loadAndCalc();
  res.status(201).json(all.find(x => x.id === id) || s);
});

app.put("/api/students/:id", (req, res) => {
  const existing = db.getStudentById(req.params.id);
  if (!existing) return res.status(404).json({ error: "Not found" });
  let photoUrl = existing.photoUrl || "";
  if (req.body.photoBase64) {
    photoUrl = savePhoto(req.params.id, req.body.photoBase64);
  }
  const { photoBase64, ...updates } = req.body;
  const merged = calcStudent({ ...existing, ...updates, id: req.params.id, photoUrl });
  const { _calc, ...toStore } = merged;
  db.updateStudent(toStore);
  const all = loadAndCalc();
  res.json(all.find(x => x.id === req.params.id) || merged);
});

app.delete("/api/students/:id", (req, res) => {
  const student = db.getStudentById(req.params.id);
  if (student?.photoUrl) {
    const photoPath = path.join(__dirname, student.photoUrl.replace("/photos/", "photos/"));
    if (fs.existsSync(photoPath)) fs.unlinkSync(photoPath);
  }
  db.deleteStudent(req.params.id);
  res.json({ success: true });
});

// STATS
app.get("/api/stats", (req, res) => {
  const students  = loadAndCalc();
  const classes   = [...new Set(students.map(s => s.class))].sort();
  const divCounts = {};
  students.forEach(s => {
    const d = s._calc?.division || "X";
    divCounts[d] = (divCounts[d] || 0) + 1;
  });
  res.json({ total: students.length, classCount: classes.length, classes, divCounts });
});

// SETTINGS
app.get("/api/settings", (req, res) => res.json(getSettings()));
app.put("/api/settings",  (req, res) => {
  Object.entries(req.body).forEach(([k, v]) => db.setSetting(k, v));
  res.json(getSettings());
});

// SUBJECTS
app.get("/api/subjects", (req, res) => res.json(db.getSetting("subjects") || []));

// Catch-all
app.get("*", (req, res) => {
  const index = path.join(DIST, "index.html");
  if (fs.existsSync(index)) {
    res.sendFile(index);
  } else {
    res.status(503).send("Frontend not built yet. Run: cd frontend && npm run build");
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`✅  SJN Backend running → http://localhost:${PORT}`);
  console.log(`📁  Database: ${path.join(__dirname, "sjn_data.json")}`);
  console.log(`🖼️   Photos:   ${PHOTOS_DIR}`);
  console.log(`🌐  Open your browser at http://localhost:${PORT}`);
});
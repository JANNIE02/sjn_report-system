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

// Serve photos (local fallback)
const PHOTOS_DIR = path.join(__dirname, "photos");
if (!fs.existsSync(PHOTOS_DIR)) fs.mkdirSync(PHOTOS_DIR);
app.use("/photos", express.static(PHOTOS_DIR));

// Helpers
async function getSettings() {
  const KEYS = ["schoolName","address","tel","year","term","motto","termStart","termEnd","subjects"];
  const out = {};
  for (const k of KEYS) {
    const v = await db.getSetting(k);
    if (v !== null) out[k] = v;
  }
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

async function loadAndCalc() {
  const raw = await db.getAllStudents();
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
app.get("/api/students", async (req, res) => {
  const { class: cls, division, search } = req.query;
  let result = await loadAndCalc();
  if (cls)      result = result.filter(s => s.class === cls);
  if (division) result = result.filter(s => s._calc?.division === division);
  if (search)   result = result.filter(s => s.name.toLowerCase().includes(search.toLowerCase()));
  res.json(result);
});

app.get("/api/students/:id", async (req, res) => {
  const raw = await db.getStudentById(req.params.id);
  if (!raw) return res.status(404).json({ error: "Not found" });
  const all = await loadAndCalc();
  res.json(all.find(x => x.id === req.params.id) || calcStudent(raw));
});

app.post("/api/students", async (req, res) => {
  const id = "stu_" + Date.now();
  let photoUrl = "";
  if (req.body.photoBase64) {
    photoUrl = savePhoto(id, req.body.photoBase64);
  }
  const { photoBase64, ...studentData } = req.body;
  const s = calcStudent({ ...studentData, id, photoUrl });
  const { _calc, ...toStore } = s;
  await db.insertStudent(toStore);
  const all = await loadAndCalc();
  res.status(201).json(all.find(x => x.id === id) || s);
});

app.put("/api/students/:id", async (req, res) => {
  const existing = await db.getStudentById(req.params.id);
  if (!existing) return res.status(404).json({ error: "Not found" });
  let photoUrl = existing.photoUrl || "";
  if (req.body.photoBase64) {
    photoUrl = savePhoto(req.params.id, req.body.photoBase64);
  }
  const { photoBase64, ...updates } = req.body;
  const merged = calcStudent({ ...existing, ...updates, id: req.params.id, photoUrl });
  const { _calc, ...toStore } = merged;
  await db.updateStudent(toStore);
  const all = await loadAndCalc();
  res.json(all.find(x => x.id === req.params.id) || merged);
});

app.delete("/api/students/:id", async (req, res) => {
  await db.deleteStudent(req.params.id);
  res.json({ success: true });
});

// STATS
app.get("/api/stats", async (req, res) => {
  const students  = await loadAndCalc();
  const classes   = [...new Set(students.map(s => s.class))].sort();
  const divCounts = {};
  students.forEach(s => {
    const d = s._calc?.division || "X";
    divCounts[d] = (divCounts[d] || 0) + 1;
  });
  res.json({ total: students.length, classCount: classes.length, classes, divCounts });
});

// SETTINGS
app.get("/api/settings", async (req, res) => res.json(await getSettings()));
app.put("/api/settings",  async (req, res) => {
  for (const [k, v] of Object.entries(req.body)) {
    await db.setSetting(k, v);
  }
  res.json(await getSettings());
});

// SUBJECTS
app.get("/api/subjects", async (req, res) => {
  res.json(await db.getSetting("subjects") || []);
});

// Catch-all
app.get("*", (req, res) => {
  const index = path.join(DIST, "index.html");
  if (fs.existsSync(index)) {
    res.sendFile(index);
  } else {
    res.status(503).send("Frontend not built yet.");
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`✅  SJN running → http://localhost:${PORT}`);
});

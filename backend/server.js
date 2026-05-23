require("dotenv").config();
const express  = require("express");
const cors     = require("cors");
const path     = require("path");
const fs       = require("fs");
const db       = require("./db");
const { createClient } = require("@supabase/supabase-js");
const { calcStudent } = require("./data");
const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));

// Supabase client for storage
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

// Serve built React frontend
const DIST = path.join(__dirname, "..", "frontend", "dist");
app.use(express.static(DIST));

// ── Flatten term-nested marks to flat format for calcStudent ──
// If marks are { T1: { Math: {...} }, T2: {...} }, extract the latest
// term that has data. Old flat format passes through unchanged.
const TERMS = ["T1", "T2", "T3"];

function migrateMarks(marks) {
  if (!marks || typeof marks !== "object") return {};
  const keys = Object.keys(marks);
  if (keys.length === 0) return {};
  // Old flat format — pass through as-is
  if (!keys.every(k => TERMS.includes(k))) return marks;
  // Term-nested — find the latest term with data and use that
  for (const term of ["T3", "T2", "T1"]) {
    const termMarks = marks[term];
    if (termMarks && Object.keys(termMarks).length > 0) {
      return termMarks;
    }
  }
  return {};
}

// Helpers
async function getSettings() {
  const data = await db.getSetting("settings");
  return data || {};
}

function normalizeClass(cls) {
  const upper = (cls || "").trim().toUpperCase();
  const PRE_PRIMARY = ["BABY", "MIDDLE", "TOP"];
  if (PRE_PRIMARY.includes(upper)) return upper;
  return upper.replace(/\s*[A-Z]$/, "").trim();
}

function reassignPositions(students) {
  const byClass = {};
  students.forEach(s => {
    const key = normalizeClass(s.class);
    if (!byClass[key]) byClass[key] = [];
    byClass[key].push(s);
  });
  Object.values(byClass).forEach(group => {
    group.sort((a, b) => {
      const aggDiff = (a._calc?.finalAggTotal ?? 999) - (b._calc?.finalAggTotal ?? 999);
      if (aggDiff !== 0) return aggDiff;
      return parseFloat(b._calc?.average ?? 0) - parseFloat(a._calc?.average ?? 0);
    });
    group.forEach((s, i) => { s._calc.position = i + 1; s._calc.outOf = group.length; });
  });
}

async function loadAndCalc() {
  const raw      = await db.getAllStudents();
  const settings = await getSettings();
  // Flatten term-nested marks before calculating — old flat marks pass through unchanged
  const calculated = raw.map(s => calcStudent({ ...s, marks: migrateMarks(s.marks) }, settings));
  reassignPositions(calculated);
  return calculated;
}

// Upload photo to Supabase Storage — returns public URL
async function savePhoto(id, base64String) {
  const matches = base64String.match(/^data:image\/(\w+);base64,(.+)$/);
  if (!matches) return "";
  const ext      = matches[1];
  const imgData  = matches[2];
  const filename = `${id}.${ext}`;
  const buffer   = Buffer.from(imgData, "base64");

  const { error } = await supabase.storage
    .from("PHOTOS")
    .upload(filename, buffer, {
      contentType:  `image/${ext}`,
      upsert:       true,
    });

  if (error) {
    console.error("Photo upload error:", error);
    return "";
  }

  const { data } = supabase.storage
    .from("PHOTOS")
    .getPublicUrl(filename);

  return `${data.publicUrl}?t=${Date.now()}`;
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
  res.json(all.find(x => x.id === req.params.id) || calcStudent({ ...raw, marks: migrateMarks(raw.marks) }));
});

app.post("/api/students", async (req, res) => {
  const id = "stu_" + Date.now();
  let photoUrl = "";
  if (req.body.photoBase64) {
    photoUrl = await savePhoto(id, req.body.photoBase64);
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
    photoUrl = await savePhoto(req.params.id, req.body.photoBase64);
  }
  const { photoBase64, ...updates } = req.body;
  // Merge then flatten for calc — but store the full term-nested marks
  const merged = { ...existing, ...updates, id: req.params.id, photoUrl };
  const forCalc = { ...merged, marks: migrateMarks(merged.marks) };
  const calculated = calcStudent(forCalc);
  const { _calc, ...toStore } = { ...merged };
  await db.updateStudent(toStore);
  const all = await loadAndCalc();
  res.json(all.find(x => x.id === req.params.id) || calculated);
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
app.get("/api/settings", async (req, res) => {
  res.json(await getSettings());
});

app.put("/api/settings", async (req, res) => {
  await db.setSetting("settings", req.body);
  res.json(await getSettings());
});

// SUBJECTS
app.get("/api/subjects", async (req, res) => {
  const settings = await getSettings();
  res.json(settings.subjects || []);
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
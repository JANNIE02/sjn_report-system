const express = require("express");
const cors    = require("cors");
let { students, SETTINGS, SUBJECTS, calcStudent } = require("./data");

const app = express();
app.use(cors());
app.use(express.json());

// ── STUDENTS ──────────────────────────────────────────────
app.get("/api/students", (req, res) => {
  const { class: cls, division, search } = req.query;
  let result = [...students];
  if (cls)      result = result.filter(s => s.class === cls);
  if (division) result = result.filter(s => s._calc?.division === division);
  if (search)   result = result.filter(s => s.name.toLowerCase().includes(search.toLowerCase()));
  res.json(result);
});

app.get("/api/students/:id", (req, res) => {
  const s = students.find(s => s.id === req.params.id);
  if (!s) return res.status(404).json({ error: "Not found" });
  res.json(s);
});

app.post("/api/students", (req, res) => {
  const id = "stu_" + Date.now();
  const s  = calcStudent({ ...req.body, id });
  students.push(s);
  reassignPositions();
  res.status(201).json(s);
});

app.put("/api/students/:id", (req, res) => {
  const idx = students.findIndex(s => s.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: "Not found" });
  students[idx] = calcStudent({ ...students[idx], ...req.body });
  reassignPositions();
  res.json(students[idx]);
});

app.delete("/api/students/:id", (req, res) => {
  students = students.filter(s => s.id !== req.params.id);
  reassignPositions();
  res.json({ success: true });
});

function reassignPositions() {
  const byClass = {};
  students.forEach(s => {
    if (!byClass[s.class]) byClass[s.class] = [];
    byClass[s.class].push(s);
  });
  Object.values(byClass).forEach(cls => {
    cls.sort((a, b) => a._calc.totalAgg - b._calc.totalAgg);
    cls.forEach((s, i) => { s._calc.position = i + 1; s._calc.outOf = cls.length; });
  });
}

// ── STATS ─────────────────────────────────────────────────
app.get("/api/stats", (req, res) => {
  const classes   = [...new Set(students.map(s => s.class))].sort();
  const divCounts = {};
  students.forEach(s => {
    const d = s._calc?.division || "X";
    divCounts[d] = (divCounts[d] || 0) + 1;
  });
  res.json({ total: students.length, classCount: classes.length, classes, divCounts });
});

// ── SETTINGS ──────────────────────────────────────────────
app.get("/api/settings", (req, res) => res.json(SETTINGS));
app.put("/api/settings", (req, res) => {
  Object.assign(SETTINGS, req.body);
  res.json(SETTINGS);
});

// ── SUBJECTS ──────────────────────────────────────────────
app.get("/api/subjects", (req, res) => res.json(SUBJECTS));

// ── START ─────────────────────────────────────────────────
const PORT = 4000;
app.listen(PORT, () => {
  console.log(`✅  SJN Backend running → http://localhost:${PORT}`);
});

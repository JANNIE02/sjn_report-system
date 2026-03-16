/**
 * seed.js  –  One-time seed: writes default settings + sample students.
 * Run with:   node seed.js
 */

const db = require("./db");

const DEFAULT_SETTINGS = {
  schoolName: "STANDARD JUNIOR NTUNGAMO",
  address:    "Ntungamo, Uganda",
  tel:        "Tel: 0772-000000  P.O Box 99 Ntungamo",
  year:       "2025",
  term:       "THREE",
  motto:      "EXPLORE THE HEIGHT",
  termStart:  "4th February 2026",
  termEnd:    "24th April 2026",
  subjects: [
    "English Language", "Mathematics", "Science", "Social Studies",
    "Religious Education", "Kiswahili", "Music, Dance & Drama",
    "Physical Education", "Luganda"
  ]
};

// Seed settings
const existingSettings = db.getSetting("schoolName");
if (!existingSettings) {
  console.log("🌱  Seeding default settings…");
  Object.entries(DEFAULT_SETTINGS).forEach(([k, v]) => db.setSetting(k, v));
  console.log("✅  Settings saved.");
} else {
  console.log("ℹ️   Settings already exist – skipping.");
}

// Seed students only if none exist
const existing = db.getAllStudents();
if (existing.length > 0) {
  console.log(`ℹ️   ${existing.length} students already in database – skipping.`);
  process.exit(0);
}

const { students } = require("./data");
console.log(`🌱  Seeding ${students.length} sample students…`);

// Insert one by one (no transactions needed - pure JSON)
students.forEach(s => {
  const { _calc, ...rest } = s;
  db.insertStudent(rest);
});

console.log(`✅  ${students.length} students inserted.`);
console.log("🎉  Database ready at ./sjn_data.json");

/**
 * backup.js  –  Export all SJN data to a dated JSON file.
 *
 * Run with:   node backup.js
 *
 * Creates:  backups/sjn_backup_YYYY-MM-DD.json
 * Keep these files safe – they are your data insurance.
 */

const fs   = require("fs");
const path = require("path");
const db   = require("./db");

const dir  = path.join(__dirname, "backups");
if (!fs.existsSync(dir)) fs.mkdirSync(dir);

const date     = new Date().toISOString().slice(0, 10);
const filename = path.join(dir, `sjn_backup_${date}.json`);

const students = db.getAllStudents();
const settings = {};
["schoolName","address","tel","year","term","motto","termStart","termEnd","subjects"].forEach(k => {
  settings[k] = db.getSetting(k);
});

const data = {
  exportedAt: new Date().toISOString(),
  studentCount: students.length,
  settings,
  students,
};

fs.writeFileSync(filename, JSON.stringify(data, null, 2));
console.log(`✅  Backup saved to ${filename}`);
console.log(`   ${students.length} students, settings included.`);

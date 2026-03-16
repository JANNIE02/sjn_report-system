/**
 * restore.js  –  Restore SJN data from a JSON backup file.
 *
 * Usage:   node restore.js backups/sjn_backup_2025-01-01.json
 *
 * WARNING: This REPLACES all existing data. A pre-restore backup is made automatically.
 */

const fs   = require("fs");
const path = require("path");
const db   = require("./db");

const file = process.argv[2];
if (!file) {
  console.error("❌  Please provide a backup file path.");
  console.error("    Example: node restore.js backups/sjn_backup_2025-01-01.json");
  process.exit(1);
}
if (!fs.existsSync(file)) {
  console.error(`❌  File not found: ${file}`);
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(file, "utf8"));
console.log(`📂  Restoring from ${file}`);
console.log(`   Students: ${data.studentCount || data.students?.length}`);

// Auto-backup current state first
const dir = path.join(__dirname, "backups");
if (!fs.existsSync(dir)) fs.mkdirSync(dir);
const backupBefore = path.join(dir, `pre_restore_${Date.now()}.json`);
const currentStudents = db.getAllStudents();
const currentSettings = {};
["schoolName","address","tel","year","term","motto","termStart","termEnd","subjects"]
  .forEach(k => { currentSettings[k] = db.getSetting(k); });
fs.writeFileSync(backupBefore, JSON.stringify({ students: currentStudents, settings: currentSettings }, null, 2));
console.log(`🛡️  Pre-restore backup saved to ${backupBefore}`);

db.replaceAll(data.students || [], data.settings || {});
console.log(`✅  ${data.students?.length || 0} students restored.`);
console.log("🎉  Restore complete!");

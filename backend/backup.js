/**
 * backup.js  –  Export all SJN data to a dated JSON file.
 *
 * Run from the backend folder:   npm run backup
 *
 * This script only READS from the database. It never changes or deletes anything.
 * It needs SUPABASE_URL and SUPABASE_KEY in backend/.env (the same values the app uses).
 *
 * Creates:  backups/sjn_backup_YYYY-MM-DD_HH-MM-SS.json
 * The backups folder holds children's records, so it is git-ignored. Keep copies somewhere safe.
 */

const fs   = require("fs");
const path = require("path");

const PAGE = 1000; // Supabase returns at most 1000 rows per request

// required tables must be readable, otherwise the backup fails.
// optional tables (class history) are skipped with a warning if they do not exist.
const TABLES = [
  { name: "students",              orderBy: "id",  pk: "id",  required: true  },
  { name: "settings",              orderBy: "key", pk: "key", required: true  },
  { name: "student_class_history", orderBy: "id",  pk: "id",  required: false },
  { name: "class_history",         orderBy: "id",  pk: "id",  required: false },
];

function makeClient() {
  require("dotenv").config({ path: path.join(__dirname, ".env") });
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_KEY;
  if (!url || !key) {
    throw new Error(
      "SUPABASE_URL and SUPABASE_KEY are missing. Add them to backend/.env " +
      "(copy the values from your Render Environment tab). Never share them in chat."
    );
  }
  return require("@supabase/supabase-js").createClient(url, key);
}

async function fetchTable(client, { name, orderBy }) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client
      .from(name).select("*").order(orderBy).range(from, from + PAGE - 1);
    if (error) throw new Error(`${name}: ${error.message}`);
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  // Cross-check against the database's own row count so a partial read can never look like a full backup.
  const { count, error: countError } = await client
    .from(name).select("*", { count: "exact", head: true });
  if (countError) throw new Error(`${name} (count): ${countError.message}`);
  if (count != null && count !== rows.length) {
    throw new Error(
      `${name}: read ${rows.length} rows but the database reports ${count}. ` +
      "Data may have changed while reading. Run the backup again."
    );
  }
  return rows;
}

/** Read every table. Throws on any real problem instead of returning an empty result. */
async function exportAll(client, { allowEmpty = false } = {}) {
  const tables = {};
  const warnings = [];

  for (const t of TABLES) {
    try {
      tables[t.name] = await fetchTable(client, t);
    } catch (err) {
      if (t.required) throw err;
      warnings.push(`Skipped optional table ${err.message}`);
    }
  }

  if (!allowEmpty) {
    if (tables.students.length === 0) {
      throw new Error("The students table is empty, so this backup would be useless. Nothing was written.");
    }
    if (tables.settings.length === 0) {
      throw new Error("The settings table is empty, so this backup would be incomplete. Nothing was written.");
    }
  }

  const counts = Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length]));
  return { version: 2, exportedAt: new Date().toISOString(), counts, warnings, tables };
}

/** Write the backup safely: temp file first, then rename, then read it back and verify. */
function writeBackup(data, dir, prefix = "sjn_backup") {
  fs.mkdirSync(dir, { recursive: true });
  const stamp = data.exportedAt.slice(0, 19).replace(/[:T]/g, "-");
  const file  = path.join(dir, `${prefix}_${stamp}.json`);
  const tmp   = `${file}.tmp`;

  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);

  const check = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const [name, n] of Object.entries(data.counts)) {
    if (!check.tables?.[name] || check.tables[name].length !== n) {
      throw new Error(`Verification failed for ${name}: the saved file does not match what was read.`);
    }
  }
  return file;
}

async function main() {
  const allowEmpty = process.argv.includes("--allow-empty");
  const client = makeClient();
  const data = await exportAll(client, { allowEmpty });
  const file = writeBackup(data, path.join(__dirname, "backups"));

  console.log(`✅  Backup saved to ${file}`);
  for (const [name, n] of Object.entries(data.counts)) console.log(`   ${name}: ${n} rows`);
  data.warnings.forEach(w => console.log(`⚠️  ${w}`));
  console.log("   Verified: the saved file was read back and the row counts match.");
  console.log("   Note: photos are stored as links. The image files stay in Supabase Storage (PHOTOS bucket).");
}

if (require.main === module) {
  main().catch(err => {
    console.error(`❌  Backup failed: ${err.message}`);
    process.exit(1);
  });
}

module.exports = { TABLES, makeClient, fetchTable, exportAll, writeBackup };

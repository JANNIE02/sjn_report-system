/**
 * restore.js  –  Restore SJN data from a backup made by backup.js.
 *
 * Preview only (changes nothing):   npm run restore -- backups/sjn_backup_2026-10-11_18-00-00.json
 * Really restore:                   npm run restore -- backups/<file>.json --apply
 *
 * Safety rules:
 *  - Nothing is written unless you add --apply.
 *  - Before writing, the current database is saved to backups/pre_restore_*.json.
 *  - Restore only ADDS or UPDATES rows from the file. It never deletes anything,
 *    so records created after the backup are left alone and a restore can be safely re-run.
 *  - Test a restore on a separate practice database first, never on live data.
 */

const fs   = require("fs");
const path = require("path");
const { TABLES, makeClient, exportAll, writeBackup } = require("./backup");

const BATCH = 200;

function readBackupFile(file) {
  if (!fs.existsSync(file)) throw new Error(`File not found: ${file}`);
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    throw new Error("That file is not valid JSON, so it cannot be a backup.");
  }
  if (data.version !== 2 || !data.tables || !Array.isArray(data.tables.students) || !Array.isArray(data.tables.settings)) {
    throw new Error("That file is not a backup made by the current backup.js (version 2). Nothing was changed.");
  }
  return data;
}

/** Work out what a restore would do, without writing anything. */
function plan(data, current) {
  return TABLES
    .filter(t => Array.isArray(data.tables[t.name]))
    .map(t => {
      const incoming = data.tables[t.name];
      const existing = new Set((current.tables[t.name] || []).map(r => r[t.pk]));
      const updates  = incoming.filter(r => existing.has(r[t.pk])).length;
      const inFile   = new Set(incoming.map(r => r[t.pk]));
      const extra    = [...existing].filter(id => !inFile.has(id)).length;
      return { table: t, rows: incoming, add: incoming.length - updates, update: updates, untouched: extra };
    });
}

async function restore(client, data, { apply, dir }) {
  const current = await exportAll(client, { allowEmpty: true });
  const steps   = plan(data, current);
  let preRestoreFile = null;

  if (apply) {
    preRestoreFile = writeBackup(current, dir, "pre_restore");
    // settings first, then students, then history
    for (const step of steps) {
      for (let i = 0; i < step.rows.length; i += BATCH) {
        const batch = step.rows.slice(i, i + BATCH);
        const { error } = await client.from(step.table.name).upsert(batch, { onConflict: step.table.pk });
        if (error) {
          throw new Error(
            `${step.table.name} (rows ${i + 1}-${i + batch.length}): ${error.message}. ` +
            `Nothing was deleted, so you can fix the problem and run the restore again. ` +
            `Your data from before the restore is saved in ${preRestoreFile}.`
          );
        }
      }
    }
  }
  return { steps, preRestoreFile };
}

async function main() {
  const args  = process.argv.slice(2);
  const apply = args.includes("--apply");
  const file  = args.find(a => !a.startsWith("--"));
  if (!file) {
    console.error("❌  Please provide a backup file.");
    console.error("    Example: npm run restore -- backups/sjn_backup_2026-10-11_18-00-00.json");
    process.exit(1);
  }

  const data   = readBackupFile(file);
  const client = makeClient();
  console.log(`📂  Backup file: ${file} (made ${data.exportedAt})`);

  const { steps, preRestoreFile } = await restore(client, data, { apply, dir: path.join(__dirname, "backups") });

  for (const s of steps) {
    console.log(`   ${s.table.name}: ${s.rows.length} in file → ${s.add} to add, ${s.update} to update, ${s.untouched} in database but not in file (left untouched)`);
  }
  if (apply) {
    console.log(`🛡️  Your data from before the restore was saved to ${preRestoreFile}`);
    console.log("✅  Restore complete. Nothing was deleted.");
  } else {
    console.log("\nThis was a PREVIEW. Nothing was changed. Add --apply to really restore.");
  }
}

if (require.main === module) {
  main().catch(err => {
    console.error(`❌  Restore failed: ${err.message}`);
    process.exit(1);
  });
}

module.exports = { readBackupFile, plan, restore };

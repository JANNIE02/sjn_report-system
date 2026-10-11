// Tests for backup.js and restore.js using an in-memory pretend Supabase.
// Run with:  npm test
const test   = require("node:test");
const assert = require("node:assert/strict");
const fs     = require("fs");
const os     = require("os");
const path   = require("path");

const { exportAll, writeBackup } = require("../backup");
const { restore, readBackupFile, plan } = require("../restore");

/** Minimal stand-in for the Supabase client: from().select().order().range(), count queries and upsert. */
function fakeClient(db, { failTable, failUpsert } = {}) {
  return {
    from(name) {
      const q = { head: false, orderCol: null, range: null };
      const b = {
        select(_cols, opts = {}) { q.head = !!opts.head; return b; },
        order(col)               { q.orderCol = col; return b; },
        range(a, z)              { q.range = [a, z]; return b; },
        upsert(rows, opts) {
          if (failUpsert === name) return Promise.resolve({ error: { message: "boom" } });
          db[name] = db[name] || [];
          for (const row of rows) {
            const i = db[name].findIndex(r => r[opts.onConflict] === row[opts.onConflict]);
            if (i >= 0) db[name][i] = { ...row }; else db[name].push({ ...row });
          }
          return Promise.resolve({ error: null });
        },
        then(resolve, reject) { return Promise.resolve(exec()).then(resolve, reject); },
      };
      function exec() {
        if (failTable === name) return { data: null, error: { message: "boom" } };
        if (!db[name]) return { data: null, error: { message: `relation "${name}" does not exist` } };
        let rows = [...db[name]];
        if (q.orderCol) rows.sort((x, y) => String(x[q.orderCol]).localeCompare(String(y[q.orderCol]), "en", { numeric: true }));
        if (q.head) return { data: null, count: rows.length, error: null };
        if (q.range) rows = rows.slice(q.range[0], q.range[1] + 1);
        return { data: rows, error: null };
      }
      return b;
    },
  };
}

const marks = { T1: { English: { botMk: "70", mtMk: "65", eotMk: "80" } }, T2: { English: { botMk: "55" } }, T3: {} };
const sampleDb = () => ({
  students: [
    { id: "stu_1", name: "Abaasa Trevor", class: "P.5A", marks, photo_url: "https://x/y.jpg" },
    { id: "stu_2", name: "Akankwasa Joy", class: "P.5A", marks: {}, photo_url: "" },
  ],
  settings: [{ key: "settings", value: { schoolName: "STANDARD JUNIOR NTUNGAMO", term: "THREE" } }],
  student_class_history: [],
});
const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), "sjn-test-"));

test("backup reads every row, including more than one page", async () => {
  const db = sampleDb();
  db.students = Array.from({ length: 2500 }, (_, i) => ({ id: `stu_${i}`, name: `S${i}`, marks: {} }));
  const data = await exportAll(fakeClient(db));
  assert.equal(data.counts.students, 2500);
  assert.equal(new Set(data.tables.students.map(s => s.id)).size, 2500);
});

test("backup fails loudly on a database error instead of saving an empty file", async () => {
  await assert.rejects(exportAll(fakeClient(sampleDb(), { failTable: "students" })), /students: boom/);
});

test("backup refuses to save when students are empty", async () => {
  const db = sampleDb(); db.students = [];
  await assert.rejects(exportAll(fakeClient(db)), /students table is empty/);
  const ok = await exportAll(fakeClient(db), { allowEmpty: true });
  assert.equal(ok.counts.students, 0);
});

test("a missing optional table is a warning, not a failure", async () => {
  const db = sampleDb(); // has no class_history table
  const data = await exportAll(fakeClient(db));
  assert.equal(data.counts.students, 2);
  assert.ok(data.warnings.some(w => w.includes("class_history")));
});

test("writeBackup saves valid JSON, verifies it, and leaves no temp file", async () => {
  const dir  = tmpDir();
  const data = await exportAll(fakeClient(sampleDb()));
  const file = writeBackup(data, dir);
  const saved = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.deepEqual(saved.tables.students[0].marks, marks); // nested T1/T2/T3 marks survive intact
  assert.deepEqual(fs.readdirSync(dir).filter(f => f.endsWith(".tmp")), []);
});

test("restore preview changes nothing", async () => {
  const dir = tmpDir();
  const backup = await exportAll(fakeClient(sampleDb()));
  const target = { students: [], settings: [], student_class_history: [] };
  const { steps, preRestoreFile } = await restore(fakeClient(target), backup, { apply: false, dir });
  assert.equal(target.students.length, 0);
  assert.equal(preRestoreFile, null);
  assert.equal(steps.find(s => s.table.name === "students").add, 2);
});

test("restore --apply rebuilds the data, keeps marks intact, and is safe to repeat", async () => {
  const dir = tmpDir();
  const backup = await exportAll(fakeClient(sampleDb()));
  const target = { students: [], settings: [], student_class_history: [] };
  await restore(fakeClient(target), backup, { apply: true, dir });
  assert.equal(target.students.length, 2);
  assert.deepEqual(target.students.find(s => s.id === "stu_1").marks, marks);
  await restore(fakeClient(target), backup, { apply: true, dir });
  assert.equal(target.students.length, 2); // no duplicates on a second run
});

test("restore never deletes records that are not in the backup, and saves a pre-restore copy", async () => {
  const dir = tmpDir();
  const backup = await exportAll(fakeClient(sampleDb()));
  const target = sampleDb();
  target.students.push({ id: "stu_new", name: "Added After Backup", marks: {} });
  const { preRestoreFile, steps } = await restore(fakeClient(target), backup, { apply: true, dir });
  assert.ok(target.students.some(s => s.id === "stu_new"));
  assert.equal(steps.find(s => s.table.name === "students").untouched, 1);
  const pre = JSON.parse(fs.readFileSync(preRestoreFile, "utf8"));
  assert.equal(pre.tables.students.length, 3); // the state just before the restore
});

test("restore reports a write error clearly and points to the pre-restore copy", async () => {
  const dir = tmpDir();
  const backup = await exportAll(fakeClient(sampleDb()));
  const target = { students: [], settings: [], student_class_history: [] };
  await assert.rejects(
    restore(fakeClient(target, { failUpsert: "students" }), backup, { apply: true, dir }),
    /Nothing was deleted/
  );
  // the pre-restore copy was made before the failed write
  assert.equal(fs.readdirSync(dir).filter(f => f.startsWith("pre_restore")).length, 1);
});

test("restore rejects files that are not backups", () => {
  const dir = tmpDir();
  const bad = path.join(dir, "bad.json");
  fs.writeFileSync(bad, JSON.stringify({ students: [] }));
  assert.throws(() => readBackupFile(bad), /not a backup/);
  fs.writeFileSync(bad, "not json at all");
  assert.throws(() => readBackupFile(bad), /not valid JSON/);
  assert.throws(() => readBackupFile(path.join(dir, "missing.json")), /File not found/);
});

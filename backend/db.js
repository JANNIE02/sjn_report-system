require("dotenv").config();
const { createClient } = require("@supabase/supabase-js");

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

module.exports = {

  // ── Students ──────────────────────────────────────────
  async getAllStudents() {
    const { data, error } = await supabase
      .from("students")
      .select("*");
    if (error) { console.error(error); return []; }
    return data.map(parseStudent);
  },

  async getStudentById(id) {
    const { data, error } = await supabase
      .from("students")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return null;
    return parseStudent(data);
  },

  async insertStudent(s) {
    const { error } = await supabase
      .from("students")
      .insert(serializeStudent(s));
    if (error) console.error(error);
  },

  async updateStudent(s) {
    const { error } = await supabase
      .from("students")
      .update(serializeStudent(s))
      .eq("id", s.id);
    if (error) console.error(error);
  },

  async deleteStudent(id) {
    const { error } = await supabase
      .from("students")
      .delete()
      .eq("id", id);
    if (error) console.error(error);
  },

  // ── Settings ──────────────────────────────────────────
  async getSetting(key) {
    const { data, error } = await supabase
      .from("settings")
      .select("value")
      .eq("key", key)
      .single();
    if (error) return null;
    return data.value;
  },

  async setSetting(key, value) {
    const { error } = await supabase
      .from("settings")
      .upsert({ key, value }, { onConflict: "key" });
    if (error) console.error(error);
  },

  // ── Bulk replace (restore) ────────────────────────────
  async replaceAll(students, settings) {
    await supabase.from("students").delete().neq("id", "");
    for (const s of students) {
      await supabase.from("students").insert(serializeStudent(s));
    }
    for (const [k, v] of Object.entries(settings)) {
      await supabase.from("settings").upsert({ key: k, value: v }, { onConflict: "key" });
    }
  },

  // ── Class History ─────────────────────────────────────
  async getDistinctClasses() {
    const { data, error } = await supabase
      .from("students")
      .select("class");
    if (error) { console.error(error); return []; }
    return [...new Set(data.map(r => r.class).filter(Boolean))].sort();
  },

  async logClassChange(studentId, oldClass, newClass, term, year) {
    const { error } = await supabase
      .from("student_class_history")
      .insert({ student_id: studentId, old_class: oldClass, new_class: newClass, term, year });
    if (error) console.error(error);
  },

  async getClassHistory(studentId) {
    const { data, error } = await supabase
      .from("student_class_history")
      .select("*")
      .eq("student_id", studentId)
      .order("year", { ascending: false })
      .order("term", { ascending: false });
    if (error) { console.error(error); return []; }
    return data;
  },

};

function parseStudent(row) {
  if (!row) return null;
  return {
    id:         row.id,
    name:       row.name,
    class:      row.class,
    sex:        row.sex,
    house:      row.house,
    studentId:  row.student_id,
    photoUrl:   row.photo_url,
    marks:      row.marks      || {},
    ctComment:  row.ct_comment  || "",
    htComment:  row.ht_comment  || "",
    ctInitials: row.ct_initials || "",
    conduct:    row.conduct     || {},
  };
}

function serializeStudent(s) {
  return {
    id:          s.id,
    name:        s.name,
    class:       s.class,
    sex:         s.sex,
    house:       s.house,
    student_id:  s.studentId  || "",
    photo_url:   s.photoUrl   || "",
    marks:       s.marks      || {},
    ct_comment:  s.ctComment  || "",
    ht_comment:  s.htComment  || "",
    ct_initials: s.ctInitials || "",
    conduct:     s.conduct    || {},
  };
}
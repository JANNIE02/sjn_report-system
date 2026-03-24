const SUBJECTS = [
  "English Language", "Mathematics", "Science", "Social Studies",
  "Religious Education", "Kiswahili", "Music, Dance & Drama",
  "Physical Education", "Luganda"
];

const SETTINGS = {
  schoolName: "STANDARD JUNIOR NTUNGAMO",
  address: "Ntungamo, Uganda",
  tel: "Tel: 0772-000000  P.O Box 99 Ntungamo",
  year: "2025",
  term: "THREE",
  motto: "EXPLORE THE HEIGHT",
  termStart: "4th February 2026",
  termEnd: "24th April 2026",
  subjects: SUBJECTS
};

const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

function makeMarks() {
  const marks = {};
  SUBJECTS.forEach(subj => {
    marks[subj] = { botMk: rand(40, 95), mtMk: rand(40, 95), eotMk: rand(40, 95) };
  });
  return marks;
}

const NAMES = [
  "Abaasa Trevor", "Akankwasa Joy", "Ampeire Diana", "Atuhaire Brian",
  "Baingana Samuel", "Bamwesiga Grace", "Birungi Patience", "Bwire Ronald",
  "Byamukama Eric", "Chebet Sharon", "Dusabe Lionel", "Ejiku Prosper",
  "Ekyooto Martha", "Gamurorwa Ivan", "Habimana Felix", "Hakizimana Joel",
  "Isingoma Paul", "Kabayiza Ritah", "Kafeero Moses", "Kagaba Lydia",
  "Kahunde Winnie", "Kajungu Victor", "Kakooza Denis", "Kalema Stella",
  "Kamara Ismail", "Kansiime Brenda", "Karuhanga Simon", "Kasabiiti Ruth",
  "Kasande Annet", "Kayondo Richard"
];

const HOUSES  = ["Nile", "Victoria", "Rwenzori", "Elgon"];
const CLASSES = ["P.7A", "P.7B", "P.6A", "P.6B", "P.5A"];
const NON_GRADED_SUBJECTS = new Set(["literacy ii"]);

function normalizeSubject(subj = "") {
  return subj.toString().trim().toLowerCase().replace(/\s+/g, " ");
}

function getGrade(mark) {
  if (mark >= 85) return "D1";
  if (mark >= 70) return "D2";
  if (mark >= 55) return "D3";
  if (mark >= 40) return "D4";
  if (mark >= 30) return "D5";
  if (mark >= 20) return "D6";
  if (mark >= 10) return "D7";
  if (mark >= 5)  return "D8";
  return "D9";
}

function getAgg(grade) {
  return { D1:1, D2:2, D3:3, D4:4, D5:5, D6:6, D7:7, D8:8, D9:9 }[grade] || 9;
}

function calcStudent(s) {
  let totalAgg = 0, totalMk = 0, count = 0;
  const marks = { ...s.marks };
  const calcSubjects = [...new Set([...SUBJECTS, ...Object.keys(marks || {})])];

  calcSubjects.forEach(subj => {
    const m = marks[subj] || {};
    if (!marks[subj]) marks[subj] = {};
    const bot = parseFloat(m.botMk) || 0;
    const mt  = parseFloat(m.mtMk)  || 0;
    const eot = parseFloat(m.eotMk) || 0;
    const isNonGraded = NON_GRADED_SUBJECTS.has(normalizeSubject(subj));

    // Clear stale grade/agg fields on every recalculation.
    delete marks[subj].botGrade;
    delete marks[subj].botAgg;
    delete marks[subj].mtGrade;
    delete marks[subj].mtAgg;
    delete marks[subj].eotGrade;
    delete marks[subj].eotAgg;

    if (isNonGraded) return;

    if (bot > 0) { marks[subj].botGrade = getGrade(bot); marks[subj].botAgg = getAgg(marks[subj].botGrade); }
    if (mt  > 0) { marks[subj].mtGrade  = getGrade(mt);  marks[subj].mtAgg  = getAgg(marks[subj].mtGrade);  }
    if (eot > 0) {
      marks[subj].eotGrade = getGrade(eot);
      marks[subj].eotAgg   = getAgg(marks[subj].eotGrade);
      totalAgg += marks[subj].eotAgg;
      totalMk  += eot;
      count++;
    }
  });
  const avg = count ? (totalMk / count).toFixed(1) : 0;
  const division =
    totalAgg <= count * 2 ? "1" :
    totalAgg <= count * 3 ? "2" :
    totalAgg <= count * 5 ? "3" :
    totalAgg <= count * 7 ? "4" : "X";

  return { ...s, marks, _calc: { totalAgg, average: avg, division, subjectCount: count } };
}

let students = NAMES.map((name, i) => calcStudent({
  id:        `stu_${i + 1}`,
  name,
  class:     CLASSES[i % CLASSES.length],
  sex:       i % 2 === 0 ? "M" : "F",
  house:     HOUSES[i % HOUSES.length],
  marks:     makeMarks(),
  ctComment: "This pupil has worked hard this term.",
  htComment: "Approved. Keep it up!",
  ctInitials:"O.M",
  conduct: {
    punctuality: "GOOD", discipline: "GOOD",
    neatness: "GOOD", cooperation: "GOOD",
    attended: 72, outOf: 75
  }
}));

// Assign class positions
const byClass = {};
students.forEach(s => {
  if (!byClass[s.class]) byClass[s.class] = [];
  byClass[s.class].push(s);
});
Object.values(byClass).forEach(cls => {
  cls.sort((a, b) => a._calc.totalAgg - b._calc.totalAgg);
  cls.forEach((s, i) => { s._calc.position = i + 1; s._calc.outOf = cls.length; });
});

module.exports = { students, SETTINGS, SUBJECTS, getGrade, getAgg, calcStudent };

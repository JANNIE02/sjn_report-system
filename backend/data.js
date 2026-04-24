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
  if (mark >= 95) return "D1";
  if (mark >= 80) return "D2";
  if (mark >= 70) return "C3";
  if (mark >= 65) return "C4";
  if (mark >= 60) return "C5";
  if (mark >= 55) return "C6";
  if (mark >= 50) return "P7";
  if (mark >= 45) return "P8";
  return "F9";
}

function getAgg(grade) {
  return { D1:1, D2:2, C3:3, C4:4, C5:5, C6:6, P7:7, P8:8, F9:9 }[grade] || 9;
}

function calcStudent(s, settings) {
  let botAggTotal = 0, mtAggTotal = 0, eotAggTotal = 0;
  let botCount = 0, mtCount = 0, eotCount = 0;
  const marks = { ...s.marks };

  // Use per-class subjects from settings if available, fall back to stored mark keys
  const classSubjects = (settings?.classSubjects?.[s.class]) || [];
  const calcSubjects = classSubjects.length
    ? [...new Set([...classSubjects, ...Object.keys(marks || {})])]
    : [...new Set([...SUBJECTS, ...Object.keys(marks || {})])];

  calcSubjects.forEach(subj => {
    const m = marks[subj] || {};
    if (!marks[subj]) marks[subj] = {};

    const bot = (m.botMk === "" || m.botMk === null || m.botMk === undefined) ? NaN : parseFloat(m.botMk);
    const mt  = (m.mtMk  === "" || m.mtMk  === null || m.mtMk  === undefined) ? NaN : parseFloat(m.mtMk);
    const eot = (m.eotMk === "" || m.eotMk === null || m.eotMk === undefined) ? NaN : parseFloat(m.eotMk);
    const isNonGraded = NON_GRADED_SUBJECTS.has(normalizeSubject(subj));

    delete marks[subj].botGrade; delete marks[subj].botAgg;
    delete marks[subj].mtGrade;  delete marks[subj].mtAgg;
    delete marks[subj].eotGrade; delete marks[subj].eotAgg;

    if (isNonGraded) return;

    if (Number.isFinite(bot)) {
      marks[subj].botGrade = getGrade(bot);
      marks[subj].botAgg   = getAgg(marks[subj].botGrade);
      botAggTotal += marks[subj].botAgg;
      botCount++;
    }
    if (Number.isFinite(mt)) {
      marks[subj].mtGrade = getGrade(mt);
      marks[subj].mtAgg   = getAgg(marks[subj].mtGrade);
      mtAggTotal += marks[subj].mtAgg;
      mtCount++;
    }
    if (Number.isFinite(eot)) {
      marks[subj].eotGrade = getGrade(eot);
      marks[subj].eotAgg   = getAgg(marks[subj].eotGrade);
      eotAggTotal += marks[subj].eotAgg;
      eotCount++;
    }
  });

  // ── Compute overall average (across all terms and subjects) ──

  // ── FIXED: Final aggregate = sum of per-subject final agg points ──
  // For each subject, average BOT + MT + EOT marks → grade → agg point, then sum all subjects.
  let finalAggTotal = 0;
  let finalCount = 0;
  let hasFinalF9 = false;

  calcSubjects.forEach(subj => {
    const m = marks[subj] || {};
    const isNonGraded = NON_GRADED_SUBJECTS.has(normalizeSubject(subj));
    if (isNonGraded) return;

    const vals = [m.botMk, m.mtMk, m.eotMk]
      .map(v => parseFloat(v))
      .filter(v => Number.isFinite(v));

    if (!vals.length) return;

    const subjAvg   = vals.reduce((a, b) => a + b, 0) / vals.length;
    const subjGrade = getGrade(subjAvg);
    const subjAgg   = getAgg(subjGrade);

    // Store final grade/agg on the mark object for the report card to read
    marks[subj].finalMk    = parseFloat(subjAvg.toFixed(1));
    marks[subj].finalGrade = subjGrade;
    marks[subj].finalAgg   = subjAgg;

    if (subjAgg === 9) hasFinalF9 = true;
    finalAggTotal += subjAgg;
    finalCount++;
  });

  const finalMkVals = calcSubjects
    .map(subj => parseFloat(marks[subj]?.finalMk))
    .filter(v => Number.isFinite(v));
  const avg = finalMkVals.length
    ? (finalMkVals.reduce((a, b) => a + b, 0) / finalMkVals.length).toFixed(2)
    : 0;

  // ── Division from aggregate total (same thresholds for all terms) ──
const calcDivision = (aggTotal, count, marksObj, termAggKey) => {
    if (count === 0) return "X";
    const isPrePrimClass = ["BABY", "MIDDLE", "TOP"].some(p =>
      (s.class || "").toUpperCase().trim().includes(p)
    );
    if (isPrePrimClass) {
      const vals = Object.values(marksObj)
        .map(m => parseFloat(m[termAggKey === "botAgg" ? "botMk" : termAggKey === "mtAgg" ? "mtMk" : "eotMk"]))
        .filter(v => Number.isFinite(v));
      if (!vals.length) return "X";
      const termAvg = vals.reduce((a, b) => a + b, 0) / vals.length;
      return termAvg >= 90 ? "A+" :
             termAvg >= 85 ? "A"  :
             termAvg >= 70 ? "B+" :
             termAvg >= 65 ? "B"  :
             termAvg >= 60 ? "C+" :
             termAvg >= 55 ? "C"  :
             termAvg >= 50 ? "D"  :
             termAvg >= 45 ? "E"  : "F";
    }
    const hasF9 = Object.values(marksObj).some(m => m[termAggKey] === 9);
    let division =
      aggTotal <= 12 ? "1" :
      aggTotal <= 24 ? "2" :
      aggTotal <= 28 ? "3" :
      aggTotal <= 32 ? "4" :
      aggTotal <= 36 ? "U" : "X";
    if (hasF9 && division === "1") division = "2";
    else if (hasF9 && division === "2") division = "3";
    return division;
  };

  const isPrePrim = ["BABY", "MIDDLE", "TOP"].some(p =>
    (s.class || "").toUpperCase().trim().includes(p)
  );

  let finalDivision;
  if (isPrePrim) {
    const avgNum = parseFloat(avg);
    finalDivision =
      avgNum >= 90 ? "A+" :
      avgNum >= 85 ? "A"  :
      avgNum >= 70 ? "B+" :
      avgNum >= 65 ? "B"  :
      avgNum >= 60 ? "C+" :
      avgNum >= 55 ? "C"  :
      avgNum >= 50 ? "D"  :
      avgNum >= 45 ? "E"  : "F";
  } else {
    finalDivision =
      finalAggTotal <= 12 ? "1" :
      finalAggTotal <= 24 ? "2" :
      finalAggTotal <= 28 ? "3" :
      finalAggTotal <= 32 ? "4" :
      finalAggTotal <= 36 ? "U" : "X";
    if (finalCount === 0) finalDivision = "X";
    if (hasFinalF9 && finalDivision === "1") finalDivision = "2";
    else if (hasFinalF9 && finalDivision === "2") finalDivision = "3";
  }

  const botDivision = calcDivision(botAggTotal, botCount, marks, "botAgg");
  const mtDivision  = calcDivision(mtAggTotal,  mtCount,  marks, "mtAgg");
  const eotDivision = calcDivision(eotAggTotal, eotCount, marks, "eotAgg");

  return {
    ...s, marks,
    _calc: {
      botAggTotal,  botDivision,
      mtAggTotal,   mtDivision,
      eotAggTotal,  eotDivision,
      finalAggTotal,
      division: finalDivision,
      average: avg,
      subjectCount: eotCount,
    }
  };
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

// Assign class positions based on finalAggTotal (lower = better)
const byClass = {};
students.forEach(s => {
  if (!byClass[s.class]) byClass[s.class] = [];
  byClass[s.class].push(s);
});
Object.values(byClass).forEach(cls => {
  cls.sort((a, b) => {
  const aggDiff = a._calc.finalAggTotal - b._calc.finalAggTotal;
  if (aggDiff !== 0) return aggDiff;
  // Tiebreak: higher average comes first (lower position number)
  return parseFloat(b._calc.average) - parseFloat(a._calc.average);
});
  cls.forEach((s, i) => { s._calc.position = i + 1; s._calc.outOf = cls.length; });
});

module.exports = { students, SETTINGS, SUBJECTS, getGrade, getAgg, calcStudent };
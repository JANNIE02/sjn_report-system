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

async function seed() {
  const existing = await db.getSetting("schoolName");
  if (!existing) {
    console.log("🌱 Seeding settings...");
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
      await db.setSetting(k, v);
    }
    console.log("✅ Settings saved.");
  } else {
    console.log("ℹ️  Settings already exist.");
  }
  console.log("🎉 Done!");
  process.exit(0);
}

seed();

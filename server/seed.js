import { createDatabase } from "./src/db.js";
import { defineModels } from "./src/models.js";
import { seedDatabase } from "./src/seed-data.js";

async function main() {
  const db = createDatabase();
  try {
    await seedDatabase(db, defineModels(db));
    console.log("стартовые данные загружены");
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

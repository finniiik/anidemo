import { createDatabase } from "./db.js";
import { defineModels } from "./models.js";
import { createApp } from "./app.js";

async function main() {
  const db = createDatabase();
  const models = defineModels(db);
  const port = Number(process.env.PORT || 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Некорректный PORT");
  await db.authenticate();
  const server = createApp(db, models).listen(port, () =>
    console.log(`API: http://localhost:${port}`),
  );
  server.on("error", async (error) => {
    console.error(error.message);
    await db.close();
    process.exitCode = 1;
  });
  const shutdown = () =>
    server.close(async () => {
      await db.close();
    });
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

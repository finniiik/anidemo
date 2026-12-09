import dotenv from "dotenv";
import { Sequelize } from "sequelize";
import { fileURLToPath } from "node:url";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });

export function createDatabase() {
  const { DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT } = process.env;
  if (!DB_NAME || !DB_USER || !DB_HOST)
    throw new Error("Заполните DB_NAME, DB_USER и DB_HOST в server/.env");
  return new Sequelize(DB_NAME, DB_USER, DB_PASSWORD || "", {
    dialect: "postgres",
    host: DB_HOST,
    port: Number(DB_PORT || 5432),
    logging: false,
    pool: { max: 5, min: 0, acquire: 30000, idle: 10000 },
  });
}

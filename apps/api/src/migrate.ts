import { createDatabase, runMigrations } from "@oluso/db";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL first.");
const { db, pool } = createDatabase(url, 1);
await runMigrations(db);
await pool.end();
console.log("Migrations applied.");

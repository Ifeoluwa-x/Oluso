import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import * as schema from "./schema.ts";

export type Database = NodePgDatabase<typeof schema>;

export function createDatabase(url: string, max = 10): { db: Database; pool: pg.Pool } {
  const ssl = /sslmode=require|neon\.tech/.test(url) ? { rejectUnauthorized: true } : undefined;
  const pool = new pg.Pool({ connectionString: url, max, ssl });
  return { db: drizzle(pool, { schema }), pool };
}

export const migrationsFolder = join(dirname(fileURLToPath(import.meta.url)), "../migrations");

export async function runMigrations(db: Database): Promise<void> {
  await migrate(db, { migrationsFolder });
}

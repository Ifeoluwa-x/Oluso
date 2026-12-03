import { serve } from "@hono/node-server";
import { createDatabase, runMigrations, SecretBox } from "@oluso/db";
import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { WindowLimiter } from "./lib/rate-limit.ts";
import { createBullQueue } from "./lib/scan-queue.ts";
import { createVerifier } from "./verifier.ts";

const config = loadConfig();
const { db, pool } = createDatabase(config.DATABASE_URL);
await runMigrations(db);
const queue = createBullQueue(config.REDIS_URL);

const app = createApp({
  db,
  config,
  queue,
  secretBox: new SecretBox(config.ENCRYPTION_KEY),
  verify: createVerifier(config),
  limiters: {
    login: new WindowLimiter(10, 15 * 60_000),
    register: new WindowLimiter(5, 60 * 60_000),
    verify: new WindowLimiter(6, 60_000)
  }
});

const server = serve({ fetch: app.fetch, port: config.PORT, hostname: "0.0.0.0" }, (info) => {
  console.log(`Oluso API listening on port ${info.port}`);
});

const shutdown = async () => {
  server.close();
  await queue.close();
  await pool.end();
  process.exit(0);
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

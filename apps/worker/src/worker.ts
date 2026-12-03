import { Worker } from "bullmq";
import { Redis } from "ioredis";
import { and, inArray, lt } from "drizzle-orm";
import { createDatabase, runMigrations, scans, SecretBox } from "@oluso/db";
import { selectApps, testbedHosts } from "@oluso/testbed";
import { runScanJob, type JobDeps } from "./run-scan-job.ts";

const required = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} first.`);
  return value;
};

const { db, pool } = createDatabase(required("DATABASE_URL"), 5);
await runMigrations(db);
await db
  .update(scans)
  .set({ status: "failed", step: "Failed", error: "The scan was interrupted. Start it again.", finishedAt: new Date() })
  .where(and(inArray(scans.status, ["running"]), lt(scans.startedAt, new Date(Date.now() - 30 * 60_000))));
const connection = new Redis(process.env.REDIS_URL ?? "redis://127.0.0.1:6379", { maxRetriesPerRequest: null });
const testbedPort = Number(process.env.TESTBED_PORT ?? 54321);

const deps: JobDeps = {
  db,
  secretBox: new SecretBox(required("ENCRYPTION_KEY")),
  crawler: process.env.SCANNER_CRAWLER === "http" ? "http" : "browser",
  chromePath: process.env.CHROME_PATH,
  testbed:
    process.env.OLUSO_TESTBED === "1"
      ? { hosts: testbedHosts(selectApps()), ports: [testbedPort], firestoreBase: `http://firestore.oluso.test:${testbedPort}` }
      : undefined
};

const worker = new Worker("oluso-scans", async (job) => runScanJob(deps, String(job.data.scanId)), {
  connection,
  concurrency: Number(process.env.WORKER_CONCURRENCY ?? 2)
});

worker.on("failed", (job, error) => console.error(`Scan job ${job?.id} failed: ${error.message}`));
console.log("Oluso worker waiting for scans");

const shutdown = async () => {
  await worker.close();
  connection.disconnect();
  await pool.end();
  process.exit(0);
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

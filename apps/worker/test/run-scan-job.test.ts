import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import pg from "pg";
import { auditEvents, createDatabase, domains, runMigrations, scans, SecretBox, testAccounts, users, type Database } from "@oluso/db";
import { runScanJob } from "../src/run-scan-job.ts";

const adminUrl = process.env.TESTBED_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5433/postgres";
const dbName = "oluso_worker_test";
const databaseUrl = (name: string) => {
  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  return url.toString();
};
let db: Database;
let pool: pg.Pool;
const secretBox = new SecretBox("b".repeat(64));

beforeAll(async () => {
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`drop database if exists ${dbName} with (force)`);
  await admin.query(`create database ${dbName}`);
  await admin.end();
  ({ db, pool } = createDatabase(databaseUrl(dbName), 3));
  await runMigrations(db);
});

afterAll(async () => {
  await pool?.end();
});

async function seed(hostname: string, status: "queued" | "completed" = "queued") {
  const [user] = await db.insert(users).values({ email: `${hostname}@example.com`, passwordHash: "x" }).returning();
  const [domain] = await db.insert(domains).values({ userId: user!.id, hostname }).returning();
  await db.insert(testAccounts).values([
    { domainId: domain!.id, label: "A", email: "a@example.com", passwordEncrypted: secretBox.seal("pass-a") },
    { domainId: domain!.id, label: "B", email: "b@example.com", passwordEncrypted: secretBox.seal("pass-b") }
  ]);
  const [scan] = await db.insert(scans).values({ domainId: domain!.id, url: `https://${hostname}/`, status, useTestAccounts: true }).returning();
  return { user: user!, domain: domain!, scan: scan! };
}

describe("scan job", () => {
  it("marks an unreachable site as failed with a plain message and still wipes passwords", async () => {
    const { domain, scan, user } = await seed("does-not-exist.invalid");
    await runScanJob({ db, secretBox, crawler: "http" }, scan.id);
    const [after] = await db.select().from(scans).where(eq(scans.id, scan.id));
    expect(after?.status).toBe("failed");
    expect(after?.error).toMatch(/could not find this domain|did not respond|unexpected error/);
    const accounts = await db.select().from(testAccounts).where(eq(testAccounts.domainId, domain.id));
    expect(accounts.every((a) => a.passwordEncrypted === null && a.deletedAt)).toBe(true);
    const events = await db.select().from(auditEvents).where(eq(auditEvents.userId, user.id));
    expect(events.map((e) => e.action)).toContain("scan.failed");
  });

  it("ignores a scan that is not queued", async () => {
    const { scan } = await seed("already-done.invalid", "completed");
    await runScanJob({ db, secretBox, crawler: "http" }, scan.id);
    const [after] = await db.select().from(scans).where(eq(scans.id, scan.id));
    expect(after?.status).toBe("completed");
    expect(after?.startedAt).toBeNull();
  });

  it("ignores an unknown scan id", async () => {
    await expect(runScanJob({ db, secretBox }, "00000000-0000-0000-0000-000000000000")).resolves.toBeUndefined();
  });
});

describe("secret box", () => {
  it("round-trips and detects tampering", () => {
    const sealed = secretBox.seal("hunter2-password");
    expect(sealed).not.toContain("hunter2");
    expect(secretBox.open(sealed)).toBe("hunter2-password");
    const parts = sealed.split(".");
    parts[3] = Buffer.from("tampered").toString("base64url");
    expect(() => secretBox.open(parts.join("."))).toThrow();
    expect(() => new SecretBox("short")).toThrow();
  });
});

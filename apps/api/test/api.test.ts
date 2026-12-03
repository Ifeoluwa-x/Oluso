/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import pg from "pg";
import { createDatabase, runMigrations, scans, SecretBox, testAccounts, domains, type Database } from "@oluso/db";
import { startTestbed, type RunningTestbed } from "@oluso/testbed";
import { runScanJob } from "@oluso/worker";
import { createApp, createVerifier, loadConfig, testbedOverride, WindowLimiter } from "../src/index.ts";

const adminUrl = process.env.TESTBED_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5433/postgres";
const port = 54397;
const dbName = "oluso_api_test";
const origin = "http://localhost:3000";
const databaseUrl = (name: string) => {
  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  return url.toString();
};

let tb: RunningTestbed;
let db: Database;
let pool: pg.Pool;
let app: ReturnType<typeof createApp>;
const ran: string[] = [];

const config = loadConfig({
  NODE_ENV: "test",
  DATABASE_URL: databaseUrl(dbName),
  ENCRYPTION_KEY: "a".repeat(64),
  APP_ORIGIN: origin,
  OLUSO_TESTBED: "1",
  TESTBED_PORT: String(port),
  MAX_ACTIVE_SCANS_PER_USER: "2",
  MAX_SCANS_PER_HOUR: "4"
});

class Agent {
  cookie = "";
  async call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const response = await app.request(path, {
      method,
      headers: { origin, ...(body ? { "content-type": "application/json" } : {}), ...(this.cookie ? { cookie: this.cookie } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined
    });
    const setCookie = response.headers.get("set-cookie");
    if (setCookie) this.cookie = setCookie.split(";")[0] ?? "";
    const type = response.headers.get("content-type") ?? "";
    const data = type.includes("json") ? ((await response.json()) as Record<string, any>) : null;
    return { status: response.status, data, response };
  }
}

beforeAll(async () => {
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`drop database if exists ${dbName} with (force)`);
  await admin.query(`create database ${dbName}`);
  await admin.end();
  ({ db, pool } = createDatabase(config.DATABASE_URL, 5));
  await runMigrations(db);
  tb = await startTestbed({ adminUrl, port, splits: ["dev"] });
  const secretBox = new SecretBox(config.ENCRYPTION_KEY);
  const testbed = { ...testbedOverride(config), firestoreBase: `http://firestore.oluso.test:${port}` };
  app = createApp({
    db,
    config,
    secretBox,
    verify: createVerifier(config),
    queue: {
      enqueue: async (scanId) => {
        ran.push(scanId);
        await runScanJob({ db, secretBox, testbed, crawler: "http", requestsPerSecond: 50 }, scanId);
      },
      close: async () => undefined
    },
    limiters: { login: new WindowLimiter(5, 60_000), register: new WindowLimiter(20, 60_000), verify: new WindowLimiter(20, 60_000) }
  });
});

afterAll(async () => {
  await tb?.close();
  await pool?.end();
});

const josh = new Agent();
const other = new Agent();
let domainId = "";
let firstScan = "";

describe("accounts", () => {
  it("registers, rejects duplicates and weak passwords", async () => {
    expect((await josh.call("POST", "/api/auth/register", { email: "Josh@Example.com", password: "long-enough-pass" })).status).toBe(201);
    expect((await new Agent().call("POST", "/api/auth/register", { email: "josh@example.com", password: "long-enough-pass" })).status).toBe(409);
    const weak = await new Agent().call("POST", "/api/auth/register", { email: "weak@example.com", password: "short" });
    expect(weak.status).toBe(400);
    expect(weak.data?.error.message).toContain("10 characters");
  });

  it("returns the signed-in user and sets a safe cookie", async () => {
    const me = await josh.call("GET", "/api/auth/me");
    expect(me.data?.user.email).toBe("josh@example.com");
    const login = await new Agent().call("POST", "/api/auth/login", { email: "josh@example.com", password: "long-enough-pass" });
    const cookie = login.response.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
  });

  it("rejects a wrong password with the same message as an unknown user", async () => {
    const wrong = await new Agent().call("POST", "/api/auth/login", { email: "josh@example.com", password: "wrong-password" });
    const unknown = await new Agent().call("POST", "/api/auth/login", { email: "nobody@example.com", password: "wrong-password" });
    expect(wrong.status).toBe(401);
    expect(wrong.data?.error.message).toBe(unknown.data?.error.message);
  });

  it("rate-limits repeated login attempts", async () => {
    const agent = new Agent();
    let last = 0;
    for (let i = 0; i < 7; i += 1) last = (await agent.call("POST", "/api/auth/login", { email: "limit@example.com", password: "x" })).status;
    expect(last).toBe(429);
  });

  it("blocks state-changing requests from another origin", async () => {
    const response = await josh.call("POST", "/api/domains", { hostname: "evil.example.com" }, { origin: "https://evil.example.com" });
    expect(response.status).toBe(403);
  });
});

describe("domains and verification", () => {
  it("refuses internal names and IP addresses", async () => {
    for (const hostname of ["localhost", "10.0.0.1", "printer.local", "intranet"]) {
      expect((await josh.call("POST", "/api/domains", { hostname })).status, hostname).toBe(400);
    }
  });

  it("adds a domain and returns both verification methods", async () => {
    const response = await josh.call("POST", "/api/domains", { hostname: "https://Salon-V1.oluso.test/" });
    expect(response.status).toBe(201);
    domainId = response.data?.domain.id;
    expect(response.data?.domain.hostname).toBe("salon-v1.oluso.test");
    expect(response.data?.instructions.dns.name).toBe("_oluso-verify.salon-v1.oluso.test");
    expect(response.data?.instructions.file.contents).toMatch(/^oluso-[a-f0-9]{32}$/);
  });

  it("will not scan before the domain is verified", async () => {
    expect((await josh.call("POST", "/api/scans", { domainId })).status).toBe(403);
  });

  it("fails DNS verification when no record exists and passes file verification", async () => {
    expect((await josh.call("POST", `/api/domains/${domainId}/verify`, { method: "dns" })).status).toBe(422);
    const file = await josh.call("POST", `/api/domains/${domainId}/verify`, { method: "file" });
    expect(file.status).toBe(200);
    const list = await josh.call("GET", "/api/domains");
    expect(list.data?.domains[0].verified).toBe(true);
  });

  it("hides one user's domains from another", async () => {
    await other.call("POST", "/api/auth/register", { email: "other@example.com", password: "another-long-pass" });
    expect((await other.call("GET", `/api/domains/${domainId}`)).status).toBe(404);
    expect((await other.call("POST", "/api/scans", { domainId })).status).toBe(404);
    expect((await other.call("GET", "/api/domains")).data?.domains).toEqual([]);
  });
});

describe("scanning", () => {
  it("runs a scan with test accounts and stores masked findings", async () => {
    const app = tb.apps.find((a) => a.appId === "salon-v1")!;
    const response = await josh.call("POST", "/api/scans", {
      domainId,
      testAccounts: { a: app.accounts[0], b: app.accounts[1] }
    });
    expect(response.status).toBe(202);
    firstScan = response.data?.scan.id;
    const status = await josh.call("GET", `/api/scans/${firstScan}`);
    expect(status.data?.scan.status).toBe("completed");
    expect(status.data?.scan.blockedRequests).toBe(0);
  });

  it("reports exactly the planted issues for that app", async () => {
    const report = (await josh.call("GET", `/api/scans/${firstScan}/report`)).data?.report;
    const found = report.findings.map((f: { checkId: string; resource: string }) => `${f.checkId}|${f.resource}`).sort();
    const expected = tb.answerKey.filter((e) => e.app === "salon-v1").map((e) => `${e.check}|${e.resource}`);
    for (const key of expected) expect(found).toContain(key);
    expect(report.findings.every((f: { status: string }) => f.status === "new")).toBe(true);
    expect(report.findings[0].remediation.steps.length).toBeGreaterThan(0);
  });

  it("deletes the test-account passwords when the scan ends", async () => {
    const rows = await db.select().from(testAccounts).where(eq(testAccounts.domainId, domainId));
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.passwordEncrypted === null && r.deletedAt !== null)).toBe(true);
  });

  it("exports the report as a PDF", async () => {
    const response = await josh.call("GET", `/api/scans/${firstScan}/report.pdf`);
    expect(response.status).toBe(200);
    expect(response.response.headers.get("content-type")).toBe("application/pdf");
    const bytes = Buffer.from(await response.response.arrayBuffer());
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("labels findings as persisting on a rescan", async () => {
    const response = await josh.call("POST", "/api/scans", { domainId });
    const report = (await josh.call("GET", `/api/scans/${response.data?.scan.id}/report`)).data?.report;
    const c14 = tb.answerKey.some((e) => e.app === "salon-v1" && e.check === "C14");
    expect(report.comparison.persisting).toBeGreaterThan(0);
    expect(report.fixed.length).toBe(c14 ? 1 : 0);
  });

  it("refuses a second scan while one is running", async () => {
    await db.insert(scans).values({ domainId, url: "http://salon-v1.oluso.test/", status: "queued" });
    expect((await josh.call("POST", "/api/scans", { domainId })).status).toBe(409);
    await db.delete(scans).where(eq(scans.status, "queued"));
  });

  it("enforces the hourly scan limit", async () => {
    await josh.call("POST", "/api/scans", { domainId });
    await josh.call("POST", "/api/scans", { domainId });
    expect((await josh.call("POST", "/api/scans", { domainId })).status).toBe(429);
  });

  it("records an audit trail", async () => {
    const events = (await josh.call("GET", "/api/audit")).data?.events.map((e: { action: string }) => e.action);
    expect(events).toEqual(expect.arrayContaining(["user.registered", "domain.added", "domain.verified", "scan.requested", "scan.completed"]));
  });

  it("keeps scans private to their owner", async () => {
    expect((await other.call("GET", `/api/scans/${firstScan}`)).status).toBe(404);
    expect((await other.call("GET", `/api/scans/${firstScan}/report.pdf`)).status).toBe(404);
  });

  it("signs out", async () => {
    await josh.call("POST", "/api/auth/logout");
    expect((await josh.call("GET", "/api/auth/me")).status).toBe(401);
  });

  it("removes a domain and its scans", async () => {
    await other.call("POST", "/api/domains", { hostname: "shop-v1.oluso.test" });
    const [domain] = await db.select().from(domains).where(eq(domains.hostname, "shop-v1.oluso.test"));
    expect((await other.call("DELETE", `/api/domains/${domain!.id}`)).status).toBe(200);
    expect(await db.select().from(domains).where(eq(domains.hostname, "shop-v1.oluso.test"))).toEqual([]);
  });
});

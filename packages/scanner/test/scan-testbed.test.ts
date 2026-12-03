import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestbed, type RunningTestbed, type TestbedApp } from "@oluso/testbed";
import type { GuardDecision } from "@oluso/scope-guard";
import { scan } from "../src/scan.ts";
import type { ScanOptions, ScanResult } from "../src/types.ts";

const adminUrl = process.env.TESTBED_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5433/postgres";
let tb: RunningTestbed;
const results = new Map<string, ScanResult>();
const decisions: GuardDecision[] = [];

const optionsFor = (app: TestbedApp, extra: Partial<ScanOptions> = {}): ScanOptions => ({
  url: app.url,
  verifiedHost: app.domain,
  crawler: "http",
  testbed: { hosts: tb.hosts, ports: [tb.port] },
  firestoreBase: `http://firestore.oluso.test:${tb.port}`,
  requestsPerSecond: 50,
  testAccounts: [app.accounts[0]!, app.accounts[1]!],
  onDecision: (decision) => decisions.push(decision),
  ...extra
});

beforeAll(async () => {
  tb = await startTestbed({ adminUrl, port: 54398, splits: ["dev"] });
  const before = new Map<string, Record<string, string>>();
  for (const app of tb.apps) if (app.backend === "supabase") before.set(app.appId, await tb.checksums(app.appId));
  for (const app of tb.apps) results.set(app.appId, await scan(optionsFor(app)));
  for (const [appId, sums] of before) expect(await tb.checksums(appId)).toEqual(sums);
});

afterAll(async () => {
  await tb?.close();
});

const keyOf = (app: string, check: string, resource: string) => `${app}|${check}|${resource}`;

describe("scanner against the development split", () => {
  it("finds every planted issue", () => {
    const found = new Set([...results].flatMap(([app, r]) => r.findings.map((f) => keyOf(app, f.checkId, f.resource))));
    const missed = tb.answerKey.filter((e) => !found.has(keyOf(e.app, e.check, e.resource)));
    expect(missed).toEqual([]);
  });

  it("only raises extra findings of the known C10 kind", () => {
    const expected = new Set(tb.answerKey.map((e) => keyOf(e.app, e.check, e.resource)));
    const extra = [...results].flatMap(([app, r]) => r.findings.filter((f) => !expected.has(keyOf(app, f.checkId, f.resource))));
    expect(extra.every((f) => f.checkId === "C10" && f.confidence === "likely")).toBe(true);
  });

  it("reports nothing on the clean apps", () => {
    for (const app of tb.apps.filter((a) => a.appId.endsWith("-v0"))) {
      expect(results.get(app.appId)?.findings, app.appId).toEqual([]);
    }
  });

  it("never stores personal data values in evidence", () => {
    for (const result of results.values()) {
      for (const finding of result.findings) expect(finding.evidence).not.toMatch(/@[a-z0-9-]+\.example\.com|\+234/);
    }
  });

  it("only ever sent read requests and the two allowed POSTs", () => {
    const allowed = decisions.filter((d) => d.allowed);
    expect(allowed.length).toBeGreaterThan(100);
    for (const decision of allowed) {
      if (decision.method === "POST") expect(decision.url).toMatch(/\/storage\/v1\/object\/list\/|\/auth\/v1\/token\?grant_type=password$/);
      else expect(["GET", "HEAD", "OPTIONS"]).toContain(decision.method);
    }
  });

  it("contacted only the site under test and its own backend", () => {
    for (const decision of decisions.filter((d) => d.allowed)) {
      expect(new URL(decision.url).hostname).toMatch(/\.(oluso|supabase|firebaseio)\.test$/);
    }
  });
});

describe("scan options", () => {
  it("skips disabled checks for the ablation run", async () => {
    const app = tb.apps.find((a) => tb.answerKey.some((e) => e.app === a.appId && e.check === "C14"))!;
    const result = await scan(optionsFor(app, { disabledChecks: ["C14"] }));
    expect(result.findings.some((f) => f.checkId === "C14")).toBe(false);
  });

  it("notes that C14 did not run when there are no test accounts", async () => {
    const app = tb.apps.find((a) => a.backend === "supabase")!;
    const result = await scan(optionsFor(app, { testAccounts: undefined }));
    expect(result.findings.some((f) => f.checkId === "C14")).toBe(false);
    expect(result.notes.join(" ")).toContain("two-account test (C14) did not run");
  });

  it("refuses to scan a site outside the verified domain", async () => {
    const app = tb.apps[0]!;
    await expect(scan(optionsFor(app, { verifiedHost: "someone-else.oluso.test" }))).rejects.toThrow();
  });

  it("gives the same findings with the real browser crawler", async () => {
    const app = tb.apps.find((a) => tb.answerKey.filter((e) => e.app === a.appId).length >= 4)!;
    const browser = await scan(optionsFor(app, { crawler: "browser" }));
    const http = results.get(app.appId)!;
    const keys = (r: ScanResult) => r.findings.map((f) => `${f.checkId}|${f.resource}`).sort();
    expect(keys(browser)).toEqual(keys(http));
    expect(browser.stats.scripts).toBeGreaterThan(0);
  }, 60_000);
});

import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { bootstrap, mean, median, percentile, seededRandom, wilson } from "../src/stats.ts";
import { f1Of, metrics, precisionOf, recallOf, scoreApps, totals } from "../src/score.ts";
import { parseZapReport } from "../src/zap.ts";
import { codeHash, createLock, verifyLock } from "../src/lock.ts";
import { renderSummary } from "../src/summary.ts";
import { runSafetySuite } from "../src/safety.ts";
import { readabilityAudit } from "../src/readability-audit.ts";

const root = resolve(import.meta.dirname, "../../..");

describe("statistics", () => {
  it("matches a published Wilson interval", () => {
    const interval = wilson(81, 263);
    expect(interval.estimate).toBeCloseTo(0.308, 3);
    expect(interval.low).toBeCloseTo(0.2553, 3);
    expect(interval.high).toBeCloseTo(0.3662, 3);
  });

  it("keeps Wilson bounds inside 0 and 1 at the extremes", () => {
    expect(wilson(10, 10).high).toBe(1);
    expect(wilson(10, 10).low).toBeGreaterThan(0.69);
    expect(wilson(0, 10).low).toBe(0);
    expect(Number.isNaN(wilson(0, 0).estimate)).toBe(true);
  });

  it("gives the same bootstrap interval for the same seed", () => {
    const data = Array.from({ length: 30 }, (_, i) => i % 7);
    const a = bootstrap(data, mean, 500, 7);
    const b = bootstrap(data, mean, 500, 7);
    expect(a).toEqual(b);
    expect(a.low).toBeLessThanOrEqual(a.estimate);
    expect(a.high).toBeGreaterThanOrEqual(a.estimate);
  });

  it("produces uniform-looking random numbers", () => {
    const random = seededRandom(1);
    const values = Array.from({ length: 5000 }, random);
    expect(mean(values)).toBeGreaterThan(0.47);
    expect(mean(values)).toBeLessThan(0.53);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
  });

  it("computes percentiles and medians", () => {
    expect(percentile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(median([5, 1, 3])).toBe(3);
  });
});

describe("scoring", () => {
  const expected = [
    { app: "a", check: "C09", resource: "orders" },
    { app: "a", check: "C06", resource: "security-headers" },
    { app: "b", check: "C14", resource: "notes" }
  ];
  const found = [
    { app: "a", check: "C09", resource: "Orders" },
    { app: "a", check: "C10", resource: "orders" },
    { app: "b", check: "C06", resource: "security-headers" }
  ];
  const outcomes = scoreApps(["a", "b"], expected, found);

  it("matches on app, check and resource, ignoring resource case", () => {
    expect(totals(outcomes)).toEqual({ tp: 1, fp: 2, fn: 2 });
    expect(totals(outcomes, "C09")).toEqual({ tp: 1, fp: 0, fn: 0 });
  });

  it("computes precision, recall and F1", () => {
    const t = { tp: 8, fp: 2, fn: 2 };
    expect(precisionOf(t)).toBe(0.8);
    expect(recallOf(t)).toBe(0.8);
    expect(f1Of(t)).toBeCloseTo(0.8);
    expect(Number.isNaN(precisionOf({ tp: 0, fp: 0, fn: 3 }))).toBe(true);
  });

  it("attaches intervals to every metric", () => {
    const m = metrics(outcomes, undefined, 200);
    expect(m.precision.estimate).toBeCloseTo(1 / 3);
    expect(m.recall.low).toBeLessThan(m.recall.high);
  });
});

describe("ZAP report mapping", () => {
  it("maps baseline alerts to catalogue checks and keeps cookie names", () => {
    const report = {
      site: [{
        alerts: [
          { pluginid: "10038", instances: [{ uri: "http://x/" }] },
          { pluginid: "10035", instances: [{ uri: "http://x/" }] },
          { pluginid: "10010", instances: [{ param: "app_session" }] },
          { pluginid: "10096", instances: [{}] }
        ]
      }]
    };
    const parsed = parseZapReport("salon-v1", report);
    expect(parsed.labels).toEqual([
      { app: "salon-v1", check: "C06", resource: "security-headers" },
      { app: "salon-v1", check: "C07", resource: "app_session" }
    ]);
    expect(parsed.unmapped).toEqual(["10096"]);
  });
});

describe("test-key lock", () => {
  it("verifies cleanly against an unchanged tree", () => {
    const lock = createLock(root);
    expect(lock.entries).toBe(94);
    expect(verifyLock(root, lock)).toEqual([]);
  });

  it("detects a changed key or changed code", () => {
    const lock = createLock(root);
    expect(verifyLock(root, { ...lock, answerKeyHash: "0".repeat(64) })).toHaveLength(1);
    expect(verifyLock(root, { ...lock, codeHash: "0".repeat(64) })).toHaveLength(1);
    expect(codeHash(root)).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe("safety and readability audits", () => {
  it("blocks every attack in the suite", async () => {
    const suite = await runSafetySuite();
    expect(suite.total).toBeGreaterThanOrEqual(50);
    expect(suite.blocked).toBe(suite.total);
  });

  it("scores every check", () => {
    const audit = readabilityAudit();
    expect(audit.perCheck).toHaveLength(15);
    expect(audit.meanCombined).toBeGreaterThan(0);
  });
});

describe("summary", () => {
  it("marks everything not yet run as PENDING", () => {
    const text = renderSummary({});
    expect(text.match(/PENDING/g)?.length).toBeGreaterThanOrEqual(7);
  });
});

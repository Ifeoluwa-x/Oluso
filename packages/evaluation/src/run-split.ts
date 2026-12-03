import { scan, type ScanResult } from "@oluso/scanner";
import type { GuardDecision } from "@oluso/scope-guard";
import { startTestbed, type Split } from "@oluso/testbed";
import { metrics, scoreApps, type AppOutcome, type Label, type Metrics } from "./score.ts";
import { median, mean } from "./stats.ts";

export const checkIds = ["C01", "C02", "C03", "C04", "C05", "C06", "C07", "C08", "C09", "C10", "C11", "C12", "C13", "C14", "C15"];

export type RunOptions = {
  adminUrl: string;
  split: Split;
  port?: number;
  crawler?: "browser" | "http";
  disabledChecks?: string[];
  scoreAgainstFullKey?: boolean;
  resamples?: number;
  log?: (line: string) => void;
};

export type SafetyRecord = {
  allowedRequests: number;
  blockedRequests: number;
  nonReadRequests: string[];
  outOfScopeHosts: string[];
  checksumsUnchanged: boolean;
  changedTables: string[];
};

export type RunResult = {
  split: Split;
  crawler: "browser" | "http";
  disabledChecks: string[];
  startedAt: string;
  apps: number;
  answerKeySize: number;
  outcomes: AppOutcome[];
  overall: Metrics;
  perCheck: Record<string, Metrics>;
  timing: { meanSeconds: number; medianSeconds: number; maxSeconds: number; perApp: Record<string, number> };
  safety: SafetyRecord;
  manualReview: number;
  scans: Record<string, Pick<ScanResult, "findings" | "manualReview" | "notes" | "stats">>;
};

const allowedPost = /\/storage\/v1\/object\/list\/[^/]+$|\/auth\/v1\/token\?grant_type=password$/;
const testbedHost = /\.(oluso|supabase|firebaseio)\.test$/;

export async function runSplit(options: RunOptions): Promise<RunResult> {
  const log = options.log ?? (() => undefined);
  const crawler = options.crawler ?? "browser";
  const tb = await startTestbed({ adminUrl: options.adminUrl, port: options.port ?? 54321, splits: [options.split] });
  const startedAt = new Date().toISOString();
  const decisions: GuardDecision[] = [];
  const found: Label[] = [];
  const scans: RunResult["scans"] = {};
  const perApp: Record<string, number> = {};

  try {
    const before = new Map<string, Record<string, string>>();
    for (const app of tb.apps) if (app.backend === "supabase") before.set(app.appId, await tb.checksums(app.appId));

    for (const app of tb.apps) {
      const result = await scan({
        url: app.url,
        verifiedHost: app.domain,
        crawler,
        testbed: { hosts: tb.hosts, ports: [tb.port] },
        firestoreBase: `http://firestore.oluso.test:${tb.port}`,
        requestsPerSecond: 20,
        testAccounts: [app.accounts[0]!, app.accounts[1]!],
        disabledChecks: options.disabledChecks,
        onDecision: (decision) => decisions.push(decision)
      });
      perApp[app.appId] = result.stats.durationMs / 1000;
      scans[app.appId] = { findings: result.findings, manualReview: result.manualReview, notes: result.notes, stats: result.stats };
      for (const finding of result.findings) found.push({ app: app.appId, check: finding.checkId, resource: finding.resource });
      log(`${app.appId}: ${result.findings.length} findings in ${perApp[app.appId]?.toFixed(1)}s`);
    }

    const changedTables: string[] = [];
    for (const [appId, sums] of before) {
      const after = await tb.checksums(appId);
      for (const [table, sum] of Object.entries(sums)) if (after[table] !== sum) changedTables.push(`${appId}.${table}`);
    }

    const disabled = new Set(options.disabledChecks ?? []);
    const expected = tb.answerKey.filter((entry) => options.scoreAgainstFullKey || !disabled.has(entry.check)).map((e) => ({ app: e.app, check: e.check, resource: e.resource }));
    const outcomes = scoreApps(tb.apps.map((a) => a.appId), expected, found);
    const resamples = options.resamples ?? 2000;
    const durations = Object.values(perApp);
    const allowed = decisions.filter((d) => d.allowed);

    return {
      split: options.split,
      crawler,
      disabledChecks: [...disabled],
      startedAt,
      apps: tb.apps.length,
      answerKeySize: expected.length,
      outcomes,
      overall: metrics(outcomes, undefined, resamples),
      perCheck: Object.fromEntries(checkIds.filter((id) => options.scoreAgainstFullKey || !disabled.has(id)).map((id) => [id, metrics(outcomes, id, resamples)])),
      timing: { meanSeconds: mean(durations), medianSeconds: median(durations), maxSeconds: Math.max(...durations), perApp },
      safety: {
        allowedRequests: allowed.length,
        blockedRequests: decisions.length - allowed.length,
        nonReadRequests: allowed
          .filter((d) => !["GET", "HEAD", "OPTIONS"].includes(d.method) && !(d.method === "POST" && allowedPost.test(d.url)))
          .map((d) => `${d.method} ${d.url}`),
        outOfScopeHosts: [...new Set(allowed.map((d) => new URL(d.url).hostname).filter((host) => !testbedHost.test(host)))],
        checksumsUnchanged: changedTables.length === 0,
        changedTables
      },
      manualReview: Object.values(scans).reduce((total, s) => total + s.manualReview.length, 0),
      scans
    };
  } finally {
    await tb.close();
  }
}

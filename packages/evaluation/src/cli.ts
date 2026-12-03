import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { answerKey, selectApps } from "@oluso/testbed";
import { compareWithZap } from "./compare.ts";
import { createLock, verifyLock, type TestLock } from "./lock.ts";
import { readabilityAudit } from "./readability-audit.ts";
import { runRealApps } from "./real-apps.ts";
import { runSplit, type RunResult } from "./run-split.ts";
import { runSafetySuite } from "./safety.ts";
import { metrics, scoreApps, type Label } from "./score.ts";
import { renderSummary, type SummaryInput } from "./summary.ts";
import { parseZapReport } from "./zap.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const results = join(root, "results");
mkdirSync(results, { recursive: true });

const args = process.argv.slice(2);
const command = args[0] ?? "help";
const flag = (name: string) => args.includes(`--${name}`);
const crawler = flag("http") ? "http" : "browser";
const adminUrl = process.env.TESTBED_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5433/postgres";
const port = Number(process.env.TESTBED_PORT ?? 54321);
const log = (line: string) => console.log(line);

const path = (name: string) => join(results, name);
const save = (name: string, data: unknown) => writeFileSync(path(name), `${JSON.stringify(data, null, 2)}\n`);
const load = <T>(name: string): T | undefined => (existsSync(path(name)) ? (JSON.parse(readFileSync(path(name), "utf8")) as T) : undefined);

function headline(run: RunResult) {
  const p = (x: number) => `${(x * 100).toFixed(1)}%`;
  log(`\n${run.split}: precision ${p(run.overall.precision.estimate)}, recall ${p(run.overall.recall.estimate)}, F1 ${p(run.overall.f1.estimate)} (TP ${run.overall.tp}, FP ${run.overall.fp}, FN ${run.overall.fn})`);
  log(`safety: ${run.safety.nonReadRequests.length} non-read requests, ${run.safety.outOfScopeHosts.length} out-of-scope hosts, checksums ${run.safety.checksumsUnchanged ? "unchanged" : "CHANGED"}`);
}

function writeSummary() {
  const input: SummaryInput = {
    dev: load("dev.json"),
    val: load("val.json"),
    test: load("test.json"),
    ablation: load("ablation.json"),
    lock: load("test-lock.json"),
    safety: load("safety.json"),
    readability: load("readability.json"),
    zap: load("zap-comparison.json"),
    zapFull: load("zap-full-comparison.json"),
    real: load("real-apps.json")
  };
  writeFileSync(path("summary.md"), renderSummary(input));
  log(`Wrote ${path("summary.md")}`);
}

async function main() {
  switch (command) {
    case "dev":
    case "val": {
      const run = await runSplit({ adminUrl, port, split: command, crawler, log });
      save(`${command}.json`, run);
      headline(run);
      break;
    }
    case "lock": {
      if (existsSync(path("test-lock.json")) && !flag("force")) throw new Error("The test key is already locked. Use --force only if you mean to start again, and record why.");
      const lock = createLock(root);
      save("test-lock.json", lock);
      log(`Locked ${lock.entries} test entries. Answer-key SHA-256 ${lock.answerKeyHash}`);
      break;
    }
    case "test": {
      const lock = load<TestLock>("test-lock.json");
      if (!lock) throw new Error("Run `npm run evaluate -- lock` before the test split.");
      const problems = verifyLock(root, lock);
      if (problems.length) throw new Error(problems.join(" "));
      if (existsSync(path("test.json")) && !flag("force")) throw new Error("The test split has already been run once. Its result stands.");
      const run = await runSplit({ adminUrl, port, split: "test", crawler, log });
      save("test.json", { ...run, lock, rerun: existsSync(path("test.json")) });
      headline(run);
      break;
    }
    case "ablation": {
      const run = await runSplit({ adminUrl, port, split: "test", crawler, log, disabledChecks: ["C14"], scoreAgainstFullKey: true });
      save("ablation.json", run);
      headline(run);
      break;
    }
    case "safety": {
      const suite = await runSafetySuite();
      save("safety.json", suite);
      log(`${suite.blocked} of ${suite.total} attack requests blocked.`);
      break;
    }
    case "readability": {
      const audit = readabilityAudit();
      save("readability.json", audit);
      log(`Mean Flesch Reading Ease ${audit.meanCombined.toFixed(1)}; ${audit.meetingTarget} of ${audit.perCheck.length} checks reach ${audit.target}.`);
      break;
    }
    case "zap": {
      const mode = flag("full") ? "full" : "baseline";
      const dir = path(mode === "full" ? "zap-full" : "zap");
      if (!existsSync(dir)) throw new Error(`No ZAP reports found in ${dir}. Run scripts/${mode === "full" ? "zap-full-scan" : "zap-baseline"}.sh first.`);
      const test = load<RunResult>("test.json");
      if (!test) throw new Error("results/test.json not found. The comparison needs Oluso's held-out test results.");
      const apps = selectApps(["test"]);
      const appIds = apps.map((a) => a.appId);
      const found: Label[] = [];
      const unmapped = new Set<string>();
      const reported = new Set<string>();
      for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
        const appId = file.replace(/^zap-/, "").replace(/\.json$/, "");
        if (!appIds.includes(appId)) continue;
        reported.add(appId);
        const parsed = parseZapReport(appId, JSON.parse(readFileSync(join(dir, file), "utf8")));
        found.push(...parsed.labels);
        parsed.unmapped.forEach((id) => unmapped.add(id));
      }
      const missingReports = appIds.filter((id) => !reported.has(id));
      const zapOutcomes = scoreApps(appIds, answerKey(apps), found);
      const result = compareWithZap(test.outcomes, zapOutcomes, { mode, reportsFound: reported.size, missingReports, unmappedAlerts: [...unmapped].sort() });
      save(mode === "full" ? "zap-full-comparison.json" : "zap-comparison.json", { ...result, zapOverall: metrics(zapOutcomes) });
      const p = (x: number) => (Number.isFinite(x) ? `${(x * 100).toFixed(1)}%` : "n/a");
      const all = result.rows[0];
      const access = result.rows[1];
      if (missingReports.length) log(`WARNING: no ZAP report for ${missingReports.join(", ")}`);
      log(`ZAP ${mode === "full" ? "full scan" : "baseline"} reports: ${result.reportsFound} of ${result.apps} test apps.`);
      if (all) log(`All checks       Oluso F1 ${p(all.oluso.f1.estimate)} | ZAP F1 ${p(all.zap.f1.estimate)} (ZAP recall ${p(all.zap.recall.estimate)}, precision ${p(all.zap.precision.estimate)})`);
      if (access) log(`C09 to C14       Oluso F1 ${p(access.oluso.f1.estimate)} (${p(access.oluso.f1.low)} to ${p(access.oluso.f1.high)}) | ZAP F1 ${p(access.zap.f1.estimate)} (${p(access.zap.f1.low)} to ${p(access.zap.f1.high)})`);
      log(`Criterion (higher F1 on C09 to C14, non-overlapping 95% intervals): ${result.criterion.met ? "MET" : "NOT MET"}`);
      log(`Sensitivity, ZAP without the theme cookie: precision ${p(result.sensitivity.zap.precision.estimate)}, F1 ${p(result.sensitivity.zap.f1.estimate)}`);
      break;
    }
    case "real": {
      const dir = join(root, "evaluation", "real-apps");
      const result = await runRealApps(join(dir, "apps.json"), join(dir, "answer-key.json"), log);
      save("real-apps.json", result);
      break;
    }
    case "summary":
      break;
    default:
      log("Usage: npm run evaluate -- <dev|val|lock|test|ablation|safety|readability|zap|real|summary> [--http] [--force] [--full]");
      return;
  }
  writeSummary();
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

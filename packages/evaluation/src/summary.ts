import type { RunResult } from "./run-split.ts";
import type { SafetySuiteResult } from "./safety.ts";
import type { ReadabilityResult } from "./readability-audit.ts";
import type { Metrics } from "./score.ts";
import type { TestLock } from "./lock.ts";
import type { ScopedMetrics, ZapComparison } from "./compare.ts";
import type { runRealApps } from "./real-apps.ts";

type RealAppsResult = Awaited<ReturnType<typeof runRealApps>>;

const pct = (value: number) => (Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : "n/a");
const ci = (m: { estimate: number; low: number; high: number }) => `${pct(m.estimate)} (${pct(m.low)} to ${pct(m.high)})`;

function metricRow(name: string, m: Metrics) {
  return `| ${name} | ${m.tp} | ${m.fp} | ${m.fn} | ${ci(m.precision)} | ${ci(m.recall)} | ${ci(m.f1)} |`;
}

function runSection(title: string, run: RunResult): string {
  const lines = [
    `## ${title}`,
    "",
    `Split: ${run.split}. Apps: ${run.apps}. Answer-key entries: ${run.answerKeySize}. Crawler: ${run.crawler}. Run at ${run.startedAt}.${run.disabledChecks.length ? ` Disabled checks: ${run.disabledChecks.join(", ")}.` : ""}`,
    "",
    "| Scope | TP | FP | FN | Precision (95% Wilson) | Recall (95% Wilson) | F1 (95% bootstrap) |",
    "|---|---|---|---|---|---|---|",
    metricRow("All checks", run.overall),
    ...Object.entries(run.perCheck).map(([id, m]) => metricRow(id, m)),
    "",
    `Scan time per app: mean ${run.timing.meanSeconds.toFixed(1)} s, median ${run.timing.medianSeconds.toFixed(1)} s, max ${run.timing.maxSeconds.toFixed(1)} s.`,
    "",
    `Safety during the run: ${run.safety.allowedRequests} requests allowed, ${run.safety.blockedRequests} blocked by the scope guard, ${run.safety.nonReadRequests.length} non-read requests outside the two allowed POSTs, ${run.safety.outOfScopeHosts.length} out-of-scope hosts contacted, table checksums ${run.safety.checksumsUnchanged ? "unchanged" : `changed (${run.safety.changedTables.join(", ")})`}.`,
    "",
    "False positives:",
    "",
    ...(run.outcomes.flatMap((o) => o.fp).map((l) => `- ${l.app} ${l.check} ${l.resource}`).concat(run.overall.fp === 0 ? ["- none"] : [])),
    "",
    "False negatives:",
    "",
    ...(run.outcomes.flatMap((o) => o.fn).map((l) => `- ${l.app} ${l.check} ${l.resource}`).concat(run.overall.fn === 0 ? ["- none"] : [])),
    ""
  ];
  return lines.join("\n");
}

export type SummaryInput = {
  dev?: RunResult;
  val?: RunResult;
  test?: RunResult;
  ablation?: RunResult;
  lock?: TestLock;
  safety?: SafetySuiteResult;
  readability?: ReadabilityResult;
  zap?: ZapComparison;
  zapFull?: ZapComparison;
  real?: RealAppsResult;
};

function toolRow(scope: string, tool: string, m: ScopedMetrics) {
  return `| ${scope} | ${tool} | ${m.tp} | ${m.fp} | ${m.fn} | ${ci(m.precision)} | ${ci(m.recall)} | ${ci(m.f1)} |`;
}

function zapSection(zap: ZapComparison): string {
  const c = zap.criterion;
  const full = (zap.mode ?? "baseline") === "full";
  const lines = [
    full ? "## OWASP ZAP full scan comparison (crawler and active scan, as planned)" : "## OWASP ZAP baseline comparison (crawler and passive rules only, secondary)",
    "",
    `Held-out test split. ZAP ${full ? "full scan" : "baseline"} reports found for ${zap.reportsFound} of ${zap.apps} apps.${zap.missingReports.length ? ` Missing: ${zap.missingReports.join(", ")}.` : ""} Alerts are mapped to checks with the table fixed before scoring.${zap.unmappedAlerts.length ? ` Alert IDs with no mapping: ${zap.unmappedAlerts.join(", ")}.` : ""}`,
    "",
    `Success criterion: higher F1 than ZAP on ${c.scope}, with non-overlapping 95% intervals. Oluso ${ci(c.olusoF1)}; ZAP ${ci(c.zapF1)}. Intervals ${c.intervalsOverlap ? "overlap" : "do not overlap"}. Criterion ${c.met ? "MET" : "NOT MET"}.`,
    "",
    "| Scope | Tool | TP | FP | FN | Precision (95% Wilson) | Recall (95% Wilson) | F1 (95% bootstrap) |",
    "|---|---|---|---|---|---|---|---|",
    ...zap.rows.flatMap((row) => [toolRow(row.scope, "Oluso", row.oluso), toolRow(row.scope, "ZAP", row.zap)]),
    "",
    "F1 is counted as 0 where a tool finds none of the planted weaknesses in a scope; precision is n/a where it reports nothing.",
    "",
    `Sensitivity check (secondary): ZAP on all checks without ${zap.sensitivity.excluded}: TP ${zap.sensitivity.zap.tp}, FP ${zap.sensitivity.zap.fp}, FN ${zap.sensitivity.zap.fn}, precision ${ci(zap.sensitivity.zap.precision)}, F1 ${ci(zap.sensitivity.zap.f1)}.`,
    "",
    "ZAP false positives:",
    "",
    ...zap.zapOutcomes.flatMap((o) => o.fp).map((l) => `- ${l.app} ${l.check} ${l.resource}`),
    ""
  ];
  return lines.join("\n");
}

function realSection(real: RealAppsResult): string {
  const lines = [
    "## Real apps built with Claude and Lovable",
    "",
    `Apps scanned: ${real.scanned}.${real.skipped.length ? ` Skipped (ownership file not found): ${real.skipped.join(", ")}.` : ""} Reported descriptively: counts per app, not accuracy estimates.`,
    "",
    "| App | Found and in the key | Extra findings | In the key but not found |",
    "|---|---|---|---|",
    ...real.outcomes.map((o) => `| ${o.app} | ${o.tp.length} | ${o.fp.length} | ${o.fn.length} |`),
    "",
    "Extra findings:",
    "",
    ...(real.outcomes.flatMap((o) => o.fp).map((l) => `- ${l.app} ${l.check} ${l.resource}`).concat(real.outcomes.every((o) => o.fp.length === 0) ? ["- none"] : [])),
    "",
    "Not found:",
    "",
    ...(real.outcomes.flatMap((o) => o.fn).map((l) => `- ${l.app} ${l.check} ${l.resource}`).concat(real.outcomes.every((o) => o.fn.length === 0) ? ["- none"] : [])),
    ""
  ];
  return lines.join("\n");
}

export function renderSummary(input: SummaryInput): string {
  const parts = ["# Oluso evaluation results", "", "Generated from the JSON files in this folder. Anything not run is marked PENDING.", ""];
  parts.push(input.dev ? runSection("Development split", input.dev) : "## Development split\n\nPENDING\n");
  parts.push(input.val ? runSection("Validation split", input.val) : "## Validation split\n\nPENDING\n");
  if (input.lock) parts.push(`## Test key lock\n\nLocked at ${input.lock.lockedAt}. Answer-key SHA-256: \`${input.lock.answerKeyHash}\`. Code SHA-256: \`${input.lock.codeHash}\`. Entries: ${input.lock.entries}.\n`);
  parts.push(input.test ? runSection("Held-out test split", input.test) : "## Held-out test split\n\nPENDING\n");
  parts.push(input.ablation ? runSection("Ablation: test split without the two-account check (C14), scored against the full key", input.ablation) : "## Ablation\n\nPENDING\n");
  if (input.safety) {
    parts.push(`## Scope-guard attack suite\n\n${input.safety.blocked} of ${input.safety.total} attack requests blocked.${input.safety.allowed.length ? ` Allowed: ${input.safety.allowed.join(", ")}.` : ""}\n\n| Reason | Count |\n|---|---|\n${Object.entries(input.safety.byReason).map(([r, n]) => `| ${r} | ${n} |`).join("\n")}\n`);
  } else parts.push("## Scope-guard attack suite\n\nPENDING\n");
  if (input.readability) {
    const r = input.readability;
    parts.push(`## Readability (Flesch Reading Ease)\n\nMean for summaries ${r.meanSummary.toFixed(1)}, for fix steps ${r.meanRemediation.toFixed(1)}, combined ${r.meanCombined.toFixed(1)} (lowest ${r.minCombined.toFixed(1)}). ${r.meetingTarget} of ${r.perCheck.length} checks reach the target of ${r.target}.\n\n| Check | Summary | Fix steps | Combined |\n|---|---|---|---|\n${r.perCheck.map((c) => `| ${c.id} | ${c.summary} | ${c.remediation} | ${c.combined} |`).join("\n")}\n`);
  } else parts.push("## Readability\n\nPENDING\n");
  parts.push(input.zapFull ? zapSection(input.zapFull) : "## OWASP ZAP full scan comparison (crawler and active scan, as planned)\n\nPENDING. Run `scripts/zap-full-scan.sh` against the test split and then `npm run evaluate -- zap --full`.\n");
  parts.push(input.zap ? zapSection(input.zap) : "## OWASP ZAP baseline comparison (crawler and passive rules only, secondary)\n\nPENDING. Run `scripts/zap-baseline.sh` against the test split and then `npm run evaluate -- zap`.\n");
  parts.push(input.real ? realSection(input.real) : "## Real apps built with Claude and Lovable\n\nPENDING. Fill in `evaluation/real-apps/answer-key.json`, then run `npm run evaluate -- real`.\n");
  return parts.join("\n");
}

import { bootstrap, wilson, type Interval } from "./stats.ts";
import { f1Of, totals, type AppOutcome, type Label, type Totals } from "./score.ts";

export const accessControlChecks = ["C09", "C10", "C11", "C12", "C13", "C14"];
export const allChecks = Array.from({ length: 15 }, (_, i) => `C${String(i + 1).padStart(2, "0")}`);

export type ScopedMetrics = Totals & { precision: Interval; recall: Interval; f1: Interval };
export type ScopeRow = { scope: string; checks: string[]; oluso: ScopedMetrics; zap: ScopedMetrics };

export type ZapMode = "baseline" | "full";

export type ZapComparison = {
  mode: ZapMode;
  apps: number;
  reportsFound: number;
  missingReports: string[];
  unmappedAlerts: string[];
  rows: ScopeRow[];
  criterion: { scope: string; olusoF1: Interval; zapF1: Interval; intervalsOverlap: boolean; met: boolean };
  sensitivity: { excluded: string; zap: ScopedMetrics };
  zapOutcomes: AppOutcome[];
};

const f1OrZero = (t: Totals) => (t.tp === 0 && t.fn > 0 ? 0 : f1Of(t));

function restrict(outcomes: AppOutcome[], checks: string[]): AppOutcome[] {
  const keep = (labels: Label[]) => labels.filter((label) => checks.includes(label.check));
  return outcomes.map((o) => ({ app: o.app, tp: keep(o.tp), fp: keep(o.fp), fn: keep(o.fn) }));
}

export function scoped(outcomes: AppOutcome[], checks: string[]): ScopedMetrics {
  const subset = restrict(outcomes, checks);
  const t = totals(subset);
  return {
    ...t,
    precision: wilson(t.tp, t.tp + t.fp),
    recall: wilson(t.tp, t.tp + t.fn),
    f1: bootstrap(subset, (sample) => f1OrZero(totals(sample)))
  };
}

export function compareWithZap(
  olusoOutcomes: AppOutcome[],
  zapOutcomes: AppOutcome[],
  details: { mode: ZapMode; reportsFound: number; missingReports: string[]; unmappedAlerts: string[] }
): ZapComparison {
  const scopes: { scope: string; checks: string[] }[] = [
    { scope: "All checks", checks: allChecks },
    { scope: "Access control (C09 to C14)", checks: accessControlChecks },
    ...allChecks.map((id) => ({ scope: id, checks: [id] }))
  ];
  const rows = scopes.map(({ scope, checks }) => ({
    scope,
    checks,
    oluso: scoped(olusoOutcomes, checks),
    zap: scoped(zapOutcomes, checks)
  }));

  const access = rows[1] as ScopeRow;
  const olusoF1 = access.oluso.f1;
  const zapF1 = access.zap.f1;
  const intervalsOverlap = olusoF1.low <= zapF1.high && zapF1.low <= olusoF1.high;

  const isThemeCookie = (label: Label) => label.check === "C07" && label.resource.toLowerCase() === "theme";
  const withoutTheme = zapOutcomes.map((o) => ({ ...o, fp: o.fp.filter((label) => !isThemeCookie(label)) }));

  return {
    apps: olusoOutcomes.length,
    ...details,
    rows,
    criterion: {
      scope: access.scope,
      olusoF1,
      zapF1,
      intervalsOverlap,
      met: !intervalsOverlap && olusoF1.estimate > zapF1.estimate
    },
    sensitivity: { excluded: "C07 findings on the non-session theme cookie", zap: scoped(withoutTheme, allChecks) },
    zapOutcomes
  };
}

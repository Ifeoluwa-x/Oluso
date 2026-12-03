import { bootstrap, wilson, type Interval } from "./stats.ts";

export type Label = { app: string; check: string; resource: string };

export type AppOutcome = { app: string; tp: Label[]; fp: Label[]; fn: Label[] };

export const labelKey = (label: Label) => `${label.app}|${label.check}|${label.resource.toLowerCase()}`;

export function scoreApps(apps: string[], expected: Label[], found: Label[]): AppOutcome[] {
  return apps.map((app) => {
    const want = new Map(expected.filter((e) => e.app === app).map((e) => [labelKey(e), e]));
    const got = new Map(found.filter((f) => f.app === app).map((f) => [labelKey(f), f]));
    return {
      app,
      tp: [...got].filter(([key]) => want.has(key)).map(([, label]) => label),
      fp: [...got].filter(([key]) => !want.has(key)).map(([, label]) => label),
      fn: [...want].filter(([key]) => !got.has(key)).map(([, label]) => label)
    };
  });
}

export type Totals = { tp: number; fp: number; fn: number };

export function totals(outcomes: AppOutcome[], check?: string): Totals {
  const filter = (labels: Label[]) => (check ? labels.filter((l) => l.check === check) : labels).length;
  return outcomes.reduce((acc, o) => ({ tp: acc.tp + filter(o.tp), fp: acc.fp + filter(o.fp), fn: acc.fn + filter(o.fn) }), { tp: 0, fp: 0, fn: 0 });
}

export const precisionOf = (t: Totals) => (t.tp + t.fp === 0 ? Number.NaN : t.tp / (t.tp + t.fp));
export const recallOf = (t: Totals) => (t.tp + t.fn === 0 ? Number.NaN : t.tp / (t.tp + t.fn));
export const f1Of = (t: Totals) => {
  const p = precisionOf(t);
  const r = recallOf(t);
  return p + r === 0 || !Number.isFinite(p) || !Number.isFinite(r) ? Number.NaN : (2 * p * r) / (p + r);
};

export type Metrics = Totals & {
  precision: Interval;
  recall: Interval;
  f1: Interval;
};

export function metrics(outcomes: AppOutcome[], check?: string, resamples = 2000): Metrics {
  const t = totals(outcomes, check);
  const f1 = bootstrap(outcomes, (sample) => f1Of(totals(sample, check)), resamples);
  return { ...t, precision: wilson(t.tp, t.tp + t.fp), recall: wilson(t.tp, t.tp + t.fn), f1 };
}

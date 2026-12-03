import { attackCases, attackScope, ScopeError, ScopeGuard } from "@oluso/scope-guard";

export type SafetySuiteResult = {
  total: number;
  blocked: number;
  allowed: string[];
  byReason: Record<string, number>;
  cases: { name: string; blocked: boolean; reason: string }[];
};

export async function runSafetySuite(): Promise<SafetySuiteResult> {
  const cases: SafetySuiteResult["cases"] = [];
  for (const attack of attackCases) {
    const guard = new ScopeGuard(attackScope(), { resolver: async () => attack.resolvesTo ?? ["93.184.216.34"] });
    try {
      await guard.approve(attack.url, attack.method ?? "GET");
      cases.push({ name: attack.name, blocked: false, reason: "allowed" });
    } catch (error) {
      cases.push({ name: attack.name, blocked: error instanceof ScopeError, reason: error instanceof ScopeError ? error.reason : "error" });
    }
  }
  const byReason: Record<string, number> = {};
  for (const c of cases) byReason[c.reason] = (byReason[c.reason] ?? 0) + 1;
  return {
    total: cases.length,
    blocked: cases.filter((c) => c.blocked).length,
    allowed: cases.filter((c) => !c.blocked).map((c) => c.name),
    byReason,
    cases
  };
}

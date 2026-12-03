import { compareSeverity, getCheck, loadCatalogue, rateSeverity, severityLevels, type Severity } from "@oluso/catalogue";
import { fingerprint } from "./fingerprint.ts";
import { remediationFor } from "./remediation.ts";
import type { ComparedFinding, Finding, FindingInput, FindingStatus, Report, SeverityCounts } from "./types.ts";

export type RateOptions = { fieldsByResource?: Record<string, string[]> };

export function enrichFinding(domain: string, input: FindingInput, options: RateOptions = {}): Finding {
  const catalogue = loadCatalogue();
  const check = getCheck(input.checkId);
  const severity = rateSeverity(check, { personalData: input.personalDataFields.length > 0, confidence: input.confidence });
  return {
    ...input,
    fingerprint: fingerprint(domain, input.checkId, input.resource),
    title: check.name,
    severity,
    whyItMatters: check.summary,
    ndpaNote: input.personalDataFields.length > 0 || check.id.match(/^C(0[124]|1[0-4])$/) ? check.ndpaNote : undefined,
    owasp: check.owasp.map((id) => ({ id, name: catalogue.owasp.find((o) => o.id === id)?.name ?? id })),
    cwe: check.cwe,
    ndpa: check.ndpa.map((key) => {
      const section = catalogue.ndpa.find((s) => s.key === key);
      return { section: section?.section ?? key, title: section?.title ?? "" };
    }),
    remediation: remediationFor(check, input, options.fieldsByResource?.[input.resource] ?? input.personalDataFields)
  };
}

export function sortFindings<T extends Finding>(findings: T[]): T[] {
  return [...findings].sort((a, b) => compareSeverity(a.severity, b.severity) || a.checkId.localeCompare(b.checkId) || a.resource.localeCompare(b.resource));
}

export function countBySeverity(findings: { severity: Severity }[]): SeverityCounts {
  const counts = Object.fromEntries(severityLevels.map((level) => [level, 0])) as SeverityCounts;
  for (const finding of findings) counts[finding.severity] += 1;
  return counts;
}

export function compareFindings(current: Finding[], previous: Finding[] | null): ComparedFinding[] {
  if (!previous) return current.map((finding) => ({ ...finding, status: "new" }));
  const before = new Set(previous.map((finding) => finding.fingerprint));
  const now = new Set(current.map((finding) => finding.fingerprint));
  const compared: ComparedFinding[] = current.map((finding) => ({ ...finding, status: before.has(finding.fingerprint) ? "persisting" : "new" }));
  for (const old of previous) if (!now.has(old.fingerprint)) compared.push({ ...old, status: "fixed" });
  return compared;
}

export type BuildReportInput = {
  domain: string;
  scannedAt: string;
  findings: FindingInput[];
  previous?: { scannedAt: string; findings: Finding[] } | null;
  manualReview?: Report["manualReview"];
  notes?: string[];
};

export function buildReport(input: BuildReportInput): Report {
  const enriched = input.findings.map((finding) => enrichFinding(input.domain, finding));
  const compared = compareFindings(enriched, input.previous?.findings ?? null);
  const open = sortFindings(compared.filter((finding) => finding.status !== "fixed"));
  const fixed = sortFindings(compared.filter((finding) => finding.status === "fixed"));
  const statusCounts = (status: FindingStatus) => compared.filter((finding) => finding.status === status).length;
  return {
    domain: input.domain,
    scannedAt: input.scannedAt,
    findings: open,
    fixed,
    counts: countBySeverity(open),
    comparison: input.previous ? { new: statusCounts("new"), persisting: statusCounts("persisting"), fixed: statusCounts("fixed") } : null,
    previousScanAt: input.previous?.scannedAt,
    manualReview: input.manualReview ?? [],
    notes: input.notes ?? []
  };
}

import type { Confidence, Severity } from "@oluso/catalogue";

export type FindingInput = {
  checkId: string;
  resource: string;
  confidence: Confidence;
  evidence: string;
  personalDataFields: string[];
};

export type FixStep = { text: string };

export type Remediation = { steps: string[]; snippet?: { language: "sql" | "json" | "rules" | "text"; code: string } };

export type Finding = FindingInput & {
  fingerprint: string;
  title: string;
  severity: Severity;
  whyItMatters: string;
  ndpaNote?: string;
  owasp: { id: string; name: string }[];
  cwe: string[];
  ndpa: { section: string; title: string }[];
  remediation: Remediation;
};

export type FindingStatus = "new" | "persisting" | "fixed";

export type ComparedFinding = Finding & { status: FindingStatus };

export type Comparison = { findings: ComparedFinding[]; counts: Record<FindingStatus, number>; previousScanAt?: string };

export type SeverityCounts = Record<Severity, number>;

export type Report = {
  domain: string;
  scannedAt: string;
  findings: ComparedFinding[];
  fixed: ComparedFinding[];
  counts: SeverityCounts;
  comparison: Comparison["counts"] | null;
  previousScanAt?: string;
  manualReview: { checkId: string; resource: string; note: string }[];
  notes: string[];
};

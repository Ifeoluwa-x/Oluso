export type Severity = "info" | "low" | "medium" | "high" | "critical";
export type FindingStatus = "new" | "persisting" | "fixed";
export type ScanStatus = "queued" | "running" | "completed" | "failed";

export type SeverityCounts = { critical: number; high: number; medium: number; low: number };

export type DomainSummary = {
  id: string;
  hostname: string;
  createdAt: string;
  verified: boolean;
  verifiedAt: string | null;
  verifiedBy: "dns" | "file" | null;
  latestScan: { id: string; status: ScanStatus; finishedAt: string | null; counts: SeverityCounts } | null;
};

export type Instructions = {
  dns: { type: string; name: string; value: string };
  file: { path: string; url: string; contents: string };
};

export type DomainDetail = {
  domain: { id: string; hostname: string; verified: boolean; verifiedAt: string | null; verifiedBy: "dns" | "file" | null };
  instructions: Instructions;
  testAccounts: { label: "A" | "B"; email: string }[];
  scans: { id: string; status: ScanStatus; createdAt: string; finishedAt: string | null }[];
};

export type ScanStats = { pages: number; scripts: number; requests: number; blocked: number; durationMs: number; backend: string };

export type Scan = {
  id: string;
  domainId: string;
  hostname: string;
  url: string;
  status: ScanStatus;
  step: string | null;
  error: string | null;
  useTestAccounts: boolean;
  stats: ScanStats | null;
  blockedRequests: number;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
};

export type ScanListItem = { id: string; domainId: string; hostname: string; status: ScanStatus; step: string | null; createdAt: string; finishedAt: string | null };

export type Finding = {
  checkId: string;
  resource: string;
  confidence: "confirmed" | "likely";
  evidence: string;
  personalDataFields: string[];
  fingerprint: string;
  title: string;
  severity: Severity;
  whyItMatters: string;
  ndpaNote?: string;
  owasp: { id: string; name: string }[];
  cwe: string[];
  ndpa: { section: string; title: string }[];
  remediation: { steps: string[]; snippet?: { language: string; code: string } };
  status: FindingStatus;
};

export type Report = {
  domain: string;
  scannedAt: string;
  findings: Finding[];
  fixed: Finding[];
  counts: Record<Severity, number>;
  comparison: { new: number; persisting: number; fixed: number } | null;
  previousScanAt?: string;
  manualReview: { checkId: string; resource: string; note: string }[];
  notes: string[];
};

import type { GuardDecision, TestbedOverride } from "@oluso/scope-guard";

export type Confidence = "confirmed" | "likely";

export type RawFinding = {
  checkId: string;
  resource: string;
  confidence: Confidence;
  evidence: string;
  personalDataFields: string[];
};

export type ManualReview = { checkId: string; resource: string; note: string };

export type TestAccount = { email: string; password: string };

export type ScanOptions = {
  url: string;
  verifiedHost: string;
  includeSubdomains?: boolean;
  testAccounts?: [TestAccount, TestAccount];
  crawler?: "browser" | "http";
  chromePath?: string;
  maxPages?: number;
  firestoreBase?: string;
  testbed?: TestbedOverride;
  requestsPerSecond?: number;
  disabledChecks?: string[];
  onProgress?: (step: ScanStep, detail: string) => void;
  onDecision?: (decision: GuardDecision) => void;
};

export type ScanStep = "crawl" | "passive" | "backend" | "cross-account" | "done";

export type Script = { url: string; body: string };

export type ObservedResponse = { url: string; status: number; headers: Record<string, string>; setCookies: string[] };

export type ObservedRequest = { url: string; method: string; headers: Record<string, string> };

export type CrawlResult = {
  startUrl: string;
  document: ObservedResponse & { body: string };
  pages: string[];
  scripts: Script[];
  responses: ObservedResponse[];
  requests: ObservedRequest[];
  blocked: string[];
};

export type ScanResult = {
  url: string;
  findings: RawFinding[];
  manualReview: ManualReview[];
  notes: string[];
  stats: { pages: number; scripts: number; requests: number; blocked: number; durationMs: number; backend: string };
};

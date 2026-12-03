import { and, eq } from "drizzle-orm";
import { auditEvents, domains, findings, scans, testAccounts, type Database, type SecretBox } from "@oluso/db";
import { enrichFinding } from "@oluso/reporting";
import { scan, type ScanOptions, type TestAccount } from "@oluso/scanner";
import type { TestbedOverride } from "@oluso/scope-guard";

export type JobDeps = {
  db: Database;
  secretBox: SecretBox;
  testbed?: TestbedOverride & { firestoreBase: string };
  crawler?: ScanOptions["crawler"];
  chromePath?: string;
  requestsPerSecond?: number;
};

const stepLabels: Record<string, string> = {
  crawl: "Crawling the site",
  passive: "Checking scripts and files",
  backend: "Testing the database and storage",
  "cross-account": "Comparing the two test accounts",
  done: "Writing the report"
};

export async function runScanJob(deps: JobDeps, scanId: string): Promise<void> {
  const { db } = deps;
  const [row] = await db.select({ scan: scans, domain: domains }).from(scans).innerJoin(domains, eq(domains.id, scans.domainId)).where(eq(scans.id, scanId)).limit(1);
  if (!row || row.scan.status !== "queued") return;
  const { scan: job, domain } = row;

  await db.update(scans).set({ status: "running", startedAt: new Date(), step: "Starting" }).where(eq(scans.id, scanId));
  let blocked = 0;
  const blockedSamples: string[] = [];

  try {
    let accounts: [TestAccount, TestAccount] | undefined;
    if (job.useTestAccounts) {
      const rows = await db.select().from(testAccounts).where(eq(testAccounts.domainId, domain.id));
      const a = rows.find((r) => r.label === "A");
      const b = rows.find((r) => r.label === "B");
      if (a?.passwordEncrypted && b?.passwordEncrypted) {
        accounts = [
          { email: a.email, password: deps.secretBox.open(a.passwordEncrypted) },
          { email: b.email, password: deps.secretBox.open(b.passwordEncrypted) }
        ];
      }
    }

    const result = await scan({
      url: job.url,
      verifiedHost: domain.hostname,
      testAccounts: accounts,
      crawler: deps.crawler,
      chromePath: deps.chromePath,
      requestsPerSecond: deps.requestsPerSecond,
      testbed: deps.testbed ? { hosts: deps.testbed.hosts, ports: deps.testbed.ports } : undefined,
      firestoreBase: deps.testbed?.firestoreBase,
      onProgress: (step) => {
        void db.update(scans).set({ step: stepLabels[step] ?? step }).where(eq(scans.id, scanId)).catch(() => undefined);
      },
      onDecision: (decision) => {
        if (decision.allowed) return;
        blocked += 1;
        if (blockedSamples.length < 20) blockedSamples.push(`${decision.method} ${decision.url} (${decision.reason})`);
      }
    });

    const previousFingerprints = new Set<string>();
    if (job.previousScanId) {
      const prev = await db.select({ fingerprint: findings.fingerprint }).from(findings).where(eq(findings.scanId, job.previousScanId));
      prev.forEach((f) => previousFingerprints.add(f.fingerprint));
    }

    await db.transaction(async (tx) => {
      if (result.findings.length) {
        await tx.insert(findings).values(
          result.findings.map((raw) => {
            const finding = enrichFinding(domain.hostname, raw);
            return {
              scanId,
              checkId: finding.checkId,
              resource: finding.resource,
              severity: finding.severity,
              confidence: finding.confidence,
              personalDataFields: finding.personalDataFields,
              evidenceMasked: finding.evidence,
              fingerprint: finding.fingerprint,
              rescanLabel: previousFingerprints.has(finding.fingerprint) ? ("persisting" as const) : ("new" as const)
            };
          })
        );
      }
      await tx
        .update(scans)
        .set({
          status: "completed",
          step: "Finished",
          finishedAt: new Date(),
          stats: result.stats,
          notes: result.notes,
          manualReview: result.manualReview,
          blockedRequests: blocked
        })
        .where(eq(scans.id, scanId));
      await tx.insert(auditEvents).values({
        userId: domain.userId,
        action: "scan.completed",
        target: domain.hostname,
        detail: { scanId, findings: result.findings.length, blockedRequests: blocked, blockedSamples }
      });
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await db.update(scans).set({ status: "failed", step: "Failed", error: friendlyError(message), finishedAt: new Date(), blockedRequests: blocked }).where(eq(scans.id, scanId));
    await db.insert(auditEvents).values({ userId: domain.userId, action: "scan.failed", target: domain.hostname, detail: { scanId, error: message, blockedSamples } });
  } finally {
    if (job.useTestAccounts) {
      await db
        .update(testAccounts)
        .set({ passwordEncrypted: null, deletedAt: new Date() })
        .where(and(eq(testAccounts.domainId, domain.id)));
    }
  }
}

function friendlyError(message: string): string {
  if (/out of scope|host-out-of-scope|internal-address/i.test(message)) return "The site redirected somewhere outside your verified domain, so the scan stopped.";
  if (/dns-failure|ENOTFOUND/i.test(message)) return "Oluso could not find this domain in DNS.";
  if (/timeout|ETIMEDOUT|ECONNREFUSED/i.test(message)) return "The site did not respond in time.";
  return "The scan stopped because of an unexpected error. Try again, and contact us if it happens again.";
}

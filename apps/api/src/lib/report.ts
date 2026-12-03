import { and, asc, eq } from "drizzle-orm";
import { domains, findings, scans, type Database } from "@oluso/db";
import { buildReport, enrichFinding, type Report } from "@oluso/reporting";

type FindingRow = typeof findings.$inferSelect;

const toInput = (row: FindingRow) => ({
  checkId: row.checkId,
  resource: row.resource,
  confidence: row.confidence,
  evidence: row.evidenceMasked,
  personalDataFields: row.personalDataFields
});

export async function loadReport(db: Database, scanId: string, userId: string): Promise<{ report: Report; scan: typeof scans.$inferSelect } | null> {
  const [row] = await db
    .select({ scan: scans, domain: domains })
    .from(scans)
    .innerJoin(domains, eq(domains.id, scans.domainId))
    .where(and(eq(scans.id, scanId), eq(domains.userId, userId)))
    .limit(1);
  if (!row || row.scan.status !== "completed") return row ? { report: emptyReport(row.domain.hostname, row.scan), scan: row.scan } : null;

  const current = await db.select().from(findings).where(eq(findings.scanId, scanId)).orderBy(asc(findings.createdAt));
  let previous: { scannedAt: string; findings: ReturnType<typeof enrichFinding>[] } | null = null;
  if (row.scan.previousScanId) {
    const [prevScan] = await db.select().from(scans).where(eq(scans.id, row.scan.previousScanId)).limit(1);
    if (prevScan) {
      const prevRows = await db.select().from(findings).where(eq(findings.scanId, prevScan.id));
      previous = {
        scannedAt: (prevScan.finishedAt ?? prevScan.createdAt).toISOString(),
        findings: prevRows.map((f) => enrichFinding(row.domain.hostname, toInput(f)))
      };
    }
  }
  const report = buildReport({
    domain: row.domain.hostname,
    scannedAt: (row.scan.finishedAt ?? row.scan.createdAt).toISOString(),
    findings: current.map(toInput),
    previous,
    manualReview: row.scan.manualReview ?? [],
    notes: row.scan.notes ?? []
  });
  return { report, scan: row.scan };
}

function emptyReport(hostname: string, scan: typeof scans.$inferSelect): Report {
  return buildReport({ domain: hostname, scannedAt: scan.createdAt.toISOString(), findings: [] });
}

import { describe, expect, it } from "vitest";
import { loadCatalogue } from "@oluso/catalogue";
import {
  buildReport,
  compareFindings,
  countSyllables,
  enrichFinding,
  fingerprint,
  fleschReadingEase,
  pdfSafe,
  remediationFor,
  renderReportPdf,
  type FindingInput
} from "../src/index.ts";

const table: FindingInput = { checkId: "C09", resource: "bookings", confidence: "confirmed", evidence: "Anyone can read bookings.", personalDataFields: ["phone", "customer_name"] };
const writable: FindingInput = { checkId: "C10", resource: "bookings", confidence: "likely", evidence: "Likely writable.", personalDataFields: ["phone"] };
const headers: FindingInput = { checkId: "C06", resource: "security-headers", confidence: "confirmed", evidence: "Missing HSTS.", personalDataFields: [] };

describe("fingerprints", () => {
  it("are stable and ignore case and spacing in the resource", () => {
    expect(fingerprint("shop.ng", "C09", "Orders ")).toBe(fingerprint("SHOP.ng", "c09", "orders"));
    expect(fingerprint("shop.ng", "C09", "orders")).not.toBe(fingerprint("shop.ng", "C10", "orders"));
    expect(fingerprint("a.ng", "C09", "orders")).not.toBe(fingerprint("b.ng", "C09", "orders"));
  });
});

describe("rating and mapping", () => {
  it("raises severity when personal data is exposed", () => {
    expect(enrichFinding("shop.ng", table).severity).toBe("critical");
    expect(enrichFinding("shop.ng", { ...table, personalDataFields: [] }).severity).toBe("high");
  });

  it("steps a likely finding down one level", () => {
    expect(enrichFinding("shop.ng", writable).severity).toBe("high");
  });

  it("maps to OWASP, CWE and NDPA sections", () => {
    const finding = enrichFinding("shop.ng", table);
    expect(finding.owasp[0]).toEqual({ id: "A01:2025", name: "Broken Access Control" });
    expect(finding.cwe).toContain("CWE-862");
    expect(finding.ndpa.map((n) => n.section)).toContain("Section 39");
    expect(finding.ndpaNote).toBeTruthy();
  });

  it("leaves the NDPA note off a header finding", () => {
    expect(enrichFinding("shop.ng", headers).ndpaNote).toBeUndefined();
  });
});

describe("remediation", () => {
  const check = (id: string) => loadCatalogue().checks.find((c) => c.id === id)!;

  it("writes SQL for the exposed table using its owner column", () => {
    const fix = remediationFor(check("C09"), table, ["id", "owner_id", "phone"]);
    expect(fix.snippet?.language).toBe("sql");
    expect(fix.snippet?.code).toContain("alter table public.bookings enable row level security;");
    expect(fix.snippet?.code).toContain("(select auth.uid()) = owner_id");
  });

  it("quotes unusual table names safely", () => {
    const fix = remediationFor(check("C09"), { ...table, resource: 'Bad"Name' });
    expect(fix.snippet?.code).toContain('public."Bad""Name"');
  });

  it("gives Firestore rules for a collection and RTDB rules for the database", () => {
    expect(remediationFor(check("C12"), { ...table, checkId: "C12", resource: "firestore:members" }).snippet?.code).toContain("match /members/{docId}");
    expect(remediationFor(check("C12"), { ...table, checkId: "C12", resource: "rtdb" }).snippet?.language).toBe("json");
  });

  it("keeps the catalogue steps", () => {
    expect(remediationFor(check("C04"), { ...headers, checkId: "C04", resource: "/.env" }).steps).toEqual(check("C04").remediation);
  });
});

describe("comparing scans", () => {
  const before = [enrichFinding("shop.ng", table), enrichFinding("shop.ng", headers)];
  const after = [enrichFinding("shop.ng", table), enrichFinding("shop.ng", writable)];

  it("labels findings new, persisting and fixed", () => {
    const statuses = compareFindings(after, before).map((f) => `${f.checkId}:${f.status}`).sort();
    expect(statuses).toEqual(["C06:fixed", "C09:persisting", "C10:new"]);
  });

  it("treats every finding as new on a first scan", () => {
    expect(compareFindings(after, null).every((f) => f.status === "new")).toBe(true);
  });

  it("builds a report sorted by severity with counts", () => {
    const report = buildReport({ domain: "shop.ng", scannedAt: "2026-11-20T10:00:00Z", findings: [writable, table], previous: { scannedAt: "2026-11-01T10:00:00Z", findings: before } });
    expect(report.findings.map((f) => f.severity)).toEqual(["critical", "high"]);
    expect(report.counts).toMatchObject({ critical: 1, high: 1, low: 0 });
    expect(report.comparison).toEqual({ new: 1, persisting: 1, fixed: 1 });
    expect(report.fixed.map((f) => f.checkId)).toEqual(["C06"]);
  });
});

describe("readability", () => {
  it("counts syllables sensibly", () => {
    expect(countSyllables("cat")).toBe(1);
    expect(countSyllables("table")).toBe(2);
    expect(countSyllables("security")).toBe(4);
  });

  it("scores simple text higher than dense text", () => {
    const simple = fleschReadingEase("Turn on the lock. Then check it works. Run the scan again.");
    const dense = fleschReadingEase("Implementation of comprehensive authorisation infrastructure necessitates organisational prioritisation of configuration verification.");
    expect(simple).toBeGreaterThan(80);
    expect(dense).toBeLessThan(10);
  });

  it("scores the catalogue's plain-language summaries as fairly easy on average", () => {
    const scores = loadCatalogue().checks.map((c) => fleschReadingEase(c.summary));
    const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
    expect(mean).toBeGreaterThan(40);
  });
});

describe("PDF report", () => {
  it("renders a valid PDF for a report with findings", async () => {
    const report = buildReport({
      domain: "shop.ng",
      scannedAt: "2026-11-20T10:00:00Z",
      findings: [table, writable, headers],
      manualReview: [{ checkId: "C14", resource: "notes", note: "No owner column." }],
      notes: ["Found a Supabase project."]
    });
    const pdf = await renderReportPdf(report);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(3000);
  });

  it("renders an empty report", async () => {
    const pdf = await renderReportPdf(buildReport({ domain: "clean.ng", scannedAt: "2026-11-20T10:00:00Z", findings: [] }));
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("replaces characters the built-in fonts cannot draw", () => {
    expect(pdfSafe("₦5,000 – “ok”")).toBe("NGN 5,000 - \"ok\"");
  });
});

import { describe, expect, it } from "vitest";
import rawChecks from "../data/checks.json" with { type: "json" };
import rawOwasp from "../data/owasp-categories.json" with { type: "json" };
import rawNdpa from "../data/ndpa-sections.json" with { type: "json" };
import rawIndicators from "../data/personal-data-indicators.json" with { type: "json" };
import { CatalogueError, getCheck, loadCatalogue, validateCatalogue } from "../src/index.ts";

const raw = { checks: rawChecks, owasp: rawOwasp, ndpa: rawNdpa, indicators: rawIndicators };

function withCheck(change: (check: Record<string, unknown>) => void) {
  const checks = structuredClone(rawChecks) as Record<string, unknown>[];
  change(checks[0] as Record<string, unknown>);
  return { ...raw, checks };
}

describe("catalogue contents", () => {
  const catalogue = loadCatalogue();

  it("has at least 14 checks with unique ids", () => {
    const ids = catalogue.checks.map((check) => check.id);
    expect(ids.length).toBeGreaterThanOrEqual(14);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("covers both passive and active checks", () => {
    expect(catalogue.checks.some((check) => check.kind === "passive")).toBe(true);
    expect(catalogue.checks.some((check) => check.kind === "active")).toBe(true);
  });

  it("maps every check to OWASP, NDPA, a severity and remediation", () => {
    for (const check of catalogue.checks) {
      expect(check.owasp.length).toBeGreaterThan(0);
      expect(check.ndpa.length).toBeGreaterThan(0);
      expect(check.baseSeverity).toBeDefined();
      expect(check.remediation.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("maps every check that can expose personal data to Section 39 and gives an NDPA note", () => {
    const exposing = catalogue.checks.filter((check) => check.severityWithPersonalData || check.ndpa.includes("s40"));
    expect(exposing.length).toBeGreaterThan(0);
    for (const check of exposing) {
      expect(check.ndpa).toContain("s39");
      expect(check.ndpaNote).toBeDefined();
    }
  });

  it("marks the cross-account check as needing test accounts", () => {
    expect(getCheck("C14").requires).toBe("testAccounts");
  });

  it("throws for an unknown check id", () => {
    expect(() => getCheck("C99")).toThrow(CatalogueError);
  });
});

describe("catalogue validation", () => {
  it("rejects a check with no remediation", () => {
    expect(() => validateCatalogue(withCheck((check) => (check.remediation = [])))).toThrow();
  });

  it("rejects an unknown OWASP category", () => {
    expect(() => validateCatalogue(withCheck((check) => (check.owasp = ["A09:2025"])))).toThrow(CatalogueError);
  });

  it("rejects an unknown NDPA section", () => {
    expect(() => validateCatalogue(withCheck((check) => (check.ndpa = ["s99"])))).toThrow(CatalogueError);
  });

  it("rejects a CWE that is not mapped to the check's OWASP category", () => {
    expect(() => validateCatalogue(withCheck((check) => (check.cwe = ["CWE-942"])))).toThrow(CatalogueError);
  });

  it("rejects a check with no CWE and no OWASP note", () => {
    expect(() => validateCatalogue(withCheck((check) => (check.cwe = [])))).toThrow();
  });

  it("rejects duplicate ids", () => {
    const checks = structuredClone(rawChecks) as Record<string, unknown>[];
    (checks[1] as Record<string, unknown>).id = "C01";
    expect(() => validateCatalogue({ ...raw, checks })).toThrow(CatalogueError);
  });

  it("rejects unexpected fields", () => {
    expect(() => validateCatalogue(withCheck((check) => (check.extra = true)))).toThrow();
  });
});

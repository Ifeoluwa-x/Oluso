import { z } from "zod";
import rawChecks from "../data/checks.json" with { type: "json" };
import rawOwasp from "../data/owasp-categories.json" with { type: "json" };
import rawNdpa from "../data/ndpa-sections.json" with { type: "json" };
import rawIndicators from "../data/personal-data-indicators.json" with { type: "json" };
import {
  checkSchema,
  ndpaSectionSchema,
  owaspCategorySchema,
  personalDataIndicatorsSchema,
  severityLevels,
  type Check,
  type NdpaSection,
  type OwaspCategory,
  type Severity
} from "./catalogue-schema.ts";

export type Catalogue = {
  checks: Check[];
  owasp: OwaspCategory[];
  ndpa: NdpaSection[];
  personalDataTerms: string[];
};

export type RawCatalogue = {
  checks: unknown;
  owasp: unknown;
  ndpa: unknown;
  indicators: unknown;
};

export class CatalogueError extends Error {}

export function validateCatalogue(raw: RawCatalogue): Catalogue {
  const checks = z.array(checkSchema).parse(raw.checks);
  const owasp = z.array(owaspCategorySchema).parse(raw.owasp);
  const ndpa = z.array(ndpaSectionSchema).parse(raw.ndpa);
  const indicators = personalDataIndicatorsSchema.parse(raw.indicators);

  const problems: string[] = [];
  const ids = new Set<string>();
  const owaspById = new Map(owasp.map((category) => [category.id, category]));
  const ndpaKeys = new Set(ndpa.map((section) => section.key));

  for (const check of checks) {
    if (ids.has(check.id)) problems.push(`${check.id}: duplicate id`);
    ids.add(check.id);

    for (const categoryId of check.owasp) {
      if (!owaspById.has(categoryId)) problems.push(`${check.id}: unknown OWASP category ${categoryId}`);
    }

    for (const key of check.ndpa) {
      if (!ndpaKeys.has(key)) problems.push(`${check.id}: unknown NDPA section ${key}`);
    }

    for (const cwe of check.cwe) {
      const mapped = check.owasp.some((categoryId) => owaspById.get(categoryId)?.relevantCwes.includes(cwe));
      if (!mapped) problems.push(`${check.id}: ${cwe} is not mapped to any of its OWASP categories`);
    }

    if (check.severityWithPersonalData && rank(check.severityWithPersonalData) < rank(check.baseSeverity)) {
      problems.push(`${check.id}: severity with personal data is lower than base severity`);
    }
  }

  if (problems.length > 0) throw new CatalogueError(problems.join("\n"));

  return { checks, owasp, ndpa, personalDataTerms: indicators.terms };
}

function rank(level: Severity): number {
  return severityLevels.indexOf(level);
}

let cached: Catalogue | undefined;

export function loadCatalogue(): Catalogue {
  cached ??= validateCatalogue({
    checks: rawChecks,
    owasp: rawOwasp,
    ndpa: rawNdpa,
    indicators: rawIndicators
  });
  return cached;
}

export function getCheck(id: string): Check {
  const check = loadCatalogue().checks.find((item) => item.id === id);
  if (!check) throw new CatalogueError(`Unknown check ${id}`);
  return check;
}

import { severityLevels, type Check, type Severity } from "./catalogue-schema.ts";

export type Confidence = "confirmed" | "likely";

export type SeverityInput = {
  personalData: boolean;
  confidence: Confidence;
};

export function rateSeverity(check: Check, input: SeverityInput): Severity {
  const start =
    input.personalData && check.severityWithPersonalData ? check.severityWithPersonalData : check.baseSeverity;

  if (input.confidence === "likely") return stepDown(start);
  return start;
}

function stepDown(level: Severity): Severity {
  const index = severityLevels.indexOf(level);
  return severityLevels[Math.max(0, index - 1)] ?? level;
}

export function compareSeverity(a: Severity, b: Severity): number {
  return severityLevels.indexOf(b) - severityLevels.indexOf(a);
}

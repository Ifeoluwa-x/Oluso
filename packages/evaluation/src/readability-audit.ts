import { loadCatalogue } from "@oluso/catalogue";
import { fleschReadingEase } from "@oluso/reporting";
import { mean } from "./stats.ts";

export type ReadabilityResult = {
  perCheck: { id: string; summary: number; remediation: number; combined: number }[];
  meanSummary: number;
  meanRemediation: number;
  meanCombined: number;
  minCombined: number;
  target: number;
  meetingTarget: number;
};

export function readabilityAudit(target = 50): ReadabilityResult {
  const perCheck = loadCatalogue().checks.map((check) => {
    const remediation = check.remediation.join(" ");
    return {
      id: check.id,
      summary: fleschReadingEase(check.summary),
      remediation: fleschReadingEase(remediation),
      combined: fleschReadingEase(`${check.summary} ${remediation}`)
    };
  });
  const combined = perCheck.map((c) => c.combined);
  return {
    perCheck,
    meanSummary: mean(perCheck.map((c) => c.summary)),
    meanRemediation: mean(perCheck.map((c) => c.remediation)),
    meanCombined: mean(combined),
    minCombined: Math.min(...combined),
    target,
    meetingTarget: combined.filter((score) => score >= target).length
  };
}

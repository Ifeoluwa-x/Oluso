import type { Severity } from "@/lib/types";

const styles: Record<Severity, string> = {
  critical: "bg-crit-bg text-crit",
  high: "bg-high-bg text-high",
  medium: "bg-med-bg text-med",
  low: "bg-low-bg text-low",
  info: "bg-zinc-100 text-soft"
};

const labels: Record<Severity, string> = { critical: "Critical", high: "High", medium: "Medium", low: "Low", info: "Info" };

export function SeverityPill({ severity }: { severity: Severity }) {
  return <span className={`inline-block min-w-[72px] rounded-md px-2.5 py-[3px] text-center text-[13px] font-semibold ${styles[severity]}`}>{labels[severity]}</span>;
}

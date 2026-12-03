import type { FindingStatus } from "@/lib/types";

const styles: Record<FindingStatus, string> = { new: "text-crit", persisting: "text-soft", fixed: "text-brand" };
const labels: Record<FindingStatus, string> = { new: "New", persisting: "Still there", fixed: "Fixed" };

export function StatusLabel({ status }: { status: FindingStatus }) {
  return <span className={`min-w-[76px] text-[13px] font-semibold ${styles[status]}`}>{labels[status]}</span>;
}

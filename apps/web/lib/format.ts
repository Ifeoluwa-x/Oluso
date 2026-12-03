const lagos = "Africa/Lagos";

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "Never";
  const date = new Date(iso);
  const today = new Date();
  const sameDay = date.toLocaleDateString("en-GB", { timeZone: lagos }) === today.toLocaleDateString("en-GB", { timeZone: lagos });
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: lagos });
  if (sameDay) return `Today, ${time}`;
  return `${date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: lagos })}, ${time}`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: lagos });
}

export function formatDuration(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
}

export function countsLine(counts: { critical: number; high: number; medium: number; low: number }): string {
  const parts = (["critical", "high", "medium", "low"] as const).filter((level) => counts[level] > 0).map((level) => `${counts[level]} ${level}`);
  return parts.length ? parts.join(" · ") : "None";
}

import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { formatDateTime, formatDuration } from "@/lib/format";
import type { Scan } from "@/lib/types";
import { buttonOutline, panel } from "@/lib/ui";

const steps = [
  { key: "Ownership", title: "Ownership re-checked", detail: "Your verification is checked again before every scan" },
  { key: "Crawling the site", title: "Read the app", detail: "Pages, scripts and network requests" },
  { key: "Checking scripts and files", title: "Check what visitors receive (C01 to C08)", detail: "Keys, source maps, exposed files, headers, cookies, errors" },
  { key: "Testing the database and storage", title: "Check the backend (C09 to C13, C15)", detail: "Tables, storage, Firebase rules, API routes, CORS" },
  { key: "Comparing the two test accounts", title: "Two-account test (C14)", detail: "Whether one account can read the other's records" },
  { key: "Writing the report", title: "Write the report", detail: "Severity, legal mapping and fix steps" }
];

export function ScanProgress({ scan, now }: { scan: Scan; now: number }) {
  const step = scan.step === "Starting" ? "Crawling the site" : scan.step;
  const current = scan.status === "queued" ? 0 : Math.max(1, steps.findIndex((s) => s.key === step));
  const visible = steps.filter((s) => scan.useTestAccounts || !s.key.startsWith("Comparing"));
  const currentKey = steps[current]?.key;
  const currentIndex = visible.findIndex((s) => s.key === currentKey);
  const started = scan.startedAt ?? scan.createdAt;
  const elapsed = now - new Date(started).getTime();
  const failed = scan.status === "failed";
  const progress = failed ? 100 : Math.round(((currentIndex + (scan.status === "queued" ? 1 : 0.5)) / visible.length) * 100);

  return (
    <>
      <PageHeading
        eyebrowText={failed ? "Scan stopped" : scan.status === "queued" ? "Waiting for a free scanner" : `Scanning · started ${formatDateTime(started)}`}
        title={scan.hostname}
        mono
        description={failed ? undefined : "Usually under a minute. You can leave this page; the report will be under Reports."}
        actions={!failed && <span className="font-mono text-[15px] text-soft">{formatDuration(elapsed)}</span>}
      />

      <div className="h-1.5 overflow-hidden rounded-full bg-zinc-200" role="progressbar" aria-label="Scan progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
        <div className={`h-full rounded-full transition-all duration-700 ${failed ? "bg-crit" : "bg-brand"}`} style={{ width: `${progress}%` }} />
      </div>

      {failed ? (
        <section className={`${panel} flex flex-col items-start gap-4 p-6`}>
          <p className="m-0 text-[15px]" role="alert">{scan.error ?? "The scan stopped."}</p>
          <Link href={`/scans/new?domain=${scan.domainId}`} className={buttonOutline}>Try again</Link>
        </section>
      ) : (
        <section className={`${panel} p-6`}>
          <ol className="m-0 flex list-none flex-col p-0" aria-live="polite">
            {visible.map((item, index) => {
              const done = index < currentIndex || (index === 0 && scan.status === "queued");
              const active = index === currentIndex && scan.status !== "queued";
              return (
                <li key={item.key} className={`flex flex-wrap items-baseline justify-between gap-3 py-3.5 ${index ? "border-t border-line-soft" : ""}`}>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className={`text-[15px] ${done || active ? "font-semibold text-ink" : "text-soft"}`}>{item.title}</span>
                    <span className="text-sm text-soft">{item.detail}</span>
                  </div>
                  <span className={`text-[13px] font-semibold uppercase tracking-[0.06em] ${done ? "text-ok" : active ? "text-brand" : "text-faint"}`}>
                    {done ? "Done" : active ? "In progress" : "Waiting"}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <p className="m-0 text-sm text-soft">Requests are limited to a few per second and only read data.</p>
    </>
  );
}

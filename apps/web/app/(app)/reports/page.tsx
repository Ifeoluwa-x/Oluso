import type { Metadata } from "next";
import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { formatDateTime } from "@/lib/format";
import { serverApi } from "@/lib/server-api";
import type { ScanListItem } from "@/lib/types";
import { buttonPrimary, panel } from "@/lib/ui";

export const metadata: Metadata = { title: "Reports" };

const statusText: Record<ScanListItem["status"], string> = { queued: "Waiting", running: "Scanning", completed: "Finished", failed: "Stopped" };
const statusColour: Record<ScanListItem["status"], string> = { queued: "text-soft", running: "text-soft", completed: "text-brand", failed: "text-crit" };

export default async function ReportsPage() {
  const { data } = await serverApi<{ scans: ScanListItem[] }>("/scans");
  const scans = data?.scans ?? [];
  return (
    <>
      <PageHeading title="Reports" description="Every scan you have run, newest first. Open one to read its report." />
      <section className={`${panel} overflow-hidden`}>
        {scans.length === 0 ? (
          <div className="flex flex-col items-start gap-3 p-6 text-[15px]">
            <p className="m-0 font-semibold">No scans yet</p>
            <p className="m-0 text-soft">Verify a domain, then start a scan.</p>
            <Link href="/scans/new" className={buttonPrimary}>Start a scan</Link>
          </div>
        ) : (
          <ul className="m-0 list-none p-0">
            {scans.map((scan, index) => (
              <li key={scan.id} className={index ? "border-t border-line-soft" : ""}>
                <Link href={`/scans/${scan.id}`} className="flex flex-wrap items-center gap-4 px-5 py-4 text-[15px] text-ink! no-underline hover:bg-zinc-50">
                  <span className="min-w-0 flex-[1_1_240px] font-mono text-sm">{scan.hostname}</span>
                  <span className="w-44 text-soft">{formatDateTime(scan.finishedAt ?? scan.createdAt)}</span>
                  <span className={`w-20 font-semibold ${statusColour[scan.status]}`}>{statusText[scan.status]}</span>
                  <span className="text-sm font-semibold text-brand">Open report</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

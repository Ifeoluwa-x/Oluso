"use client";

import Link from "next/link";
import { DemoSteps, useDemo } from "@/components/demo";
import { PageHeading } from "@/components/page-heading";
import { formatDateTime } from "@/lib/format";
import type { Report, Scan } from "@/lib/types";
import { buttonOutline, buttonPrimary, panel } from "@/lib/ui";
import { FindingItem } from "./finding-item";

const cards = [
  { key: "critical", label: "Critical", colour: "text-crit", tone: "border-[#fecdd3] bg-[#fff1f2]" },
  { key: "high", label: "High", colour: "text-high", tone: "border-line bg-surface" },
  { key: "medium", label: "Medium", colour: "text-med", tone: "border-line bg-surface" },
  { key: "low", label: "Low", colour: "text-low", tone: "border-line bg-surface" }
] as const;

export function ReportView({ scan, report }: { scan: Scan; report: Report }) {
  const demo = useDemo();
  const personal = report.findings.some((f) => f.personalDataFields.length > 0);
  const all = [...report.findings, ...report.fixed];

  return (
    <>
      <DemoSteps current={4} />

      <PageHeading
        eyebrowText={`Report · ${formatDateTime(report.scannedAt)}${report.previousScanAt ? ` · compared with ${formatDateTime(report.previousScanAt)}` : " · first scan"}`}
        title={report.domain}
        mono
        actions={
          <>
            <a href={`/api/scans/${scan.id}/report.pdf`} className={buttonOutline} download>Download PDF</a>
            <Link href={`/scans/new?domain=${scan.domainId}`} className={buttonPrimary}>Scan again</Link>
          </>
        }
      />

      {demo && (
        <section aria-label="How to read this report" className="rounded-[12px] bg-brand-soft px-5 py-[18px] text-[15px] leading-relaxed">
          <strong>Reading the report.</strong> Findings are sorted from most to least serious. Open one to see what was found, why it matters and how to fix it.
          Click <strong>Scan again</strong> after a fix: each finding is then marked New, Still there or Fixed.
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map((card) => (
          <div key={card.key} className={`flex min-h-[92px] flex-col justify-between gap-2 rounded-[12px] border p-4 ${card.tone}`}>
            <span className="text-[13px] font-medium text-soft">{card.label}</span>
            <span className={`font-serif text-4xl leading-none font-semibold ${card.colour}`}>{report.counts[card.key]}</span>
          </div>
        ))}
      </div>

      {(report.comparison || personal) && (
        <div className={`${panel} flex flex-col gap-1.5 px-5 py-4 text-[15px]`}>
          {report.comparison && (
            <p className="m-0">
              <strong>Since the last scan:</strong> {report.comparison.new} new, {report.comparison.persisting} still there,{" "}
              <span className="font-semibold text-brand">{report.comparison.fixed} fixed</span>.
            </p>
          )}
          {personal && (
            <p className="m-0">
              <strong>Nigerian data law:</strong> personal data is exposed, so the NDPA 2023 breach duties may apply.
            </p>
          )}
        </div>
      )}

      <section className={`${panel} overflow-hidden`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-[18px]">
          <h2 className="m-0 font-serif text-[26px] font-semibold">Findings</h2>
          <span className="text-sm text-soft">Most serious first</span>
        </div>
        {all.length === 0 ? (
          <p className="m-0 px-5 py-6 text-[15px]">Oluso did not find any of the issues it checks for. This does not mean the app is secure.</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {all.map((finding, index) => (
              <FindingItem key={finding.fingerprint} finding={finding} defaultOpen={index === 0 && finding.status !== "fixed"} last={index === all.length - 1} />
            ))}
          </ul>
        )}
      </section>

      {report.manualReview.length > 0 && (
        <section className={`${panel} flex flex-col gap-3 p-6`}>
          <h2 className="m-0 font-serif text-2xl font-semibold">Needs a manual check</h2>
          <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-[15px] leading-relaxed">
            {report.manualReview.map((item) => (
              <li key={`${item.checkId}-${item.resource}`}>
                <span className="font-mono text-xs text-soft">{item.checkId}</span> {item.note}
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className={`${panel} px-5 py-4 text-[15px]`}>
        <summary className="cursor-pointer font-semibold">Scan details</summary>
        <div className="mt-3 flex flex-col gap-1.5 text-sm text-soft">
          {scan.stats && (
            <p className="m-0">
              {scan.stats.pages} pages, {scan.stats.scripts} scripts and {scan.stats.requests} requests in {Math.round(scan.stats.durationMs / 1000)} seconds. Backend: {scan.stats.backend}.
              Requests blocked by the scope guard: {scan.blockedRequests}.
            </p>
          )}
          {report.notes.map((note) => (
            <p key={note} className="m-0">{note}</p>
          ))}
        </div>
      </details>

      <p className="m-0 text-[13px] leading-normal text-soft">
        Oluso tests only for the issues in its published check catalogue, and only on the domain you proved you control. It shows which NDPA provisions a finding is likely to affect. It is not legal advice.
      </p>
    </>
  );
}

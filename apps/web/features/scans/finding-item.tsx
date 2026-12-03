"use client";

import { useId, useState } from "react";
import { SeverityPill } from "@/components/severity-pill";
import { StatusLabel } from "@/components/status-label";
import type { Finding } from "@/lib/types";
import { sectionLabel } from "@/lib/ui";

const tag = "rounded-md border border-line px-2 py-0.5 text-xs text-soft";

export function FindingItem({ finding, defaultOpen = false, last = false }: { finding: Finding; defaultOpen?: boolean; last?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const fixed = finding.status === "fixed";

  return (
    <li className={`${last ? "" : "border-b border-line"} ${open ? "bg-[#fcfcfb]" : ""}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className="flex w-full cursor-pointer flex-wrap items-center gap-3.5 border-0 bg-transparent px-5 py-4 text-left font-[inherit] text-ink hover:bg-zinc-50"
      >
        <SeverityPill severity={finding.severity} />
        <span className="font-mono text-xs text-soft">{finding.checkId}</span>
        <span className={`min-w-0 flex-[1_1_280px] text-[15px] ${open ? "font-semibold" : ""} ${fixed ? "text-soft line-through decoration-zinc-300" : ""}`}>
          {finding.title}
          <span className="ml-1.5 font-mono text-[13px] font-normal text-soft">{finding.resource}</span>
        </span>
        <span className={tag}>
          {finding.owasp[0]?.id.replace(":2025", "")}
          {finding.confidence === "likely" ? " · likely" : ""}
        </span>
        <StatusLabel status={finding.status} />
        <span className="min-w-[92px] text-right text-sm font-semibold text-brand">{open ? "Hide details" : "Show details"}</span>
      </button>

      {open && (
        <div id={panelId} className="grid grid-cols-1 gap-7 px-5 pt-1 pb-6 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <div>
              <p className={`m-0 mb-1.5 ${sectionLabel}`}>{fixed ? "What we found last time" : "What we found"}</p>
              <p className="m-0 text-[15px] leading-relaxed">{finding.evidence}</p>
            </div>
            <div>
              <p className={`m-0 mb-1.5 ${sectionLabel}`}>Why it matters</p>
              <p className="m-0 text-[15px] leading-relaxed">{finding.whyItMatters}</p>
              {finding.ndpaNote && <p className="m-0 mt-2 text-sm leading-relaxed text-soft">{finding.ndpaNote}</p>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {finding.owasp.map((o) => (
                <span key={o.id} className={tag}>OWASP {o.id} {o.name}</span>
              ))}
              {finding.cwe.map((c) => (
                <span key={c} className={tag}>{c}</span>
              ))}
              <span className={tag}>NDPA {finding.ndpa.map((n) => n.section.replace("Section ", "s.")).join(", ")}</span>
              {finding.personalDataFields.length > 0 && <span className={tag}>Personal data: {finding.personalDataFields.join(", ")}</span>}
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <p className={`m-0 ${sectionLabel}`}>How to fix</p>
            <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 text-[15px] leading-relaxed">
              {finding.remediation.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            {finding.remediation.snippet && (
              <pre className="m-0 mt-1 overflow-x-auto rounded-lg bg-ink p-3 font-mono text-xs leading-relaxed text-zinc-200">{finding.remediation.snippet.code}</pre>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

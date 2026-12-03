"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { DemoSteps, useDemo } from "@/components/demo";
import { practiceApps } from "@/lib/demo";
import { FormError } from "@/components/form-error";
import { PageHeading } from "@/components/page-heading";
import { api } from "@/lib/api";
import { countsLine, formatDateTime } from "@/lib/format";
import type { DomainSummary } from "@/lib/types";
import { buttonPrimary, panel, underlineInput } from "@/lib/ui";
import { VerifyPanel } from "./verify-panel";

const cell = "border-b border-line-soft px-5 py-4";
const head = "border-b border-line px-5 py-3.5 font-medium";

export function DomainsView() {
  const demo = useDemo();
  const [domains, setDomains] = useState<DomainSummary[] | null>(null);
  const [hostname, setHostname] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState<string | null>(null);

  const load = useCallback(async () => {
    const data = await api<{ domains: DomainSummary[] }>("/domains");
    setDomains(data.domains);
    return data.domains;
  }, []);

  useEffect(() => {
    load()
      .then((list) => setVerifying((current) => current ?? list.find((d) => !d.verified)?.id ?? null))
      .catch((err: Error) => setError(err.message));
  }, [load]);

  const add = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const created = await api<{ domain: { id: string } }>("/domains", { method: "POST", body: { hostname } });
      setHostname("");
      await load();
      setVerifying(created.domain.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the domain.");
    } finally {
      setBusy(false);
    }
  };

  const anyVerified = domains?.some((d) => d.verified) ?? false;
  const anyWaiting = domains?.some((d) => !d.verified) ?? false;
  const step = anyVerified ? 3 : anyWaiting ? 2 : 1;

  return (
    <>
      <DemoSteps current={step} />

      <PageHeading
        title="Domains"
        description="Oluso only scans domains you have proved you own."
        actions={
          <form onSubmit={add} className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="hostname" className="text-[15px] font-medium">Domain</label>
              <input
                id="hostname"
                placeholder={demo ? practiceApps[0] : "yourapp.com"}
                value={hostname}
                onChange={(e) => setHostname(e.target.value)}
                className={`${underlineInput} w-[280px]!`}
              />
            </div>
            <button type="submit" disabled={busy || !hostname.trim()} className={buttonPrimary}>
              {busy ? "Adding" : "Add domain"}
            </button>
          </form>
        }
      />

      {demo && (
        <p className="m-0 -mt-2 text-sm text-soft">
          Practice apps to try:{" "}
          {practiceApps.map((app, index) => (
            <span key={app}>
              <button type="button" onClick={() => setHostname(app)} className="cursor-pointer border-0 bg-transparent p-0 font-mono text-[13px] text-brand underline underline-offset-2">
                {app}
              </button>
              {index < practiceApps.length - 1 ? ", " : ""}
            </span>
          ))}
        </p>
      )}

      <FormError message={error} />

      <section className={`${panel} overflow-x-auto`}>
        {domains === null ? (
          <p className="m-0 p-6 text-[15px] text-soft">Loading domains</p>
        ) : domains.length === 0 ? (
          <div className="flex flex-col gap-1 p-6 text-[15px]">
            <p className="m-0 font-semibold">No domains yet</p>
            <p className="m-0 text-soft">Add the domain of an app you built, then prove you own it with a DNS record or a small file.</p>
          </div>
        ) : (
          <table className="w-full min-w-[680px] border-collapse text-[15px]">
            <thead>
              <tr className="text-left text-[13px] text-soft">
                <th className={head}>Domain</th>
                <th className={head}>Status</th>
                <th className={head}>Last scan</th>
                <th className={head}>Open findings</th>
                <th className={`${head} relative`}><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody>
              {domains.map((domain) => (
                <tr key={domain.id} className={verifying === domain.id ? "bg-[#fafaf9]" : ""}>
                  <td className={`${cell} font-mono text-sm whitespace-nowrap`}>{domain.hostname}</td>
                  <td className={cell}>
                    {domain.verified ? (
                      <span className="inline-flex items-center gap-2 font-medium text-brand"><span aria-hidden="true" className="size-2 rounded-full bg-ok" />Verified</span>
                    ) : (
                      <span className="inline-flex items-center gap-2 font-medium text-wait"><span aria-hidden="true" className="size-2 rounded-full bg-wait-dot" />Waiting for verification</span>
                    )}
                  </td>
                  <td className={`${cell} text-soft`}>
                    {domain.latestScan ? (domain.latestScan.status === "completed" ? formatDateTime(domain.latestScan.finishedAt) : statusText(domain.latestScan.status)) : "Never"}
                  </td>
                  <td className={cell}>
                    {domain.latestScan?.status === "completed" ? (
                      <Link href={`/scans/${domain.latestScan.id}`} className="text-ink!">{countsLine(domain.latestScan.counts)}</Link>
                    ) : (
                      <span className="text-soft">None yet</span>
                    )}
                  </td>
                  <td className={`${cell} text-right`}>
                    {domain.verified ? (
                      <Link href={`/scans/new?domain=${domain.id}`} className="font-semibold no-underline">{domain.latestScan ? "Scan again" : "Scan"}</Link>
                    ) : (
                      <button type="button" onClick={() => setVerifying(domain.id)} className="cursor-pointer border-0 bg-transparent p-0 text-[15px] font-semibold text-brand">Verify</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {verifying && domains?.some((d) => d.id === verifying && !d.verified) && (
        <VerifyPanel
          key={verifying}
          domainId={verifying}
          onVerified={() => {
            setVerifying(null);
            void load();
          }}
          onRemoved={() => {
            setVerifying(null);
            void load();
          }}
        />
      )}
    </>
  );
}

function statusText(status: string) {
  return status === "queued" ? "Waiting to start" : status === "running" ? "Scanning now" : "Last scan failed";
}

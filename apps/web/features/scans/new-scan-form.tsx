"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { DemoSteps, useDemo } from "@/components/demo";
import { demoAccounts } from "@/lib/demo";
import { FormError } from "@/components/form-error";
import { PageHeading } from "@/components/page-heading";
import { TextField } from "@/components/text-field";
import { api } from "@/lib/api";
import type { DomainSummary } from "@/lib/types";
import { buttonGhost, buttonLarge, buttonOutline, buttonPrimary, panel, underlineInput } from "@/lib/ui";

type Account = { email: string; password: string };
const empty: Account = { email: "", password: "" };

export function NewScanForm({ initialDomain }: { initialDomain?: string }) {
  const router = useRouter();
  const demo = useDemo();
  const [domains, setDomains] = useState<DomainSummary[] | null>(null);
  const [domainId, setDomainId] = useState(initialDomain ?? "");
  const [a, setA] = useState<Account>(empty);
  const [b, setB] = useState<Account>(empty);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ domains: DomainSummary[] }>("/domains")
      .then(({ domains: all }) => {
        const verified = all.filter((d) => d.verified);
        setDomains(verified);
        setDomainId((current) => (verified.some((d) => d.id === current) ? current : verified[0]?.id ?? ""));
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const hostname = domains?.find((d) => d.id === domainId)?.hostname ?? "";
  const practiceAccounts = demo ? demoAccounts(hostname) : null;
  const anyAccount = Boolean(a.email || a.password || b.email || b.password);
  const accountsComplete = Boolean(a.email && a.password && b.email && b.password);

  const changeDomain = (id: string) => {
    setDomainId(id);
    setA(empty);
    setB(empty);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (anyAccount && !accountsComplete) {
      setError("Fill in both test accounts, or leave all four fields empty to skip the two-account test.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { scan } = await api<{ scan: { id: string } }>("/scans", {
        method: "POST",
        body: { domainId, ...(accountsComplete ? { testAccounts: { a, b } } : {}) }
      });
      router.push(`/scans/${scan.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the scan.");
      setBusy(false);
    }
  };

  const heading = (
    <PageHeading
      eyebrowText="Step 3"
      title="Start a scan"
      description="Pick a verified domain. Adding two test accounts lets Oluso check whether one user can see another user's data."
    />
  );

  if (domains && domains.length === 0) {
    return (
      <>
        <DemoSteps current={1} />
        {heading}
        <section className={`${panel} flex flex-col items-start gap-3 p-6 text-[15px]`}>
          <p className="m-0 font-semibold">You have no verified domains yet.</p>
          <Link href="/domains" className={buttonPrimary}>Add and verify a domain</Link>
        </section>
      </>
    );
  }

  const accountFields = (name: "A" | "B", value: Account, set: (next: Account) => void) => (
    <fieldset className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
      <legend className="mb-3 text-[15px] font-semibold">Account {name}</legend>
      <TextField label="Email" type="email" autoComplete="off" value={value.email} onChange={(e) => set({ ...value, email: e.target.value })} />
      <TextField label="Password" type="password" autoComplete="new-password" value={value.password} onChange={(e) => set({ ...value, password: e.target.value })} />
    </fieldset>
  );

  return (
    <>
      <DemoSteps current={3} />
      <div className="flex flex-wrap items-start gap-10">
        <form onSubmit={submit} className="flex min-w-0 flex-[999_1_560px] flex-col gap-7">
          {heading}

          <div className="flex max-w-[420px] flex-col gap-1.5">
            <label htmlFor="domain" className="text-[15px] font-medium">Domain</label>
            <select id="domain" value={domainId} onChange={(e) => changeDomain(e.target.value)} className={`${underlineInput} font-mono text-xl`}>
              {domains?.map((domain) => (
                <option key={domain.id} value={domain.id}>{domain.hostname}</option>
              ))}
            </select>
          </div>

          <section className={`${panel} flex flex-col gap-5 p-6`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h2 className="m-0 text-lg font-semibold">
                  Two test accounts <span className="font-normal text-soft">(optional)</span>
                </h2>
                <p className="m-0 text-sm text-soft">Use accounts you created for testing, never real customers.</p>
              </div>
              {practiceAccounts && (
                <button
                  type="button"
                  onClick={() => {
                    setA(practiceAccounts.a);
                    setB(practiceAccounts.b);
                  }}
                  className={buttonOutline}
                >
                  Fill in the demo accounts
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {accountFields("A", a, setA)}
              {accountFields("B", b, setB)}
            </div>
            <p className="m-0 text-sm text-soft">Skip this and Oluso tests as an anonymous visitor only.</p>
          </section>

          <label htmlFor="consent" className="flex cursor-pointer items-start gap-3 text-[15px] leading-normal">
            <input id="consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-5 accent-brand" />
            <span>I own this app, or I have written permission from its owner to test it.</span>
          </label>

          <FormError message={error} />

          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={busy || !consent || !domainId} className={buttonLarge}>
              {busy ? "Starting" : "Start scan"}
            </button>
            <Link href="/domains" className={`${buttonGhost} h-[52px]!`}>Cancel</Link>
          </div>
        </form>

        <aside className="flex max-w-[360px] flex-[1_1_300px] flex-col gap-4">
          {practiceAccounts && (
            <section className="flex flex-col gap-2.5 rounded-[12px] bg-brand-soft p-5">
              <p className="m-0 text-[13px] font-semibold uppercase tracking-[0.08em] text-brand">Demo tip</p>
              <p className="m-0 text-[15px] leading-relaxed">
                Each practice app has two test accounts ready. Click <strong>Fill in the demo accounts</strong>, tick the permission box, then start the scan.
              </p>
            </section>
          )}
          <section className={`${panel} flex flex-col gap-3 p-5`}>
            <h2 className="m-0 font-serif text-2xl font-semibold">What happens next</h2>
            <ol className="m-0 flex list-decimal flex-col gap-2.5 pl-5 text-sm leading-relaxed text-zinc-700">
              <li>Oluso confirms you still own the domain.</li>
              <li>It reads your pages and the code sent to visitors.</li>
              <li>It checks your database and storage, reading only, never changing data.</li>
              <li>With test accounts, it checks whether A can see B&apos;s records.</li>
            </ol>
            <p className="m-0 text-sm text-soft">Most scans take under a minute.</p>
          </section>
        </aside>
      </div>
    </>
  );
}

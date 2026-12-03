"use client";

import { useEffect, useState } from "react";
import { DemoNote, useDemo } from "@/components/demo";
import { FormError } from "@/components/form-error";
import { api } from "@/lib/api";
import type { DomainDetail } from "@/lib/types";
import { buttonPrimary, eyebrow, panel } from "@/lib/ui";

type Method = "dns" | "file";

export function VerifyPanel({ domainId, onVerified, onRemoved }: { domainId: string; onVerified: () => void; onRemoved: () => void }) {
  const demo = useDemo();
  const [detail, setDetail] = useState<DomainDetail | null>(null);
  const [method, setMethod] = useState<Method>(demo ? "file" : "dns");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<DomainDetail>(`/domains/${domainId}`).then(setDetail).catch((err: Error) => setError(err.message));
  }, [domainId]);

  const check = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/domains/${domainId}/verify`, { method: "POST", body: { method } });
      onVerified();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not verify the domain.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm("Remove this domain and all its scans?")) return;
    await api(`/domains/${domainId}`, { method: "DELETE" }).catch(() => undefined);
    onRemoved();
  };

  if (!detail) return null;
  const { instructions } = detail;
  const practice = detail.domain.hostname.endsWith(".oluso.test");
  const option = (value: Method) =>
    `flex cursor-pointer flex-col gap-2.5 rounded-[12px] border-[1.5px] p-[18px] text-left font-[inherit] text-ink ${method === value ? "border-brand bg-brand-tint" : "border-line bg-surface hover:border-field"}`;
  const code = "block select-all rounded-lg bg-zinc-100 px-3 py-2.5 font-mono text-xs leading-[1.7] break-all";

  return (
    <section id="verify" className={`${panel} flex flex-col gap-5 p-7`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <p className={`m-0 ${eyebrow}`}>Step 2</p>
          <h2 className="m-0 font-serif text-[30px] leading-tight font-semibold break-all">Verify <span className="font-mono text-2xl font-medium">{detail.domain.hostname}</span></h2>
          <p className="m-0 text-[15px] text-soft">Choose one method. Oluso checks again before every scan.</p>
        </div>
        <button type="button" onClick={remove} className="h-11 cursor-pointer rounded-[10px] border-0 bg-transparent px-3.5 text-[15px] font-medium text-crit hover:bg-crit/5">
          Remove domain
        </button>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2" role="radiogroup" aria-label="Verification method">
        <button type="button" role="radio" aria-checked={method === "dns"} onClick={() => setMethod("dns")} className={option("dns")}>
          <span className="text-base font-semibold">Option A: a DNS record{method === "dns" && <span className="text-[13px] font-medium text-brand"> · selected</span>}</span>
          <span className="text-sm text-soft">Add this TXT record where you bought the domain.</span>
          <span className={code}>
            Name: {instructions.dns.name}
            <br />
            Type: TXT
            <br />
            Value: {instructions.dns.value}
          </span>
        </button>
        <button type="button" role="radio" aria-checked={method === "file"} onClick={() => setMethod("file")} className={option("file")}>
          <span className="text-base font-semibold">Option B: a file on your site{method === "file" && <span className="text-[13px] font-medium text-brand"> · selected</span>}</span>
          <span className="text-sm text-soft">Serve this text at the address below.</span>
          <span className={code}>
            {instructions.file.path}
            <br />
            {instructions.file.contents}
          </span>
        </button>
      </div>
      {demo && practice && <DemoNote>practice apps already serve this file. Choose Option B and click Check now.</DemoNote>}
      <FormError message={error} />
      <div className="flex flex-wrap items-center gap-3.5">
        <button type="button" onClick={check} disabled={busy} className={buttonPrimary}>
          {busy ? "Checking" : "Check now"}
        </button>
        <span className="text-sm text-soft">{method === "dns" ? "DNS changes can take a few minutes to appear." : "The file must contain only the token."}</span>
      </div>
    </section>
  );
}

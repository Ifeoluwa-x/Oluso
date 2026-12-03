"use client";

import { useEffect, useState } from "react";
import { FormError } from "@/components/form-error";
import { api } from "@/lib/api";
import type { Report, Scan } from "@/lib/types";
import { ReportView } from "./report-view";
import { ScanProgress } from "./scan-progress";

export function ScanView({ scanId }: { scanId: string }) {
  const [scan, setScan] = useState<Scan | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const { scan: latest } = await api<{ scan: Scan }>(`/scans/${scanId}`);
        if (stopped) return;
        setScan(latest);
        setNow(Date.now());
        if (latest.status === "completed") {
          const data = await api<{ report: Report }>(`/scans/${scanId}/report`);
          if (!stopped) setReport(data.report);
          return;
        }
        if (latest.status !== "failed") timer = setTimeout(poll, 2000);
      } catch (err) {
        if (!stopped) setError(err instanceof Error ? err.message : "Could not load the scan.");
      }
    };
    void poll();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [scanId]);

  useEffect(() => {
    if (!scan || scan.status === "completed" || scan.status === "failed") return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [scan]);

  if (error) return <FormError message={error} />;
  if (!scan) return <p className="m-0 text-sm text-soft">Loading scan</p>;
  if (scan.status === "completed" && report) return <ReportView scan={scan} report={report} />;
  if (scan.status === "completed") return <p className="m-0 text-sm text-soft">Loading report</p>;
  return <ScanProgress scan={scan} now={now} />;
}

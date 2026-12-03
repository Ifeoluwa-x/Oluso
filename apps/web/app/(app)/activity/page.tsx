import type { Metadata } from "next";
import { PageHeading } from "@/components/page-heading";
import { formatDateTime } from "@/lib/format";
import { serverApi } from "@/lib/server-api";
import { panel } from "@/lib/ui";

export const metadata: Metadata = { title: "Activity" };

type AuditEvent = { id: string; action: string; target: string; at: string };

const describe: Record<string, string> = {
  "user.registered": "Account created",
  "user.signed_in": "Signed in",
  "domain.added": "Domain added",
  "domain.verified": "Domain verified",
  "domain.verification_failed": "Verification check failed",
  "domain.recheck_failed": "Ownership re-check failed before a scan",
  "domain.removed": "Domain removed",
  "scan.requested": "Scan requested",
  "scan.completed": "Scan finished",
  "scan.failed": "Scan stopped"
};

const head = "border-b border-line px-5 py-3.5 font-medium";
const cell = "border-b border-line-soft px-5 py-3.5";

export default async function ActivityPage() {
  const { data } = await serverApi<{ events: AuditEvent[] }>("/audit");
  const events = data?.events ?? [];
  return (
    <>
      <PageHeading title="Activity" description="A record of sign-ins, verifications and scans on your account." />
      <section className={`${panel} overflow-x-auto`}>
        {events.length === 0 ? (
          <p className="m-0 p-6 text-[15px] text-soft">Nothing recorded yet.</p>
        ) : (
          <table className="w-full min-w-[560px] border-collapse text-[15px]">
            <thead>
              <tr className="text-left text-[13px] text-soft">
                <th className={head}>When</th>
                <th className={head}>What</th>
                <th className={head}>Target</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id}>
                  <td className={`${cell} text-soft`}>{formatDateTime(event.at)}</td>
                  <td className={cell}>{describe[event.action] ?? event.action}</td>
                  <td className={`${cell} font-mono text-[13px]`}>{event.target}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}

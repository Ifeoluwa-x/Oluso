import type { Metadata } from "next";
import Link from "next/link";
import { DemoGuide } from "@/components/demo";
import { practiceApps } from "@/lib/demo";
import { PageHeading } from "@/components/page-heading";
import { buttonPrimary, panel, sectionLabel } from "@/lib/ui";

export const metadata: Metadata = { title: "How the demo works" };

const checks = [
  ["Keys in the browser", "Secret keys for Supabase, Paystack, Stripe or OpenAI sent to every visitor."],
  ["Exposed files", "Source maps, .env files and the /.git folder left public."],
  ["Headers, cookies and errors", "Missing browser protections and error pages that reveal internals."],
  ["Open database tables", "Supabase tables anyone can read, or probably write, without signing in."],
  ["Open storage and Firebase", "Storage buckets and Firebase databases that list files or records to anyone."],
  ["Open API routes and CORS", "Routes that answer without sign-in, and APIs any website can call."],
  ["Two-account test", "Whether one signed-in user can read another user's records."]
];

export default function GuidePage() {
  return (
    <>
      <PageHeading
        eyebrowText="Demo"
        title="How the demo works"
        description="Oluso is a security check for web apps built with AI tools. This demo runs against practice apps, so nothing real is scanned."
      />
      <div className="flex flex-wrap items-start gap-6">
        <section className={`${panel} min-w-0 flex-[999_1_480px] p-7`}>
          <DemoGuide />
          <div className="mt-6">
            <Link href="/domains" className={buttonPrimary}>Start with step 1</Link>
          </div>
        </section>
        <aside className="flex max-w-[400px] flex-[1_1_300px] flex-col gap-4">
          <section className={`${panel} flex flex-col gap-3 p-6`}>
            <h2 className={`m-0 ${sectionLabel}`}>Practice apps to try</h2>
            <ul className="m-0 flex list-none flex-col gap-2 p-0 font-mono text-sm">
              {practiceApps.map((app) => <li key={app}>{app}</li>)}
            </ul>
            <p className="m-0 text-sm leading-relaxed text-soft">
              Each one is a small booking, shop or clinic app with its own planted weaknesses, and two ready-made test accounts.
            </p>
          </section>
        </aside>
      </div>
      <section className={`${panel} p-7`}>
        <h2 className="m-0 mb-1.5 font-serif text-[28px] font-semibold">What Oluso checks</h2>
        <p className="m-0 mb-5 text-[15px] text-soft">Fifteen checks in seven groups. Every check only reads; Oluso never changes or deletes data.</p>
        <dl className="m-0 grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
          {checks.map(([name, detail]) => (
            <div key={name} className="border-t border-line pt-3">
              <dt className="text-[15px] font-semibold">{name}</dt>
              <dd className="m-0 mt-1 text-sm leading-relaxed text-soft">{detail}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { buttonGhost } from "@/lib/ui";
import { useDemo } from "./demo";
import { Logo } from "./logo";

const tabs = [
  { href: "/domains", label: "Domains" },
  { href: "/scans/new", label: "New scan" },
  { href: "/reports", label: "Reports" },
  { href: "/activity", label: "Activity" }
];

function isActive(pathname: string, href: string) {
  if (href === "/reports") return pathname === "/reports" || (pathname.startsWith("/scans/") && pathname !== "/scans/new");
  return pathname === href;
}

export function AppHeader({ email }: { email: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const demo = useDemo();

  const signOut = async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/sign-in");
    router.refresh();
  };

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-[1180px] flex-col px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
          <Link href="/domains" className="flex min-w-0 flex-col no-underline">
            <Logo />
            <span className="truncate text-[13px] text-soft">{demo ? `Demo · ${email}` : email}</span>
          </Link>
          <div className="flex shrink-0 items-center gap-1">
            {demo && (
              <Link href="/guide" className={buttonGhost}>
                How the demo works
              </Link>
            )}
            <button type="button" onClick={signOut} className={buttonGhost}>
              Sign out
            </button>
          </div>
        </div>
        <nav aria-label="Sections" className="-mb-px overflow-x-auto">
          <ul className="m-0 flex min-w-max list-none gap-1 p-0">
            {tabs.map((tab) => {
              const active = isActive(pathname, tab.href);
              return (
                <li key={tab.href}>
                  <Link
                    href={tab.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-12 items-center border-b-2 px-3 text-[15px] font-medium no-underline transition-colors ${active ? "border-brand text-ink!" : "border-transparent text-soft! hover:text-ink!"}`}
                  >
                    {tab.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}

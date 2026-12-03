import Link from "next/link";
import { buttonPrimary } from "@/lib/ui";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-8 text-center">
      <p className="m-0 text-[13px] font-medium uppercase tracking-[0.08em] text-soft">Not found</p>
      <h1 className="m-0 font-serif text-[40px] font-medium">This page does not exist</h1>
      <Link href="/domains" className={buttonPrimary}>Go to your domains</Link>
    </div>
  );
}

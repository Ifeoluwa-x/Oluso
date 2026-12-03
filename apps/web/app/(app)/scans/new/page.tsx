import type { Metadata } from "next";
import { NewScanForm } from "@/features/scans/new-scan-form";

export const metadata: Metadata = { title: "New scan" };

export default async function NewScanPage({ searchParams }: { searchParams: Promise<{ domain?: string }> }) {
  const { domain } = await searchParams;
  return <NewScanForm initialDomain={domain} />;
}

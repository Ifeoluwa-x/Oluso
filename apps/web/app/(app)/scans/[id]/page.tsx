import type { Metadata } from "next";
import { ScanView } from "@/features/scans/scan-view";

export const metadata: Metadata = { title: "Scan" };

export default async function ScanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ScanView scanId={id} />;
}

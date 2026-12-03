import type { Metadata } from "next";
import "@fontsource/instrument-sans/400.css";
import "@fontsource/instrument-sans/500.css";
import "@fontsource/instrument-sans/600.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import { DemoProvider } from "@/components/demo";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Oluso", template: "%s · Oluso" },
  description: "Check the web app you built with AI for the security mistakes AI tools often leave behind."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const demo = process.env.OLUSO_TESTBED === "1";
  return (
    <html lang="en-GB">
      <body className="min-h-dvh">
        <DemoProvider demo={demo}>{children}</DemoProvider>
      </body>
    </html>
  );
}

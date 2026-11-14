import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { getLatestImportRun } from "@/lib/data/queries";
import { formatDate } from "@/lib/format";
import { DISCLAIMER } from "@/lib/labels";
import "./globals.css";

// Rendered per request for now. Every page keeps its data access in server
// components and reads nothing request-specific, so switching to static
// generation later only means changing this line (not before approval).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Төсвийн мөр", template: "%s · Төсвийн мөр" },
  description: "Баянзүрх дүүргийн төсвийн хөрөнгө оруулалт: төсөв, тендер, гэрээ, санхүүжилт, эх сурвалжтай нь.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const run = await getLatestImportRun();
  return (
    <html lang="mn">
      <body className="min-h-screen font-sans antialiased">
        <header className="border-b border-stone-200 bg-white">
          <div className="mx-auto flex max-w-3xl items-baseline justify-between gap-4 px-4 py-3">
            <Link href="/" className="text-lg font-semibold tracking-tight text-stone-900 no-underline">
              Төсвийн мөр
            </Link>
            <span className="text-sm text-stone-500">Баянзүрх дүүрэг</span>
          </div>
        </header>
        <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
        <footer className="border-t border-stone-200 bg-white">
          <div className="mx-auto max-w-3xl space-y-1 px-4 py-4 text-sm text-stone-600">
            <p>
              Өгөгдлийн огноо: <span className="font-medium text-stone-800">{run ? formatDate(run.asOfDate) : "өгөгдөл оруулаагүй"}</span>
            </p>
            <p>Дохионы тухай: {DISCLAIMER}</p>
          </div>
        </footer>
      </body>
    </html>
  );
}

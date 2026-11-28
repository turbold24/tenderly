import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import type { ReactNode } from "react";
import { ChatLauncher } from "@/components/chat/chat-launcher";
import { DemoNotice } from "@/components/demo-notice";
import { NoticeBar } from "@/components/notice-bar";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StartupSplash } from "@/components/startup-splash";
import { chatEnabled } from "@/lib/chat/client";
import { getLatestImportRun, getSiteCounts } from "@/lib/data/queries";
import { formatDate } from "@/lib/format";
import "./globals.css";

// ₮ is in latin-ext; ө and ү are in cyrillic-ext.
const manrope = Manrope({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
});

// Rendered per request for now. Every page keeps its data access in server
// components and reads nothing request-specific, so switching to static
// generation later only means changing this line (not before approval).
export const dynamic = "force-dynamic";

// A shared link's picture needs a full address. SITE_URL is the public one
// ("https://example.mn"); without it Next.js uses the deployment's own address
// on Vercel and localhost elsewhere, and a preview shows no picture.
const siteUrl = process.env.SITE_URL;

export const metadata: Metadata = {
  ...(siteUrl && URL.canParse(siteUrl) ? { metadataBase: new URL(siteUrl) } : {}),
  title: { default: "Tenderly", template: "%s · Tenderly" },
  description: "Улаанбаатарын дүүргүүдийн төсвийн хөрөнгө оруулалт: төсөв, тендер, гэрээ, санхүүжилт, эх сурвалжтай нь.",
};

// Vercel sets VERCEL_ENV to "preview" on every deployment that is not the
// production one: the staging site (the `develop` branch) and pull request
// previews. Those read the staging database, so they say so on every page.
const isStaging = process.env.VERCEL_ENV === "preview";

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [run, counts] = await Promise.all([getLatestImportRun(), getSiteCounts("all")]);
  return (
    // suppressHydrationWarning: the splash script sets data-splash on <html> before React hydrates.
    <html lang="mn" className={manrope.variable} suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased">
        <StartupSplash />
        <DemoNotice />
        <NoticeBar />
        <SiteHeader />
        <main className="mx-auto max-w-page px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
        <SiteFooter asOf={run ? formatDate(run.asOfDate) : null} counts={counts} year={(run?.asOfDate ?? new Date()).getUTCFullYear()} />
        {/* The assistant, only where an API key is configured (lib/chat/client.ts). */}
        {chatEnabled() ? <ChatLauncher /> : null}
        {isStaging ? (
          <p className="pointer-events-none fixed bottom-4 left-4 z-(--z-overlay) rounded-full border border-attention-border bg-attention-bg px-3 py-1 text-xs font-semibold tracking-wide text-attention-text">
            STAGING
          </p>
        ) : null}
      </body>
    </html>
  );
}

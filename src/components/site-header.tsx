/** The wordmark, the district switcher and the main navigation. Server component; the switcher and the nav are the client parts. */
import NextLink from "next/link";
import { getDistrictProjectCounts } from "@/lib/data/queries";
import { DistrictSwitcher } from "./district-switcher";
import { Logo } from "./logo";
import { SiteNav } from "./site-nav";

export async function SiteHeader() {
  const withData = [...(await getDistrictProjectCounts()).keys()];
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-page items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-2 sm:gap-3">
          <NextLink
            href="/"
            aria-label="Tenderly, нүүр хуудас"
            className="flex min-h-11 items-center rounded-sm text-fg no-underline"
          >
            <Logo />
          </NextLink>
          <DistrictSwitcher withData={withData} />
        </div>
        <SiteNav />
      </div>
    </header>
  );
}

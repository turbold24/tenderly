/** The wordmark, the main navigation and the page-loading line. Server component; the nav and the line are the client parts. */
import NextLink from "next/link";
import { Suspense } from "react";
import { Logo } from "./logo";
import { NavProgress } from "./nav-progress";
import { SiteNav } from "./site-nav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-(--z-header) border-b border-line bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-page items-center justify-between gap-3 px-4 sm:px-6">
        <NextLink
          href="/"
          aria-label="Tenderly, нүүр хуудас"
          className="flex min-h-11 items-center rounded-sm text-fg no-underline"
        >
          <Logo />
        </NextLink>
        <SiteNav />
      </div>
      {/* Reads the search params, so it needs its own boundary. */}
      <Suspense fallback={null}>
        <NavProgress />
      </Suspense>
    </header>
  );
}

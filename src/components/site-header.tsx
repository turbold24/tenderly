/** The wordmark and the main navigation. Server component; the nav is the client part. */
import NextLink from "next/link";
import { Logo } from "./logo";
import { SiteNav } from "./site-nav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur">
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
    </header>
  );
}

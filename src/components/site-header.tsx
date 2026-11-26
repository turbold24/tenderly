/** The wordmark, the main navigation and the link to the project list. Server component; the nav is the client part. */
import { ArrowRight } from "lucide-react";
import NextLink from "next/link";
import { DATA_PAGES } from "./data-tabs";
import { Logo } from "./logo";
import { SiteNav } from "./site-nav";

/**
 * Only pages that exist. "Өгөгдлийн тухай" opens the methodology and is
 * current on the data coverage page too; the two share tabs (data-tabs.tsx).
 * The project list is the header's button from 640px and the first menu item
 * below it.
 */
const PROJECTS = { href: "/tusul", label: "Төслүүд" };
const NAV_ITEMS = [
  { href: "/gazriin-zurag", label: "Газрын зураг" },
  { href: "/niiluulegch", label: "Нийлүүлэгчид" },
  { href: DATA_PAGES[0].href, label: "Өгөгдлийн тухай", also: DATA_PAGES.slice(1).map((p) => p.href) },
];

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
        <SiteNav items={NAV_ITEMS} menuFirst={PROJECTS} />
        <NextLink
          href={PROJECTS.href}
          className="hidden min-h-10 items-center gap-2 rounded-lg bg-brand px-4 text-small font-semibold text-on-brand no-underline shadow-card hover:bg-brand-hover sm:inline-flex"
        >
          Төслүүд үзэх <ArrowRight aria-hidden="true" size={16} />
        </NextLink>
      </div>
    </header>
  );
}

/** The wordmark, the tagline and the main navigation. Server component; the nav is the client part. */
import NextLink from "next/link";
import { TAGLINE } from "@/lib/labels";
import { DATA_PAGES } from "./data-tabs";
import { Logo } from "./logo";
import { SiteNav } from "./site-nav";

/**
 * Only pages that exist. The design's Тухай link points at a page this site
 * does not have yet. "Өгөгдлийн тухай" opens the methodology and is current
 * on the data coverage page too; the two share tabs (data-tabs.tsx).
 */
const NAV_ITEMS = [
  { href: "/tusul", label: "Төслүүд" },
  { href: "/gazriin-zurag", label: "Газрын зураг" },
  { href: "/niiluulegch", label: "Нийлүүлэгчид" },
  { href: DATA_PAGES[0].href, label: "Өгөгдлийн тухай", also: DATA_PAGES.slice(1).map((p) => p.href) },
];

export function SiteHeader() {
  return (
    <header className="relative border-b border-line bg-surface">
      <div className="mx-auto flex min-h-16 max-w-page items-center justify-between gap-3 px-4 sm:px-6">
        <NextLink
          href="/"
          aria-label="Tenderly, нүүр хуудас"
          className="flex min-h-11 items-center gap-2.5 rounded-sm text-fg no-underline"
        >
          <span className="grid gap-0.5">
            <Logo />
            <span className="text-[11px] leading-[14px] text-fg-muted sm:text-[12px] sm:leading-4">{TAGLINE}</span>
          </span>
        </NextLink>
        <SiteNav items={NAV_ITEMS} />
      </div>
    </header>
  );
}

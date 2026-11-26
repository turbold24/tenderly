/** The wordmark, the tagline and the main navigation. Server component; the nav is the client part. */
import NextLink from "next/link";
import { TAGLINE } from "@/lib/labels";
import { Logo } from "./logo";
import { SiteNav } from "./site-nav";

/**
 * Only pages that exist. The design's Тухай link points at a page this site
 * does not have yet.
 */
const NAV_ITEMS = [
  { href: "/tusul", label: "Төслүүд" },
  { href: "/gazriin-zurag", label: "Газрын зураг" },
  { href: "/niiluulegch", label: "Нийлүүлэгчид" },
  { href: "/argachlal", label: "Аргачлал" },
  { href: "/burdel", label: "Өгөгдлийн бүрдэл" },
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

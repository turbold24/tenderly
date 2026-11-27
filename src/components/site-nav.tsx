"use client";

/**
 * Main navigation: inline links from 1024px, one menu button below it. The
 * links follow the scope: inside a district (/duureg/<slug>/…) they point at
 * that district's pages and start with its overview; elsewhere they are the
 * city-wide pages and start with the city's overview; articles are city-wide at both scopes. The project list is a button from 640px and the first
 * menu item below it. Escape
 * or a click outside closes the menu; Escape returns focus to the button.
 */
import { ArrowRight, Menu } from "lucide-react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DISTRICT_PARAM } from "@/lib/article-list";
import { cx } from "@/lib/cx";
import { type District, districtFromPath, districtPath, scopePath } from "@/lib/districts";
import { CITY_PATH } from "@/lib/provinces";
import { Button } from "./button";
import { SiteSearch } from "./site-search";

/** `also`: other pages this item stands for, so it reads as current there too. */
type NavItem = { href: string; label: string; also?: string[]; exact?: boolean };

const LINK =
  "inline-flex min-h-11 items-center rounded-md px-3 text-small font-medium text-fg-muted no-underline hover:bg-surface-muted hover:text-fg " +
  "aria-[current]:bg-brand-soft aria-[current]:font-semibold aria-[current]:text-link";

function isCurrent(pathname: string, item: NavItem) {
  return [item.href, ...(item.also ?? [])].some((href) => pathname === href || (!item.exact && pathname.startsWith(`${href}/`)));
}

/**
 * Only pages that exist. City-wide, "Өгөгдлийн тухай" opens the methodology and is current on the
 * coverage page too; inside a district it opens that district's coverage page.
 */
function navItems(district: District | undefined): { projects: NavItem; items: NavItem[] } {
  const to = (path: string) => scopePath(district, path);
  return {
    projects: { href: to("/tusul"), label: "Төслүүд" },
    items: [
      district ? { href: districtPath(district), label: `${district.name} дүүрэг`, exact: true } : { href: CITY_PATH, label: "Улаанбаатар", exact: true },
      { href: to("/gazriin-zurag"), label: "Газрын зураг" },
      { href: to("/niiluulegch"), label: "Нийлүүлэгчид" },
      { href: district ? `/posts?${DISTRICT_PARAM}=${district.slug}` : "/posts", label: "Нийтлэл" },
      district
        ? { href: to("/burdel"), label: "Өгөгдлийн тухай" }
        : { href: "/argachlal", label: "Өгөгдлийн тухай", also: ["/burdel"] },
    ],
  };
}

export function SiteNav() {
  const pathname = usePathname();
  const { projects, items } = navItems(districtFromPath(pathname));
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLElement>(null);

  // Close after navigating.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!menu.current?.contains(target) && !button.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const links = (list: NavItem[], className: string) =>
    list.map((item) => (
      <li key={item.href}>
        <NextLink href={item.href} className={className} aria-current={isCurrent(pathname, item) ? (pathname === item.href ? "page" : "true") : undefined}>
          {item.label}
        </NextLink>
      </li>
    ));

  return (
    <>
      <nav aria-label="Үндсэн цэс" className="hidden lg:block">
        <ul className="m-0 flex list-none gap-1 p-0">{links(items, LINK)}</ul>
      </nav>
      <div className="flex items-center gap-1 sm:gap-2">
        <SiteSearch />
        <NextLink
          href={projects.href}
          className="td-press hidden min-h-11 items-center gap-2 rounded-lg bg-brand px-4 text-small font-semibold text-on-brand no-underline shadow-card hover:bg-brand-hover sm:inline-flex"
        >
          Төслүүд үзэх <ArrowRight aria-hidden="true" size={16} />
        </NextLink>
        <div className="lg:hidden">
          <Button
            ref={button}
            variant="plain"
            iconOnly
            aria-label="Цэс нээх"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((v) => !v)}
          >
            <Menu aria-hidden="true" size={20} />
          </Button>
          <nav
            ref={menu}
            id="site-menu"
            aria-label="Үндсэн цэс"
            hidden={!open}
            className="absolute inset-x-0 top-full z-10 border-b border-line bg-surface shadow-md"
          >
            <ul className="m-0 grid list-none gap-1 px-4 py-2">{links([projects, ...items], cx(LINK, "min-h-11 w-full"))}</ul>
          </nav>
        </div>
      </div>
    </>
  );
}

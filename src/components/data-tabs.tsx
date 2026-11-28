/**
 * The five pages behind the header's "Өгөгдлийн тухай" item, as tabs at the
 * top of each: how the signals are computed, how the risk index is scored,
 * how complete the data is, what is missing project by project, and what
 * each import changed. Plain links, so each page keeps its own address.
 */
import NextLink from "next/link";
import { type District, scopePath } from "@/lib/districts";

export const DATA_PAGES = [
  { href: "/argachlal", label: "Аргачлал" },
  { href: "/ersdel", label: "Эрсдэлийн индекс" },
  { href: "/burdel", label: "Өгөгдлийн бүрдэл" },
  { href: "/dutuu", label: "Дутуу баримт" },
  { href: "/shinechlel", label: "Шинэчлэл" },
] as const;

/** Inside a district the coverage, gap and what's-new tabs stay in it; the methodology and the index are the same for every district. */
export function DataTabs({ current, district }: { current: (typeof DATA_PAGES)[number]["href"]; district?: District }) {
  return (
    // min-w-0: as a grid item the nav would otherwise be as wide as its five tabs, and widen the page on a phone.
    <nav aria-label="Өгөгдлийн тухай" className="min-w-0">
      {/* The row scrolls sideways on a narrow screen, hence a shadow for the rule rather than a border. */}
      <ul className="m-0 flex list-none gap-1 overflow-x-auto p-0 shadow-[inset_0_-1px_0_var(--color-line)]">
        {DATA_PAGES.map((page) => (
          <li key={page.href}>
            <NextLink
              href={page.href === "/argachlal" || page.href === "/ersdel" ? page.href : scopePath(district, page.href)}
              aria-current={page.href === current ? "page" : undefined}
              className="inline-flex min-h-11 items-center rounded-t-md border-b-2 border-transparent px-2 text-small font-medium text-fg-muted no-underline hover:bg-surface-muted hover:text-fg aria-[current=page]:border-brand aria-[current=page]:font-bold aria-[current=page]:text-fg sm:px-3 sm:text-control"
            >
              {page.label}
            </NextLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

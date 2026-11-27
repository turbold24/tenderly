/**
 * The four pages behind the header's "Өгөгдлийн тухай" item, as tabs at the
 * top of each: how the signals are computed, how complete the data is, what
 * is missing project by project, and what each import changed.
 * Plain links, so each page keeps its own address.
 */
import NextLink from "next/link";
import { type District, scopePath } from "@/lib/districts";

export const DATA_PAGES = [
  { href: "/argachlal", label: "Аргачлал" },
  { href: "/burdel", label: "Өгөгдлийн бүрдэл" },
  { href: "/dutuu", label: "Дутуу баримт" },
  { href: "/shinechlel", label: "Шинэчлэл" },
] as const;

/** Inside a district the coverage, gap and what's-new tabs stay in it; the methodology is the same for every district. */
export function DataTabs({ current, district }: { current: (typeof DATA_PAGES)[number]["href"]; district?: District }) {
  return (
    <nav aria-label="Өгөгдлийн тухай">
      {/* Four tabs fit a 360px screen with their labels on two lines; narrower, the row scrolls sideways (hence a shadow for the rule, not a border). */}
      <ul className="m-0 flex list-none gap-1 overflow-x-auto p-0 shadow-[inset_0_-1px_0_var(--color-line)]">
        {DATA_PAGES.map((page) => (
          <li key={page.href}>
            <NextLink
              href={page.href === "/argachlal" ? page.href : scopePath(district, page.href)}
              aria-current={page.href === current ? "page" : undefined}
              className="inline-flex min-h-11 items-center rounded-t-md border-b-2 border-transparent px-2 text-[14px] leading-5 sm:px-3 sm:text-[15px] font-medium text-fg-muted no-underline hover:bg-surface-muted hover:text-fg aria-[current=page]:border-brand aria-[current=page]:font-bold aria-[current=page]:text-fg"
            >
              {page.label}
            </NextLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

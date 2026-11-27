/**
 * The three pages behind the header's "Өгөгдлийн тухай" item, as tabs at the
 * top of each: how the signals are computed, how complete the data is, and
 * what is missing project by project.
 * Plain links, so each page keeps its own address.
 */
import NextLink from "next/link";
import { type District, scopePath } from "@/lib/districts";

export const DATA_PAGES = [
  { href: "/argachlal", label: "Аргачлал" },
  { href: "/burdel", label: "Өгөгдлийн бүрдэл" },
  { href: "/dutuu", label: "Дутуу баримт" },
] as const;

/** Inside a district the coverage and gap tabs stay in it; the methodology is the same for every district. */
export function DataTabs({ current, district }: { current: (typeof DATA_PAGES)[number]["href"]; district?: District }) {
  return (
    <nav aria-label="Өгөгдлийн тухай" className="border-b border-line">
      <ul className="m-0 flex list-none gap-1 p-0">
        {DATA_PAGES.map((page) => (
          <li key={page.href}>
            <NextLink
              href={page.href === "/argachlal" ? page.href : scopePath(district, page.href)}
              aria-current={page.href === current ? "page" : undefined}
              className="-mb-px inline-flex min-h-11 items-center rounded-t-md border-b-2 border-transparent px-3 text-[15px] leading-5 font-medium text-fg-muted no-underline hover:bg-surface-muted hover:text-fg aria-[current=page]:border-brand aria-[current=page]:font-bold aria-[current=page]:text-fg"
            >
              {page.label}
            </NextLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * The page links under a list that is split into pages: previous, the page
 * numbers (see pageNumbers in lib/article-list.ts) and next. Renders nothing
 * for a single page. `href` gives the address of a page.
 */
import { ChevronLeft, ChevronRight } from "lucide-react";
import NextLink from "next/link";
import { pageNumbers } from "@/lib/article-list";
import { cx } from "@/lib/cx";

const ITEM =
  "box-border inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg border border-line bg-surface px-3 text-small font-medium text-fg tabular-nums no-underline";
const LINK =
  "hover:bg-surface-muted aria-[current]:border-brand-border aria-[current]:bg-brand-soft aria-[current]:font-semibold aria-[current]:text-link";
const OFF = "cursor-not-allowed bg-surface-muted text-fg-muted";

export function Pagination({ page, pageCount, href, label }: {
  /** From 1. */
  page: number;
  pageCount: number;
  href: (page: number) => string;
  /** Names the navigation for screen readers. */
  label: string;
}) {
  if (pageCount <= 1) return null;

  return (
    <nav aria-label={label}>
      <ul className="m-0 flex list-none flex-wrap items-center justify-center gap-2 p-0">
        <li>
          {page > 1 ? (
            <NextLink href={href(page - 1)} rel="prev" className={cx(ITEM, LINK)}>
              <ChevronLeft aria-hidden="true" size={16} className="flex-none" />
              Өмнөх
            </NextLink>
          ) : (
            <span aria-disabled="true" className={cx(ITEM, OFF)}>
              <ChevronLeft aria-hidden="true" size={16} className="flex-none" />
              Өмнөх
            </span>
          )}
        </li>
        {pageNumbers(page, pageCount).map((n, i) =>
          n === null ? (
            <li key={`gap-${i}`} aria-hidden="true" className="px-1 text-small text-fg-muted">
              …
            </li>
          ) : (
            <li key={n}>
              <NextLink
                href={href(n)}
                className={cx(ITEM, LINK)}
                aria-label={`${n}-р хуудас`}
                aria-current={n === page ? "page" : undefined}
              >
                {n}
              </NextLink>
            </li>
          ),
        )}
        <li>
          {page < pageCount ? (
            <NextLink href={href(page + 1)} rel="next" className={cx(ITEM, LINK)}>
              Дараах
              <ChevronRight aria-hidden="true" size={16} className="flex-none" />
            </NextLink>
          ) : (
            <span aria-disabled="true" className={cx(ITEM, OFF)}>
              Дараах
              <ChevronRight aria-hidden="true" size={16} className="flex-none" />
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}

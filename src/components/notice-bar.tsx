/**
 * One line above the header on every page: the date and time the data is as
 * of (a link to what that import changed), the three newest articles' titles passing through the centre (from 768px), each a link to its article, and
 * the scope switcher. Server component; the switcher is the client part.
 */
import NextLink from "next/link";
import { getLatestArticles } from "@/lib/articles";
import { getDistrictProjectCounts, getLatestImportRun } from "@/lib/data/queries";
import { formatDate } from "@/lib/format";
import { WHATS_NEW } from "@/lib/labels";
import { DistrictSwitcher } from "./district-switcher";

/** The import's clock time in Ulaanbaatar: "14:05". */
const TIME = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ulaanbaatar", hour: "2-digit", minute: "2-digit", hour12: false });

export async function NoticeBar() {
  const [counts, run, articles] = await Promise.all([getDistrictProjectCounts(), getLatestImportRun(), getLatestArticles(3)]);
  const withData = [...counts.keys()];
  const asOf = formatDate(run?.asOfDate);
  return (
    // Above the sticky header, so the scope menu opens over it.
    <div className="relative z-40 border-b border-brand-border bg-brand-soft text-fg">
      {/* Equal side columns keep the title in the bar's centre whatever the sides hold. */}
      <div className="mx-auto grid max-w-page grid-cols-[auto_1fr] items-center gap-3 px-4 text-[13px] leading-[18px] sm:px-6 md:grid-cols-[1fr_minmax(0,38rem)_1fr] md:gap-6">
        <div className="flex py-1">
          {asOf && run ? (
            <p className="m-0 flex items-center gap-2 whitespace-nowrap text-fg-muted">
              <span aria-hidden="true" className="size-1.5 flex-none rounded-full bg-brand" />
              <span>
                <span className="sr-only">Өгөгдлийн огноо: </span>
                <span aria-hidden="true" className="max-sm:hidden">Өгөгдөл: </span>
                {/* The date leads to what that import changed. */}
                <NextLink href="/shinechlel" title={WHATS_NEW.dateLink} className="rounded-[2px] font-semibold whitespace-nowrap text-fg tabular-nums no-underline hover:text-link hover:underline">
                  <time dateTime={run.ranAt.toISOString()}>
                    {asOf} {TIME.format(run.ranAt)}
                  </time>
                  <span className="sr-only">. {WHATS_NEW.dateLink}</span>
                </NextLink>
              </span>
            </p>
          ) : null}
        </div>
        <div className="hidden min-w-0 md:block">
          {articles.length > 0 ? (
            <div className="td-ticker">
              <div className="td-ticker__track">
                {/* The second copy only closes the loop: hidden from screen readers and the keyboard. */}
                {[false, true].map((copy) => (
                  <ul key={String(copy)} aria-label={copy ? undefined : "Шинэ нийтлэл"} aria-hidden={copy || undefined} className="td-ticker__group">
                    {articles.map((article) => (
                      <li key={article.slug} className="td-ticker__item">
                        <NextLink href={`/posts/${article.slug}`} tabIndex={copy ? -1 : undefined} className="rounded-[2px] font-medium text-fg no-underline hover:text-link hover:underline">
                          {article.title}
                        </NextLink>
                      </li>
                    ))}
                  </ul>
                ))}
              </div>
            </div>
          ) : null}
        </div>
        <div className="flex justify-end">
          <DistrictSwitcher withData={withData} />
        </div>
      </div>
    </div>
  );
}

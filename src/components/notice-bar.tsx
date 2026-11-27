/**
 * One line above the header on every page: the date and time the data is as
 * of, the newest article's title passing through the centre (from 768px), and
 * the scope switcher. Server component; the switcher is the client part.
 */
import NextLink from "next/link";
import { getLatestArticles } from "@/lib/articles";
import { getDistrictProjectCounts, getLatestImportRun } from "@/lib/data/queries";
import { formatDate } from "@/lib/format";
import { DistrictSwitcher } from "./district-switcher";

/** The import's clock time in Ulaanbaatar: "14:05". */
const TIME = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ulaanbaatar", hour: "2-digit", minute: "2-digit", hour12: false });

export async function NoticeBar() {
  const [counts, run, [article]] = await Promise.all([getDistrictProjectCounts(), getLatestImportRun(), getLatestArticles(1)]);
  const withData = [...counts.keys()];
  const asOf = formatDate(run?.asOfDate);
  return (
    // Above the sticky header, so the scope menu opens over it.
    <div className="relative z-40 border-b border-brand-border bg-brand-soft text-fg">
      {/* Equal side columns keep the title in the bar's centre whatever the sides hold. */}
      <div className="mx-auto grid max-w-page grid-cols-[auto_1fr] items-center gap-3 px-4 text-small sm:px-6 md:grid-cols-[1fr_minmax(0,28rem)_1fr] md:gap-6">
        <div className="flex min-w-0 py-2">
          {asOf && run ? (
            <p className="m-0 flex items-center gap-2 whitespace-nowrap text-fg-muted">
              <span aria-hidden="true" className="size-1.5 flex-none rounded-full bg-brand" />
              <span>
                <span className="max-sm:sr-only">Өгөгдлийн огноо: </span>
                <time dateTime={run.ranAt.toISOString()} className="font-semibold whitespace-nowrap text-fg tabular-nums">
                  {asOf} {TIME.format(run.ranAt)}
                </time>
              </span>
            </p>
          ) : null}
        </div>
        <div className="hidden min-w-0 md:block">
          {article ? (
            <NextLink href={`/posts/${article.slug}`} aria-label={`Шинэ нийтлэл: ${article.title}`} className="td-ticker rounded-[2px] font-medium text-fg no-underline hover:text-link">
              <span className="td-ticker__track">
                <span className="td-ticker__item">{article.title}</span>
                <span aria-hidden="true" className="td-ticker__item">{article.title}</span>
              </span>
            </NextLink>
          ) : null}
        </div>
        <div className="flex justify-end">
          <DistrictSwitcher withData={withData} />
        </div>
      </div>
    </div>
  );
}

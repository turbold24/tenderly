/**
 * An article in a list: its cover image if it has one, flush with the card's
 * top; the scope it is about and its place in the list; the title (the whole
 * card is its link) and the excerpt; the reading time and date. FixtureTag
 * marks a sample written by AI. ArticleMeta is the line above an article's
 * own title.
 */
import { ArrowRight, BookOpen, Sparkles } from "lucide-react";
import NextLink from "next/link";
import { ArticleImage } from "@/components/article-image";
import { readingMinutes } from "@/lib/article-list";
import type { ArticleSummary } from "@/lib/articles";
import { formatIsoDate, todayInUlaanbaatar } from "@/lib/dates";
import { getDistrict, scopeLabel } from "@/lib/districts";

export const FIXTURE_LABEL = "Жишээ нийтлэл · хиймэл оюунаар үүсгэсэн";

/** The calendar date in Ulaanbaatar an article was published on. */
export function articleDate(publishedAt: string): string {
  return formatIsoDate(todayInUlaanbaatar(new Date(publishedAt)));
}

export function FixtureTag() {
  return (
    <span className="box-border inline-flex min-h-6 items-center gap-1.5 rounded-sm border border-line-strong bg-surface py-[3px] pr-2 pl-1.5 text-caption text-fg-muted">
      <Sparkles aria-hidden="true" size={14} className="flex-none" />
      {FIXTURE_LABEL}
    </span>
  );
}

export function ArticleMeta({ article }: { article: ArticleSummary }) {
  return (
    <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-fg-muted">
      <time dateTime={article.publishedAt} className="tabular-nums">
        {articleDate(article.publishedAt)}
      </time>
      <span aria-hidden="true">·</span>
      <span>{scopeLabel(article.districtCode ? getDistrict(article.districtCode) : undefined)}</span>
      {article.author ? (
        <>
          <span aria-hidden="true">·</span>
          <span>{article.author.name}</span>
        </>
      ) : null}
      <span aria-hidden="true">·</span>
      <span>{readingMinutes(article.words)} минут уншина</span>
    </p>
  );
}

export function ArticleCard({ article, index, headingLevel: Heading = "h2" }: {
  article: ArticleSummary;
  /** The card's place in its list, from 0: shown as "01", "02", … */
  index: number;
  headingLevel?: "h2" | "h3";
}) {
  return (
    <li className="group relative flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card transition-[translate,border-color] hover:-translate-y-0.5 hover:border-brand motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      {article.cover ? (
        <div className="overflow-hidden bg-surface-muted">
          <ArticleImage
            image={article.cover}
            aspect={16 / 9}
            sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
            className="transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        </div>
      ) : null}
      <div className="flex grow flex-col gap-3 p-5 sm:p-6">
        <p className="m-0 flex items-center justify-between gap-3 text-caption">
          <span className="font-semibold text-link">{scopeLabel(article.districtCode ? getDistrict(article.districtCode) : undefined)}</span>
          <span aria-hidden="true" className="font-mono font-normal text-fg-muted tabular-nums">
            {String(index + 1).padStart(2, "0")}
          </span>
        </p>
        <Heading className="m-0 text-[18px] leading-[26px] font-bold">
          <NextLink
            href={`/posts/${article.slug}`}
            className="rounded-[2px] text-fg no-underline after:absolute after:inset-0 after:rounded-xl after:content-[''] group-hover:text-link"
          >
            {article.title}
          </NextLink>
        </Heading>
        <p className="m-0 line-clamp-3 text-small text-fg-muted">{article.excerpt}</p>
        {article.isFixture ? (
          <div>
            <FixtureTag />
          </div>
        ) : null}
        <p className="m-0 mt-auto flex items-center justify-between gap-3 pt-3 text-caption font-normal text-fg-muted">
          <span className="inline-flex flex-wrap items-center gap-x-1.5">
            <BookOpen aria-hidden="true" size={14} className="flex-none" />
            {readingMinutes(article.words)} минут уншина
            <span aria-hidden="true">·</span>
            <time dateTime={article.publishedAt} className="tabular-nums">
              {articleDate(article.publishedAt)}
            </time>
          </span>
          <ArrowRight aria-hidden="true" size={16} className="flex-none text-link transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </p>
      </div>
    </li>
  );
}

/**
 * An article in a list: its cover image if it has one, its date, district and reading time, the title (the whole card is
 * its link) and the excerpt. FixtureTag marks a sample written by AI.
 */
import { Sparkles } from "lucide-react";
import NextLink from "next/link";
import { ArticleImage } from "@/components/article-image";
import { CARD } from "@/components/card";
import { readingMinutes } from "@/lib/article-list";
import type { ArticleSummary } from "@/lib/articles";
import { cx } from "@/lib/cx";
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

export function ArticleCard({ article, headingLevel: Heading = "h2" }: { article: ArticleSummary; headingLevel?: "h2" | "h3" }) {
  return (
    <li className={cx(CARD, "relative grid content-start gap-3 hover:border-line-strong")}>
      {article.cover ? (
        <ArticleImage
          image={article.cover}
          aspect={16 / 9}
          sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
          className="rounded-lg"
        />
      ) : null}
      <ArticleMeta article={article} />
      <Heading className="m-0 text-h3">
        <NextLink
          href={`/posts/${article.slug}`}
          className="rounded-[2px] text-fg underline decoration-line-strong decoration-1 underline-offset-[3px] after:absolute after:inset-0 after:rounded-xl after:content-[''] hover:decoration-link hover:decoration-2"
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
    </li>
  );
}

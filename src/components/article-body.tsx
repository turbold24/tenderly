/** An article's Portable Text body, set for reading: a 16px text on a 32px line, as wide as the article's column. Links inside the site use next/link. */
import { PortableText, type PortableTextBlock, type PortableTextComponents } from "@portabletext/react";
import { ArticleImage } from "@/components/article-image";
import { Link } from "@/components/link";
import type { ArticleImage as Image } from "@/lib/articles";

const COMPONENTS: PortableTextComponents = {
  types: {
    image: ({ value }: { value: Image & { caption: string | null } }) =>
      value.asset ? (
        <figure className="m-0 my-4 grid gap-2">
          <ArticleImage image={value} sizes="(min-width: 768px) 768px, 100vw" className="rounded-lg" />
          {value.caption ? <figcaption className="text-caption font-normal text-fg-muted">{value.caption}</figcaption> : null}
        </figure>
      ) : null,
  },
  block: {
    normal: ({ children }) => <p className="m-0">{children}</p>,
    h2: ({ children }) => <h2 className="m-0 mt-8 text-[20px] leading-7 font-bold first:mt-0">{children}</h2>,
    h3: ({ children }) => <h3 className="m-0 mt-4 text-h3">{children}</h3>,
    blockquote: ({ children }) => (
      <blockquote className="m-0 border-l-4 border-brand-border pl-4 text-fg-muted">{children}</blockquote>
    ),
  },
  list: {
    bullet: ({ children }) => <ul className="m-0 grid list-disc gap-2 pl-6">{children}</ul>,
    number: ({ children }) => <ol className="m-0 grid list-decimal gap-2 pl-6">{children}</ol>,
  },
  marks: {
    link: ({ value, children }: { value?: { href?: string }; children: React.ReactNode }) => {
      const href = value?.href ?? "";
      // Inside the site: one leading slash. Anything else must be http(s).
      if (/^\/(?!\/)/.test(href)) return <Link href={href}>{children}</Link>;
      if (/^https?:\/\//.test(href)) {
        return (
          <Link href={href} external>
            {children}
          </Link>
        );
      }
      return <>{children}</>;
    },
  },
};

export function ArticleBody({ value }: { value: PortableTextBlock[] }) {
  return (
    <div className="grid gap-4 text-[16px] leading-8 text-fg/85">
      <PortableText value={value} components={COMPONENTS} />
    </div>
  );
}

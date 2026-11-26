/** An article's Portable Text body in the site's type scale. Links inside the site use next/link. */
import { PortableText, type PortableTextBlock, type PortableTextComponents } from "@portabletext/react";
import { Link } from "@/components/link";

const COMPONENTS: PortableTextComponents = {
  block: {
    normal: ({ children }) => <p className="m-0">{children}</p>,
    h2: ({ children }) => <h2 className="m-0 mt-4 text-h2">{children}</h2>,
    h3: ({ children }) => <h3 className="m-0 mt-2 text-h3">{children}</h3>,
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
    <div className="grid max-w-[70ch] gap-4">
      <PortableText value={value} components={COMPONENTS} />
    </div>
  );
}

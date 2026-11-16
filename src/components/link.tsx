/**
 * Text links: always underlined, in `link` (not `brand`). Internal links use
 * next/link; external ones open in a new tab and say so. `block` makes a
 * standalone link 44px high.
 */
import { ExternalLink } from "lucide-react";
import NextLink from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { NEW_TAB } from "@/lib/labels";

export const LINK_CLASS =
  "rounded-[2px] text-link underline decoration-1 underline-offset-[3px] hover:decoration-2";

export function Link({ href, external = false, block = false, className, children }: {
  href: string;
  external?: boolean;
  block?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const classes = cx(LINK_CLASS, block && "inline-flex min-h-11 items-center", className);
  if (!external) {
    return (
      <NextLink href={href} className={classes}>
        {children}
      </NextLink>
    );
  }
  return (
    <a href={href} className={classes} target="_blank" rel="noopener noreferrer">
      {children}
      <ExternalLink aria-hidden="true" size={14} className="ml-1 inline-block align-[-2px]" />
      <span className="sr-only">{NEW_TAB}</span>
    </a>
  );
}

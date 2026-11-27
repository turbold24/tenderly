/**
 * Primary (once per view at most), ink, soft, secondary, ghost and plain buttons, and
 * the icon-only form. Always a real <button>, at least 44px high. A click on
 * a primary button or link is answered by the slanted sweep (.td-press in
 * globals.css).
 */
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

const VARIANT = {
  primary: "td-press border-brand bg-brand text-on-brand enabled:hover:border-brand-hover enabled:hover:bg-brand-hover",
  /* On or beside an ink surface. */
  ink: "border-ink bg-ink text-on-ink enabled:hover:border-fg enabled:hover:bg-fg",
  /* A second action that still belongs to the brand. */
  soft: "border-brand-soft bg-brand-soft text-teal-800 enabled:hover:border-teal-200 enabled:hover:bg-teal-200",
  secondary: "border-line-strong bg-surface text-fg enabled:hover:bg-surface-muted",
  ghost: "border-transparent bg-transparent text-link enabled:hover:bg-surface-muted",
  plain: "border-transparent bg-transparent",
} as const;

const BASE =
  "box-border inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border font-[inherit] text-control text-fg no-underline";

/** The button look for a link that acts as a call to action (the home page's hero). */
const LINK_VARIANT = {
  primary: "td-press border-brand bg-brand text-on-brand hover:border-brand-hover hover:bg-brand-hover",
  secondary: "border-line-strong bg-surface text-fg hover:bg-surface-muted",
} as const;

export function buttonLinkClass(variant: keyof typeof LINK_VARIANT) {
  return cx(BASE, "px-4", LINK_VARIANT[variant]);
}

export function Button({ variant = "secondary", iconOnly = false, className, type = "button", ...props }: ComponentProps<"button"> & {
  variant?: keyof typeof VARIANT;
  /** Icon-only: 44 × 44, needs aria-label; the icon inside is aria-hidden. */
  iconOnly?: boolean;
}) {
  return (
    <button
      type={type}
      className={cx(
        BASE,
        VARIANT[variant],
        // Not both: "px-4" would win over "px-0" and squeeze the icon to 10px.
        iconOnly ? "w-11 px-0" : "px-4",
        "disabled:cursor-not-allowed disabled:border-line disabled:bg-surface-muted disabled:text-fg-muted",
        className,
      )}
      {...props}
    />
  );
}

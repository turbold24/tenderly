/**
 * Primary (once per view at most), secondary, ghost and plain buttons, and
 * the icon-only form. Always a real <button>, at least 44px high.
 */
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

const VARIANT = {
  primary: "border-brand bg-brand text-on-brand enabled:hover:border-brand-hover enabled:hover:bg-brand-hover",
  secondary: "border-line-strong bg-surface text-fg enabled:hover:bg-surface-muted",
  ghost: "text-link enabled:hover:bg-surface-muted",
  plain: "",
} as const;

export function Button({ variant = "secondary", iconOnly = false, className, type = "button", ...props }: ComponentProps<"button"> & {
  variant?: keyof typeof VARIANT;
  /** Icon-only: 44 × 44, needs aria-label; the icon inside is aria-hidden. */
  iconOnly?: boolean;
}) {
  return (
    <button
      type={type}
      className={cx(
        "box-border inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-transparent bg-transparent px-4 font-[inherit] text-[15px] leading-5 font-semibold text-fg no-underline",
        VARIANT[variant],
        iconOnly && "w-11 px-0",
        "disabled:cursor-not-allowed disabled:border-line disabled:bg-surface-muted disabled:text-fg-muted",
        className,
      )}
      {...props}
    />
  );
}

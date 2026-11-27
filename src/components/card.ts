/**
 * The card surface: `surface` fill, `border` hairline, `radius-xl` and the soft card shadow. A class, not a
 * component, because a card is whatever element the content calls for (a section, a list item, a figure).
 *
 * `pad` is the only thing that varies: `lg` for a card of running content (the default), `md` for a panel
 * beside other panels, `sm` for a toolbar, `tile` for a one-line fact, `none` when the content runs to the
 * edge (a table, an image). `hover` is for a card that is one link: the border answers the pointer.
 */
import { cx } from "@/lib/cx";

const SURFACE = "box-border rounded-xl border border-line bg-surface shadow-card";

const PAD = {
  none: "",
  sm: "p-4",
  md: "p-4 sm:p-5",
  lg: "p-4 sm:p-6",
  tile: "px-4 py-3 sm:px-5 sm:py-4",
} as const;

const HOVER = {
  line: "hover:border-line-strong",
  brand: "hover:border-brand",
} as const;

export function card(className?: string, { pad = "lg", hover }: { pad?: keyof typeof PAD; hover?: keyof typeof HOVER } = {}): string {
  return cx(SURFACE, PAD[pad], hover && HOVER[hover], className);
}

/**
 * The segmented control: two to four choices on one muted track, the chosen one a raised white thumb.
 * It switches the view of what is beside or below it; it is not navigation and not a filter.
 *
 * Three ways in, one look:
 * - `<Tabs segmented>` when each choice has a panel (the usual case);
 * - `<SegmentedControl>` when the choice is a value the caller keeps (a map or a grid of the same data);
 * - `SEGMENTED_LIST` and `SEGMENTED_ITEM` for a tab row the caller builds itself.
 * An item is 44px high and marks its state with `aria-selected` (a tab) or `aria-pressed` (a toggle).
 */
import type { LucideIcon } from "lucide-react";

export const SEGMENTED_LIST = "inline-flex w-fit max-w-full flex-wrap gap-0.5 rounded-xl bg-surface-muted p-1";

export const SEGMENTED_ITEM =
  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border-0 bg-transparent px-3.5 font-[inherit] text-small font-medium text-fg-muted hover:text-fg " +
  "aria-selected:bg-surface aria-selected:font-semibold aria-selected:text-fg aria-selected:shadow-card aria-pressed:bg-surface aria-pressed:font-semibold aria-pressed:text-fg aria-pressed:shadow-card";

export function SegmentedControl<K extends string>({ label, value, onChange, options }: {
  /** Names the group for assistive technology. */
  label: string;
  value: K;
  onChange: (value: K) => void;
  options: readonly { key: K; label: string; icon?: LucideIcon }[];
}) {
  return (
    <div role="group" aria-label={label} className={SEGMENTED_LIST}>
      {options.map(({ key, label: text, icon: Icon }) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)} className={SEGMENTED_ITEM}>
          {Icon ? <Icon aria-hidden="true" size={16} /> : null}
          {text}
        </button>
      ))}
    </div>
  );
}

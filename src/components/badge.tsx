/**
 * Badge: a state as an icon, a word and a colour; the label and icon are
 * fixed per state (lib/states.ts). Tag: a non-state label in the same shape
 * (the selected or eliminated bid, a secondary source).
 */
import { Check, Layers, type LucideIcon, X } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { STATES, type StateKey } from "@/lib/states";

const SHAPE =
  "box-border inline-flex min-h-7 items-center gap-1.5 whitespace-nowrap rounded-md border py-1 pr-2.5 pl-2 align-middle text-meta font-semibold";

export function Badge({ state }: { state: StateKey }) {
  const { Icon, label, className } = STATES[state];
  return (
    <span className={cx(SHAPE, className)}>
      <Icon aria-hidden="true" size={14} className="flex-none" />
      {label}
    </span>
  );
}

/** The tags of design/tenderly/states.json. Not states: they have no tokens of their own. */
const TAGS: Record<"winner" | "eliminated" | "secondary", { label: string; Icon: LucideIcon; className: string }> = {
  winner: { label: "Шалгарсан", Icon: Check, className: "border-brand bg-brand text-on-brand" },
  eliminated: { label: "Хасагдсан", Icon: X, className: "border-line-strong bg-surface text-fg-muted" },
  secondary: { label: "Хоёрдогч эх сурвалж", Icon: Layers, className: "border-line-strong bg-surface text-fg-muted" },
};

export function Tag({ kind }: { kind: keyof typeof TAGS }) {
  const { Icon, label, className } = TAGS[kind];
  return (
    <span className={cx(SHAPE, className)}>
      <Icon aria-hidden="true" size={14} className="flex-none" />
      {label}
    </span>
  );
}

/** Badges as a list (SignalCard, ProjectList). */
export function BadgeList({ children }: { children: ReactNode[] }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
      {children.map((child, i) => (
        <li key={i}>{child}</li>
      ))}
    </ul>
  );
}

/**
 * The top of a list page: the scope it covers in small capitals, the h1 and
 * an introduction; and the row of stat tiles that follows it.
 */
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { card } from "./card";

export function PageHead({ scope, title, id, children }: { scope: string; title: string; id?: string; children?: ReactNode }) {
  return (
    <div className="grid gap-2">
      <p className="m-0 text-caption tracking-wider text-link uppercase">{scope}</p>
      <h1 id={id} className="m-0 text-h1">
        {title}
      </h1>
      {children}
    </div>
  );
}

export function StatTiles({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cx("m-0 grid gap-3 sm:grid-cols-3", className)}>{children}</dl>;
}

export function StatTile({ label, value, note, icon: Icon }: { label: string; value: ReactNode; note?: string; icon?: LucideIcon }) {
  return (
    <div className={card("flex items-center gap-4", { pad: "tile" })}>
      {Icon ? (
        <span className="grid size-10 flex-none place-items-center rounded-lg bg-brand-soft text-link">
          <Icon aria-hidden="true" size={20} />
        </span>
      ) : null}
      <div className="grid gap-0.5">
        <dt className="text-caption font-normal text-fg-muted">{label}</dt>
        <dd className="m-0 text-amount-lg tabular-nums">{value}</dd>
        {note ? <dd className="m-0 text-caption font-normal text-fg-muted">{note}</dd> : null}
      </div>
    </div>
  );
}

/**
 * A project's signals in one panel, tinted when any fired, grouped by
 * category (Анхаарах, Мэдээлэл дутуу). Fired ones are open; those that could
 * not be computed or did not fire are folded under one line per category and
 * stay in the page.
 */
import type { SourceDocumentData } from "@/lib/data/queries";
import { cx } from "@/lib/cx";
import { DISCLAIMER } from "@/lib/labels";
import { SIGNAL_CATEGORIES, STATES } from "@/lib/states";
import { type Signal, SignalCard, type SignalContext } from "./signal-card";

const STATUS_ORDER = { FIRED: 0, NOT_COMPUTABLE: 1, NOT_FIRED: 2 } as const;

const TONE = {
  attention: { panel: "border-2 border-attention-border bg-attention-bg", mark: "bg-attention-text text-attention-bg", Icon: STATES.ATTENTION.Icon },
  gap: { panel: "border-2 border-dashed border-data-gap-border bg-data-gap-bg", mark: "bg-data-gap-text text-data-gap-bg", Icon: STATES.DATA_GAP.Icon },
  quiet: { panel: "border border-line bg-surface shadow-card", mark: "bg-surface-muted text-fg-muted", Icon: STATES.NOT_FIRED.Icon },
} as const;

export function Signals({ signals, sources, context }: {
  signals: Signal[];
  sources: Map<string, SourceDocumentData>;
  context?: SignalContext;
}) {
  const fired = signals.filter((s) => s.status === "FIRED");
  // The panel takes the colour of what fired: something to look at, a gap in the data, or nothing.
  const { panel, mark, Icon } = TONE[fired.some((s) => s.category === "ATTENTION") ? "attention" : fired.length > 0 ? "gap" : "quiet"];
  return (
    <section aria-labelledby="signals" className={cx("box-border grid gap-5 rounded-xl p-4 sm:p-6", panel)}>
      <div className="flex items-center gap-3">
        <span className={cx("grid size-10 flex-none place-items-center rounded-full", mark)}>
          <Icon aria-hidden="true" size={20} />
        </span>
        <div className="grid gap-0.5">
          <h2 id="signals" className="m-0 scroll-mt-4 text-h2">
            Дохио{fired.length > 0 ? ` · ${fired.length} илэрсэн` : null}
          </h2>
          <p className="m-0 text-small text-fg-muted">{DISCLAIMER}</p>
        </div>
      </div>
      {SIGNAL_CATEGORIES.map((category) => {
        const group = signals
          .filter((s) => s.category === category)
          .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
        if (group.length === 0) return null;
        // Fired signals are open; the rest are folded under one line that counts them by status.
        const open = group.filter((s) => s.status === "FIRED");
        const folded = group.filter((s) => s.status !== "FIRED");
        const summary = (["NOT_COMPUTABLE", "NOT_FIRED"] as const)
          .map((status) => ({ status, count: folded.filter((s) => s.status === status).length }))
          .filter((x) => x.count > 0)
          .map((x) => `${STATES[x.status].label}: ${x.count}`)
          .join(" · ");
        return (
          <div key={category} className="grid gap-3">
            <h3 className="m-0 text-h4">{STATES[category].label}</h3>
            {open.length > 0 ? (
              <div className="grid gap-3 md:grid-cols-2 md:items-start">
                {open.map((s) => (
                  <SignalCard key={s.id} signal={s} sources={sources} context={context} />
                ))}
              </div>
            ) : null}
            {folded.length > 0 ? (
              <details>
                <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-[2px] text-link underline decoration-1 underline-offset-[3px] hover:decoration-2">
                  {summary}
                </summary>
                <div className="grid gap-3 pt-1 md:grid-cols-2 md:items-start">
                  {folded.map((s) => (
                    <SignalCard key={s.id} signal={s} sources={sources} context={context} />
                  ))}
                </div>
              </details>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}

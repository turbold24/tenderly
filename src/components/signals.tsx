/**
 * A project's signals, grouped by category (Анхаарах, Мэдээлэл дутуу): fired
 * ones first, then those that could not be computed. Two or more signals
 * that did not fire are folded under one line per category; they stay in
 * the page.
 */
import type { SourceDocumentData } from "@/lib/data/queries";
import { DISCLAIMER } from "@/lib/labels";
import { SIGNAL_CATEGORIES, STATES } from "@/lib/states";
import { type Signal, SignalCard, type SignalContext } from "./signal-card";

const STATUS_ORDER = { FIRED: 0, NOT_COMPUTABLE: 1, NOT_FIRED: 2 } as const;

export function Signals({ signals, sources, context }: {
  signals: Signal[];
  sources: Map<string, SourceDocumentData>;
  context?: SignalContext;
}) {
  return (
    <section aria-labelledby="signals" className="grid gap-4">
      <div className="grid gap-1">
        <h2 id="signals" className="m-0 scroll-mt-16 text-h2 lg:scroll-mt-4">
          Дохио
        </h2>
        <p className="m-0 text-small text-fg-muted">{DISCLAIMER}</p>
      </div>
      {SIGNAL_CATEGORIES.map((category) => {
        const group = signals
          .filter((s) => s.category === category)
          .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
        if (group.length === 0) return null;
        // A lone signal that did not fire is shown as it is; two or more are folded.
        const quiet = group.filter((s) => s.status === "NOT_FIRED");
        const folded = quiet.length > 1 ? quiet : [];
        return (
          <div key={category} className="grid gap-3">
            <h3 className="m-0 text-h4">{STATES[category].label}</h3>
            {group
              .filter((s) => !folded.includes(s))
              .map((s) => (
                <SignalCard key={s.id} signal={s} sources={sources} context={context} />
              ))}
            {folded.length > 0 ? (
              <details>
                <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-[2px] text-link underline decoration-1 underline-offset-[3px] hover:decoration-2">
                  {STATES.NOT_FIRED.label}: {folded.length} дохио
                </summary>
                <div className="grid gap-3 pt-1">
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

/**
 * The four steps of the money trail as one folded strip (td-trail CSS in
 * globals.css). Every step stays in the strip; a step without data is drawn
 * hollow with dashed (searched, not found) or dotted (not searched) rails.
 * State is always text plus icon; the segments are aria-hidden.
 */
import { CircleQuestionMark } from "lucide-react";
import type { ReactNode } from "react";
import type { SearchStatus } from "@/generated/prisma/enums";
import { STATES } from "@/lib/states";
import { NO_INFO } from "@/lib/steps";

export type TrailStep = {
  label: string;
  anchor: string;
  /** null: nothing recorded about a search ("Мэдээлэл алга"). */
  state: SearchStatus | null;
  /** At most one fact, only for a step that has data. */
  fact?: ReactNode;
};

const STEP_CLASS: Record<SearchStatus | "none", string> = {
  FOUND: "td-trail__step--found",
  SEARCHED_NOT_FOUND: "td-trail__step--not-found",
  NOT_SEARCHED: "td-trail__step--not-searched",
  // Nothing recorded: the same hollow, dotted segment as "not searched".
  none: "td-trail__step--not-searched",
};

function stateText(state: SearchStatus | null) {
  if (state === null) return { label: NO_INFO.label, Icon: CircleQuestionMark };
  return STATES[state];
}

export function MoneyTrailStepper({ steps }: { steps: TrailStep[] }) {
  return (
    <nav aria-label="Мөнгөний мөр">
      <ol className="td-trail">
        {steps.map((step) => {
          const { label, Icon } = stateText(step.state);
          return (
            <li key={step.anchor} className={`td-trail__step ${STEP_CLASS[step.state ?? "none"]}`}>
              <a className="td-trail__link" href={`#${step.anchor}`}>
                <span className="td-trail__seg" aria-hidden="true" />
                <span className="td-trail__body">
                  <span className="td-trail__name">{step.label}</span>
                  <span className="td-trail__status">
                    <Icon aria-hidden="true" className="td-icon" />
                    {label}
                  </span>
                  {step.state === "FOUND" && step.fact ? <span className="td-trail__fact">{step.fact}</span> : null}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** List rows: the strip alone, aria-hidden, with one screen-reader sentence for all four states. */
export function CompactTrail({ steps }: { steps: Pick<TrailStep, "label" | "state">[] }) {
  const sentence = steps.map((s) => `${s.label}: ${stateText(s.state).label.toLocaleLowerCase("mn")}.`).join(" ");
  return (
    <div>
      <ol className="td-trail td-trail--compact" aria-hidden="true">
        {steps.map((step) => (
          <li key={step.label} className={`td-trail__step ${STEP_CLASS[step.state ?? "none"]}`}>
            <span className="td-trail__seg" />
          </li>
        ))}
      </ol>
      <p className="sr-only">{sentence}</p>
    </div>
  );
}

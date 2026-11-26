/**
 * A project page's way around itself, in two shapes from the same items:
 * a bar pinned to the top of the screen below 1024px, and a summary card
 * that stays beside the content from 1024px. Each step shows its one fact
 * when it has data, else its state in words; plain anchor links.
 */
import { CircleQuestionMark } from "lucide-react";
import type { ReactNode } from "react";
import { STATES } from "@/lib/states";
import { NO_INFO } from "@/lib/steps";
import { CARD } from "./card";
import type { TrailStep } from "./money-trail-stepper";

export type ProjectNavLink = { href: string; label: string; note?: ReactNode; download?: boolean };

const BAR_LINK =
  "inline-flex min-h-11 items-center whitespace-nowrap rounded-md px-3 text-[15px] leading-5 font-medium text-fg no-underline hover:bg-surface-muted";
const CARD_LINK =
  "rounded-[2px] font-semibold text-fg underline decoration-line-strong decoration-1 underline-offset-[3px] after:absolute after:inset-0 after:content-[''] hover:decoration-link hover:decoration-2";

/** Below 1024px: one scrollable row of links that stays at the top of the screen. */
export function ProjectNavBar({ steps, links }: { steps: TrailStep[]; links: ProjectNavLink[] }) {
  return (
    <nav
      aria-label="Энэ хуудсанд"
      className="sticky top-16 z-10 -mx-4 overflow-x-auto border-b border-line bg-bg px-1 sm:-mx-6 sm:px-3 lg:hidden"
    >
      <ul className="m-0 flex list-none p-0">
        {steps.map((step) => (
          <li key={step.anchor}>
            <a href={`#${step.anchor}`} className={BAR_LINK}>
              {step.label}
            </a>
          </li>
        ))}
        {links
          .filter((link) => !link.download)
          .map((link) => (
            <li key={link.href}>
              <a href={link.href} className={BAR_LINK}>
                {link.label}
              </a>
            </li>
          ))}
      </ul>
    </nav>
  );
}

/** From 1024px: the same links as a card that stays in view, with each step's fact or state. */
export function ProjectNavCard({ steps, links }: { steps: TrailStep[]; links: ProjectNavLink[] }) {
  return (
    <nav aria-label="Энэ хуудсанд" className={`${CARD} sticky top-22 hidden gap-4 lg:grid lg:p-5`}>
      <h2 className="m-0 text-h4">Энэ хуудсанд</h2>
      <ol className="m-0 grid list-none gap-3 p-0">
        {steps.map((step, i) => {
          const { label, Icon } = step.state === null ? { label: NO_INFO.label, Icon: CircleQuestionMark } : STATES[step.state];
          return (
            <li key={step.anchor} className="relative grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2">
              <span className="text-small font-semibold text-fg-muted tabular-nums">{i + 1}</span>
              <span className="grid gap-0.5">
                <a href={`#${step.anchor}`} className={CARD_LINK}>
                  {step.label}
                </a>
                <span className="text-small text-fg-muted">
                  {step.state === "FOUND" && step.fact ? (
                    step.fact
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <Icon aria-hidden="true" size={14} className="flex-none" />
                      {label}
                    </span>
                  )}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      <ul className="m-0 grid list-none gap-3 border-t border-line p-0 pt-4">
        {links.map((link) => (
          <li key={link.href} className="relative grid gap-0.5">
            <a href={link.href} download={link.download} className={CARD_LINK}>
              {link.label}
            </a>
            {link.note ? <span className="text-small text-fg-muted">{link.note}</span> : null}
          </li>
        ))}
      </ul>
    </nav>
  );
}

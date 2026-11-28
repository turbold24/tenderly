/**
 * "Иргэний санал, гомдол": what readers have reported about this project and
 * the form to report something, then what the record says about official
 * complaints on its tenders.
 *
 * A reader's report (lib/reports) is stored as sent and never shown: once the
 * team has reviewed it, it adds one to the count of its issue, and that count
 * is all the page says. It is a reader's observation, not a finding.
 *
 * The official complaints are the ones lodged about a tender procedure (the
 * Complaint table): when it was filed, when and how it was decided, and the
 * document that says so. Who complained is never recorded. A tender whose
 * complaints register nobody checked says exactly that: an unchecked register
 * is not "no complaints".
 */
import type { ComplaintOutcome } from "@/generated/prisma/enums";
import type { ProjectPageData } from "@/lib/data/queries";
import { formatDate } from "@/lib/format";
import { COMPLAINTS, REPORTS } from "@/lib/labels";
import type { ReportCount } from "@/lib/reports/store";
import { Badge } from "./badge";
import { card } from "./card";
import { ReportForm, type ReportIssueOption } from "./report-form";
import { SourceLink } from "./source-list";

const OUTCOME: Record<ComplaintOutcome, string> = COMPLAINTS.outcome;

export function ProjectComplaints({ project, issues, reportCounts }: {
  project: ProjectPageData;
  /** The issues the form offers, in the order to offer them for this project. */
  issues: ReportIssueOption[];
  /** Reviewed reports per issue; empty when there are none. */
  reportCounts: ReportCount[];
}) {
  const tenders = project.tenders;
  return (
    <section aria-labelledby="complaints" className={card("grid gap-5")}>
      <h2 id="complaints" className="m-0 scroll-mt-4 text-h2">
        {COMPLAINTS.title}
      </h2>

      <div className="grid gap-3">
        <div className="grid gap-1">
          <h3 className="m-0 text-h4">{REPORTS.title}</h3>
          <p className="m-0 max-w-prose text-small text-fg-muted">{REPORTS.intro}</p>
        </div>
        <ReportForm projectId={project.id} issues={issues} />
      </div>

      {reportCounts.length > 0 ? (
        <div className="grid gap-2 border-t border-line pt-4">
          <h3 className="m-0 text-h4">{REPORTS.countsTitle}</h3>
          <ul className="m-0 grid list-none gap-1.5 p-0 text-small">
            {reportCounts.map((c) => (
              <li key={c.issue} className="flex items-baseline justify-between gap-4 rounded-md border border-line px-3 py-2">
                <span>{c.label}</span>
                <span className="font-semibold tabular-nums">{c.count}</span>
              </li>
            ))}
          </ul>
          <p className="m-0 max-w-prose text-small text-fg-muted">{REPORTS.countsNote}</p>
        </div>
      ) : null}

      <div className="grid gap-1 border-t border-line pt-4">
        <h3 className="m-0 text-h4">{COMPLAINTS.officialTitle}</h3>
        <p className="m-0 max-w-prose text-small text-fg-muted">{COMPLAINTS.intro}</p>
      </div>

      {tenders.length === 0 ? (
        <p className="m-0 text-small text-fg-muted">{COMPLAINTS.noTender}</p>
      ) : (
        <ul className="m-0 grid list-none gap-4 p-0">
          {tenders.map((t) => {
            // Complaints on record are shown whatever the search status says.
            const state = t.complaints.length > 0 ? "FOUND" : t.complaintSearchStatus === "FOUND" ? "SEARCHED_NOT_FOUND" : t.complaintSearchStatus;
            return (
              <li key={t.id} className="grid gap-3 border-t border-line pt-4 first:border-t-0 first:pt-0">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <h4 className="m-0 text-h4 break-all">
                    Тендер <a href="#tender" className="text-link">{t.tenderCode ?? t.id}</a>
                  </h4>
                  <Badge state={state} />
                </div>
                {t.complaints.length === 0 ? (
                  <p className="m-0 text-small text-fg-muted">
                    {state === "NOT_SEARCHED" ? COMPLAINTS.notSearched : COMPLAINTS.noneFound}
                  </p>
                ) : (
                  <ol className="m-0 grid list-none gap-2 p-0">
                    {t.complaints.map((c) => (
                      <li key={c.id} className="grid gap-x-4 gap-y-1 rounded-md border border-line p-3 text-small sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline">
                        <span>
                          <span className="font-semibold tabular-nums">{formatDate(c.filedAt)}</span>-нд гаргасан ·{" "}
                          {c.resolvedAt ? (
                            <>
                              <span className="tabular-nums">{formatDate(c.resolvedAt)}</span>-нд шийдвэрлэсэн: {OUTCOME[c.outcome]}
                            </>
                          ) : (
                            COMPLAINTS.open
                          )}
                        </span>
                        <SourceLink document={c.sourceDocument} page={c.sourcePage} />
                      </li>
                    ))}
                  </ol>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

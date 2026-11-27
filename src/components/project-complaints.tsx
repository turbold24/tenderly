/**
 * "Иргэний санал, гомдол": what the record says about complaints on this
 * project's tenders, and the one way a reader can send the team something.
 *
 * The complaints are the official ones lodged about a tender procedure
 * (the Complaint table): when it was filed, when and how it was decided, and
 * the document that says so. Who complained is never recorded. A tender whose
 * complaints register nobody checked says exactly that: an unchecked register
 * is not "no complaints".
 *
 * The site stores no comments of its own. A reader's remark goes through the
 * team's form (lib/submit.ts) and appears here only as a sourced record.
 */
import type { ComplaintOutcome } from "@/generated/prisma/enums";
import type { ProjectPageData } from "@/lib/data/queries";
import { formatDate } from "@/lib/format";
import { COMPLAINTS } from "@/lib/labels";
import { Badge } from "./badge";
import { card } from "./card";
import { Link } from "./link";
import { SourceLink } from "./source-list";

const OUTCOME: Record<ComplaintOutcome, string> = COMPLAINTS.outcome;

export function ProjectComplaints({ project, submitHref }: {
  project: ProjectPageData;
  /** The team's form, opened for this project; null when it is not configured. */
  submitHref: string | null;
}) {
  const tenders = project.tenders;
  return (
    <section aria-labelledby="complaints" className={card("grid gap-5")}>
      <div className="grid gap-1">
        <h2 id="complaints" className="m-0 scroll-mt-4 text-h2">
          {COMPLAINTS.title}
        </h2>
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
                  <h3 className="m-0 text-h4 break-all">
                    Тендер <a href="#tender" className="text-link">{t.tenderCode ?? t.id}</a>
                  </h3>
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

      <div className="grid gap-1 border-t border-line pt-4">
        <h3 className="m-0 text-h4">{COMPLAINTS.sendTitle}</h3>
        <p className="m-0 max-w-prose text-small text-fg-muted">{COMPLAINTS.sendText}</p>
        {submitHref ? (
          <p className="m-0 text-small">
            <Link href={submitHref} external block>
              {COMPLAINTS.send}
            </Link>
          </p>
        ) : null}
      </div>
    </section>
  );
}

/**
 * Sources: the inline "Эх сурвалж: <title>" link beside a fact, and the list
 * with publisher and retrieval date. External links open in a new tab and
 * say so.
 */
import { ChevronDown, FileText } from "lucide-react";
import type { SourceDocumentData } from "@/lib/data/queries";
import { formatDate } from "@/lib/format";
import { Link } from "./link";
import { CARD } from "./card";

/** "Эх сурвалж: [title]" (plus the page or row, when the data gives one). */
export function SourceLink({ document, page, label = "Эх сурвалж" }: {
  document: SourceDocumentData;
  page?: string | null;
  label?: string;
}) {
  return (
    <span>
      {label}:{" "}
      <Link href={document.url} external>
        {document.title}
      </Link>
      {page ? <span className="text-fg-muted"> · хуудас/мөр: {page}</span> : null}
    </span>
  );
}

function Documents({ id, documents, className }: { id: string; documents: SourceDocumentData[]; className?: string }) {
  return (
    <ul aria-labelledby={id} className={className}>
      {documents.map((d) => (
        <li key={d.id} className="grid grid-cols-[20px_minmax(0,1fr)] gap-3 border-t border-line py-3 first:border-t-0">
          <FileText aria-hidden="true" size={20} className="mt-0.5 text-fg-muted" />
          <div>
            <div className="text-[15px] leading-[22px] font-semibold break-words">
              <Link href={d.url} external>
                {d.title}
              </Link>
            </div>
            <p className="m-0 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-[18px] text-fg-muted">
              <span>{d.publisher}</span>
              <span>Татсан: {formatDate(d.retrievedAt)}</span>
              {d.archiveUrl ? (
                <Link href={d.archiveUrl} external>
                  Архивын хуулбар
                </Link>
              ) : null}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** A list of documents under its heading: title link, publisher, retrieval date. */
export function SourceList({ id, title, documents }: { id: string; title: string; documents: SourceDocumentData[] }) {
  return (
    <section aria-labelledby={id} className="grid gap-4">
      <h2 id={id} className="m-0 scroll-mt-4 text-h2">
        {title}
      </h2>
      <Documents id={id} documents={documents} className={`${CARD} m-0 grid list-none py-1 sm:py-2`} />
    </section>
  );
}

/** The same list folded under its heading and count, for a page that cites each document beside its fact. */
export function SourceFold({ id, title, documents }: { id: string; title: string; documents: SourceDocumentData[] }) {
  return (
    <details className={`${CARD} group scroll-mt-4 p-0 sm:p-0`}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 sm:px-6 [&::-webkit-details-marker]:hidden">
        <h2 id={id} className="m-0 text-h4">
          {title} ({documents.length})
        </h2>
        <ChevronDown aria-hidden="true" size={20} className="flex-none text-fg-muted group-open:rotate-180" />
      </summary>
      <Documents id={id} documents={documents} className="m-0 grid list-none border-t border-line px-4 py-1 sm:px-6" />
    </details>
  );
}

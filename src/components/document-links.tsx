/** The documents behind a signal, as links separated by semicolons; an id with no document is shown as it is. */
import type { SourceDocumentData } from "@/lib/data/queries";
import { Link } from "./link";

export function DocumentLinks({ ids, sources }: { ids: string[]; sources: Map<string, SourceDocumentData> }) {
  return ids.map((id, i) => {
    const doc = sources.get(id);
    return (
      <span key={id}>
        {i > 0 ? "; " : null}
        {doc ? (
          <Link href={doc.url} external>
            {doc.title}
          </Link>
        ) : (
          id
        )}
      </span>
    );
  });
}

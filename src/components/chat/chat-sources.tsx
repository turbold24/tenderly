/**
 * The records an answer was built from, as a box of link rows: pages of this
 * site and source documents. The list comes from the lookups the assistant
 * ran, so every link is one the database produced.
 */
import { ArrowUpRight, Building2, ExternalLink, FileText, LayoutList, Paperclip } from "lucide-react";
import NextLink from "next/link";
import type { ChatSource } from "@/lib/chat/protocol";
import { CHAT, NEW_TAB } from "@/lib/labels";

const KIND_ICON = { project: FileText, supplier: Building2, page: LayoutList, document: Paperclip } as const;

const ROW =
  "group flex min-h-11 w-full min-w-0 items-center gap-2.5 rounded-lg border border-line bg-surface p-2.5 text-fg no-underline hover:border-brand-border hover:bg-brand-soft";

export function ChatSources({ sources }: { sources: ChatSource[] }) {
  return (
    <section aria-label={CHAT.sourcesTitle} className="mt-1 grid min-w-0 gap-2 rounded-xl border border-line bg-surface-muted p-3">
      <p className="m-0 flex items-center gap-1.5 text-[11px] leading-4 font-semibold tracking-wider text-fg-muted uppercase">
        <FileText aria-hidden="true" size={14} className="text-link" />
        {CHAT.sourcesTitle}
        <span className="ml-auto tabular-nums">{sources.length}</span>
      </p>
      <ul className="m-0 grid min-w-0 list-none gap-1.5 p-0">
        {sources.map((source) => {
          const Icon = KIND_ICON[source.kind];
          const inner = (
            <>
              <span className="flex size-7 flex-none items-center justify-center rounded-lg bg-brand-soft text-link">
                <Icon aria-hidden="true" size={14} />
              </span>
              {/* Project names run long; two lines are enough to tell them apart. */}
              <span className="line-clamp-2 min-w-0 flex-1 text-caption font-semibold">{source.label}</span>
            </>
          );
          return (
            <li key={source.href} className="min-w-0">
              {source.kind === "document" ? (
                <a href={source.href} className={ROW} target="_blank" rel="noopener noreferrer">
                  {inner}
                  <ExternalLink aria-hidden="true" size={14} className="flex-none text-fg-muted group-hover:text-link" />
                  <span className="sr-only">{NEW_TAB}</span>
                </a>
              ) : (
                <NextLink href={source.href} className={ROW}>
                  {inner}
                  <ArrowUpRight aria-hidden="true" size={14} className="flex-none text-fg-muted group-hover:text-link" />
                </NextLink>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

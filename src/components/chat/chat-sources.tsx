/**
 * The records an answer was built from, as links: pages of this site and
 * source documents. The list comes from the lookups the assistant ran, so
 * every link is one the database produced.
 */
import { ExternalLink } from "lucide-react";
import NextLink from "next/link";
import type { ChatSource } from "@/lib/chat/protocol";
import { CHAT, NEW_TAB } from "@/lib/labels";
import { LINK_CLASS } from "../link";

export function ChatSources({ sources }: { sources: ChatSource[] }) {
  return (
    <div className="mt-1 flex flex-col gap-1 border-t border-line pt-2">
      <p className="m-0 text-caption text-fg-muted">{CHAT.sourcesTitle}</p>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {sources.map((source) => (
          // Project names run long; two lines are enough to tell them apart.
          <li key={source.href} className="line-clamp-2">
            {source.kind === "document" ? (
              <a href={source.href} className={LINK_CLASS} target="_blank" rel="noopener noreferrer">
                {source.label}
                <ExternalLink aria-hidden="true" size={14} className="ml-1 inline-block align-[-2px]" />
                <span className="sr-only">{NEW_TAB}</span>
              </a>
            ) : (
              <NextLink href={source.href} className={LINK_CLASS}>
                {source.label}
              </NextLink>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

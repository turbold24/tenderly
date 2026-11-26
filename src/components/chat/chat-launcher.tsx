"use client";

/**
 * The assistant: a button fixed to the corner of every page that opens a
 * panel where a reader asks about the data in plain words. The question, the
 * conversation so far and the current address go to POST /asuult, and the
 * answer streams back (lib/chat/protocol.ts).
 *
 * The conversation lives in this component only: it survives moving between
 * pages (the root layout keeps it mounted) and is gone on reload. Escape
 * closes the panel and returns focus to the button. From 640px the panel is a
 * card in the corner; below that it fills the screen.
 */
import { MessageCircle, RotateCcw, Send, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { CHAT_LIMITS, type ChatErrorCode, type ChatEvent, type ChatRole, type ChatSource, type ChatTurn } from "@/lib/chat/protocol";
import { cx } from "@/lib/cx";
import { CHAT } from "@/lib/labels";
import { Button } from "../button";
import { AnswerText } from "./chat-message";
import { ChatSources } from "./chat-sources";

type Entry = { id: number; role: ChatRole; text: string; sources?: ChatSource[]; error?: ChatErrorCode };

/** What goes back as history: answered exchanges only, oldest dropped first. */
function history(entries: Entry[]): ChatTurn[] {
  return entries
    .filter((e) => e.text !== "" && !e.error)
    .map((e) => ({ role: e.role, text: e.text.slice(0, CHAT_LIMITS.historyChars) }))
    .slice(-CHAT_LIMITS.historyMessages);
}

/** Reads the newline-delimited events of a response as they arrive. */
async function readEvents(response: Response, onEvent: (event: ChatEvent) => void) {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) if (line.trim() !== "") onEvent(JSON.parse(line) as ChatEvent);
    if (done) return;
  }
}

export function ChatLauncher() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [draft, setDraft] = useState("");
  /** Set while an answer is on its way: what the assistant is doing. */
  const [working, setWorking] = useState<string | null>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  const nextId = useRef(1);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      // The launcher is rendered again on the next paint.
      requestAnimationFrame(() => launcher.current?.focus());
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // Keep the newest text in view while it streams.
  useEffect(() => {
    if (open) end.current?.scrollIntoView({ block: "end" });
  }, [open, entries, working]);

  // Stop an answer still streaming when the page goes away.
  useEffect(() => () => request.current?.abort(), []);

  const patchLast = (patch: (entry: Entry) => Entry) =>
    setEntries((all) => all.map((e, i) => (i === all.length - 1 ? patch(e) : e)));

  async function ask(question: string) {
    const text = question.trim();
    if (text === "" || working !== null) return;
    const turns = [...history(entries), { role: "user" as const, text }];
    setEntries((all) => [
      ...all,
      { id: nextId.current++, role: "user", text },
      { id: nextId.current++, role: "assistant", text: "" },
    ]);
    setDraft("");
    setWorking(CHAT.working);

    const controller = new AbortController();
    request.current = controller;
    const fail = (code: ChatErrorCode) => patchLast((e) => ({ ...e, text: "", error: code }));
    try {
      const response = await fetch("/asuult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pathname, messages: turns }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        fail(response.status === 404 ? "unavailable" : "failed");
        return;
      }
      await readEvents(response, (event) => {
        if (event.type === "text") patchLast((e) => ({ ...e, text: e.text + event.text }));
        else if (event.type === "interim") patchLast((e) => ({ ...e, text: "" }));
        else if (event.type === "status") setWorking(event.label);
        else if (event.type === "sources") patchLast((e) => ({ ...e, sources: event.sources }));
        else if (event.type === "error") fail(event.code);
      });
    } catch {
      if (!controller.signal.aborted) fail("failed");
    } finally {
      if (request.current === controller) {
        request.current = null;
        setWorking(null);
      }
    }
  }

  function restart() {
    request.current?.abort();
    request.current = null;
    setWorking(null);
    setEntries([]);
    input.current?.focus();
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void ask(draft);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    void ask(draft);
  };

  const onProject = /^\/tusul\/[^/]+/.test(pathname);
  const examples = onProject ? [CHAT.projectExample, ...CHAT.examples.slice(1)] : CHAT.examples;
  const left = CHAT_LIMITS.questionChars - draft.length;

  if (!open) {
    return (
      <button
        ref={launcher}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="fixed right-4 bottom-4 z-50 inline-flex size-12 cursor-pointer items-center justify-center gap-2 rounded-full border border-brand bg-brand text-[15px] font-semibold text-on-brand shadow-md hover:border-brand-hover hover:bg-brand-hover sm:right-6 sm:bottom-6 sm:w-auto sm:px-4"
      >
        <MessageCircle aria-hidden="true" size={20} />
        {/* On a phone the round button alone, so it covers little of the page. */}
        <span className="sr-only sm:not-sr-only">{CHAT.open}</span>
      </button>
    );
  }

  return (
    <section
      role="dialog"
      aria-label={CHAT.title}
      className="fixed inset-0 z-50 flex flex-col bg-surface text-fg sm:inset-auto sm:right-6 sm:bottom-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[400px] sm:rounded-xl sm:border sm:border-line sm:shadow-md"
    >
      <header className="flex flex-none items-center justify-between gap-2 border-b border-line py-1 pr-1 pl-4">
        <h2 className="m-0 text-h4">{CHAT.title}</h2>
        <div className="flex items-center">
          {entries.length > 0 ? (
            <Button variant="ghost" iconOnly aria-label={CHAT.restart} title={CHAT.restart} onClick={restart}>
              <RotateCcw aria-hidden="true" size={18} />
            </Button>
          ) : null}
          <Button
            variant="ghost"
            iconOnly
            aria-label={CHAT.close}
            title={CHAT.close}
            onClick={() => {
              setOpen(false);
              // The launcher is rendered again on the next paint.
              requestAnimationFrame(() => launcher.current?.focus());
            }}
          >
            <X aria-hidden="true" size={20} />
          </Button>
        </div>
      </header>

      <div role="log" aria-label={CHAT.title} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 text-small">
        {entries.length === 0 ? (
          <div className="flex flex-col gap-3">
            <p className="m-0 text-fg-muted">{CHAT.intro}</p>
            <p className="m-0 text-caption text-fg-muted">{CHAT.examplesTitle}</p>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {examples.map((example) => (
                <li key={example}>
                  <button
                    type="button"
                    onClick={() => void ask(example)}
                    className="min-h-11 w-full cursor-pointer rounded-lg border border-line bg-surface px-3 py-2 text-left font-[inherit] text-small text-fg hover:bg-surface-muted"
                  >
                    {example}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {entries.map((entry, i) => {
          const waiting = working !== null && i === entries.length - 1 && entry.text === "";
          return (
            <div key={entry.id} className={cx("flex flex-col gap-1", entry.role === "user" && "items-end")}>
              <span className="text-caption text-fg-muted">{entry.role === "user" ? CHAT.you : CHAT.assistant}</span>
              {entry.role === "user" ? (
                <p className="m-0 max-w-[85%] rounded-lg bg-brand-soft px-3 py-2 whitespace-pre-wrap">{entry.text}</p>
              ) : entry.error ? (
                <p className="m-0 rounded-lg border border-dashed border-line-strong bg-surface-muted px-3 py-2 text-fg-muted">{CHAT.errors[entry.error]}</p>
              ) : waiting ? (
                <p className="m-0 text-fg-muted" aria-live="polite">
                  {working}…
                </p>
              ) : (
                <>
                  <AnswerText text={entry.text} />
                  {entry.sources && entry.sources.length > 0 ? <ChatSources sources={entry.sources} /> : null}
                </>
              )}
            </div>
          );
        })}
        <div ref={end} />
      </div>

      <form onSubmit={onSubmit} className="flex flex-none flex-col gap-2 border-t border-line px-4 pt-3 pb-3">
        <div className="flex items-end gap-2">
          <label htmlFor="chat-question" className="sr-only">
            {CHAT.inputLabel}
          </label>
          <textarea
            id="chat-question"
            ref={input}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            rows={2}
            maxLength={CHAT_LIMITS.questionChars}
            placeholder={CHAT.placeholder}
            className="box-border min-h-11 flex-1 resize-none rounded-lg border border-line-strong bg-surface px-3 py-2 font-[inherit] text-[15px] leading-5 text-fg placeholder:text-fg-muted"
          />
          <Button type="submit" variant="primary" iconOnly aria-label={CHAT.send} title={CHAT.send} disabled={working !== null || draft.trim() === ""}>
            <Send aria-hidden="true" size={18} />
          </Button>
        </div>
        <p className="m-0 flex justify-between gap-3 text-[12px] leading-4 text-fg-muted">
          <span>{CHAT.caution}</span>
          {left <= 100 ? <span className="flex-none tabular-nums">{left}</span> : null}
        </p>
      </form>
    </section>
  );
}

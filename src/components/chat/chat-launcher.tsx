"use client";

/**
 * The assistant: a round button fixed to the corner of every page that opens
 * a panel where a reader asks about the data in plain words. The question, the
 * conversation so far and the current address go to POST /asuult, and the
 * answer streams back (lib/chat/protocol.ts).
 *
 * The conversation lives in this component only: it survives moving between
 * pages (the root layout keeps it mounted) and is gone on reload. Escape
 * closes the panel and returns focus to the button. From 640px the panel is a
 * card above the button, which stays and turns into the close control; below
 * that the panel fills the screen and covers the button.
 *
 * Motion, where the reader allows it: the button pops in on load and grows
 * under the pointer, its icon turns into a chevron, and the panel grows out
 * of the button's corner. The panel stays mounted while closed (hidden and
 * inert) so it can also shrink back.
 *
 * The look follows the redesign: the monogram on an ink tile for the
 * assistant, the reader's question in a brand bubble, the records an answer
 * used in a box of link rows, and one bordered box for the input.
 */
import { ArrowUp, ArrowUpRight, Building2, Check, ChevronDown, Copy, FileQuestion, FileText, MessageCircle, RotateCcw, TrendingUp, X } from "lucide-react";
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

  const close = () => {
    setOpen(false);
    // On a phone the launcher is shown again on the next paint.
    requestAnimationFrame(() => launcher.current?.focus());
  };

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // Keep the newest text in view while it streams; the empty panel stays at its top.
  useEffect(() => {
    if (open && entries.length > 0) end.current?.scrollIntoView({ block: "end" });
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

  return (
    <>
    <section
      role="dialog"
      aria-label={CHAT.title}
      inert={!open}
      className={cx(
        "fixed inset-0 z-50 flex origin-bottom-right flex-col overflow-hidden bg-bg text-fg sm:inset-auto sm:right-6 sm:bottom-[5.75rem] sm:h-[min(43rem,calc(100dvh-7.25rem))] sm:w-[27rem] sm:rounded-2xl sm:border sm:border-line",
        "motion-safe:duration-250 motion-safe:ease-[cubic-bezier(0.2,1.2,0.4,1)]",
        // Visibility waits for the fade only on the way out: on the way in the panel must be visible at once, to take focus.
        open ? "motion-safe:transition-[opacity,scale]" : "invisible scale-75 opacity-0 motion-safe:transition-[opacity,scale,visibility]",
        FLOAT_SHADOW,
      )}
    >
      <header className="flex flex-none items-center gap-3 border-b border-line bg-surface py-2 pr-1 pl-4">
        <AssistantMark />
        <div className="grid min-w-0 flex-1 gap-0.5">
          <div className="flex items-center gap-2">
            <h2 className="m-0 truncate text-small font-bold">{CHAT.title}</h2>
            <span className="rounded-full border border-line px-1.5 py-0.5 text-[10px] leading-3 font-semibold tracking-wider text-fg-muted uppercase">
              {CHAT.trial}
            </span>
          </div>
          <p className="m-0 flex items-center gap-1.5 text-[12px] leading-4 text-fg-muted">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-brand" />
            {CHAT.subtitle}
          </p>
        </div>
        <div className="flex flex-none items-center">
          <Button variant="plain" iconOnly aria-label={CHAT.restart} title={CHAT.restart} onClick={restart} disabled={entries.length === 0} className="text-fg-muted enabled:hover:bg-surface-muted enabled:hover:text-fg disabled:border-transparent disabled:bg-transparent disabled:opacity-40">
            <RotateCcw aria-hidden="true" size={20} />
          </Button>
          <Button variant="plain" iconOnly aria-label={CHAT.close} title={CHAT.close} onClick={close} className="text-fg-muted enabled:hover:bg-surface-muted enabled:hover:text-fg">
            <X aria-hidden="true" size={22} />
          </Button>
        </div>
      </header>

      <div role="log" aria-label={CHAT.title} className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4 text-small sm:p-5">
        {entries.length === 0 ? (
          <div className="flex flex-col pt-2">
            <div className="flex flex-col items-center gap-2 text-center">
              <AssistantMark large />
              <p className="m-0 mt-3 text-caption font-semibold tracking-[0.14em] text-link uppercase">{CHAT.eyebrow}</p>
              <h3 className="m-0 text-h3">{CHAT.heading}</h3>
              <p className="m-0 max-w-[34ch] text-fg-muted">{CHAT.intro}</p>
            </div>
            <ul aria-label={CHAT.examplesTitle} className="m-0 mt-6 flex list-none flex-col gap-2 p-0">
              {examples.map((example, i) => {
                const Icon = onProject && i === 0 ? FileText : (EXAMPLE_ICONS[i] ?? FileText);
                return (
                  <li key={example}>
                    <button
                      type="button"
                      onClick={() => void ask(example)}
                      className="group flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-left font-[inherit] text-small font-medium text-fg shadow-card hover:border-brand-border hover:bg-brand-soft"
                    >
                      <Icon aria-hidden="true" size={16} className="flex-none text-link" />
                      <span className="flex-1">{example}</span>
                      <ArrowUpRight aria-hidden="true" size={16} className="flex-none text-fg-muted group-hover:text-link" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {entries.map((entry, i) => {
          const waiting = working !== null && i === entries.length - 1 && entry.text === "";
          const streaming = working !== null && i === entries.length - 1;
          if (entry.role === "user") {
            return (
              <div key={entry.id} className="flex flex-col items-end">
                <span className="sr-only">{CHAT.you}</span>
                <p className="m-0 max-w-[88%] rounded-2xl rounded-br-md bg-brand px-4 py-3 whitespace-pre-wrap text-on-brand shadow-card">{entry.text}</p>
              </div>
            );
          }
          return (
            <div key={entry.id} className="flex gap-2.5">
              <AssistantMark />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <span className="flex h-9 items-center text-caption font-semibold">{CHAT.assistant}</span>
                {entry.error ? (
                  <p className="m-0 rounded-lg border border-dashed border-line-strong bg-surface-muted px-3 py-2 text-fg-muted">{CHAT.errors[entry.error]}</p>
                ) : waiting ? (
                  <p className="m-0 text-fg-muted" aria-live="polite">
                    {working}…
                  </p>
                ) : (
                  <>
                    <AnswerText text={entry.text} />
                    {entry.sources && entry.sources.length > 0 ? <ChatSources sources={entry.sources} /> : null}
                    {streaming ? null : <CopyAnswer text={entry.text} />}
                  </>
                )}
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>

      <form onSubmit={onSubmit} className="flex flex-none flex-col gap-2 border-t border-line bg-surface p-3">
        <div className="rounded-xl border border-line-strong bg-bg focus-within:border-brand">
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
            className="box-border block min-h-[4.5rem] w-full resize-none rounded-xl border-0 bg-transparent px-3.5 py-3 font-[inherit] text-[15px] leading-6 text-fg placeholder:text-fg-muted focus-visible:outline-none"
          />
          <div className="flex items-center justify-between gap-3 px-3 pb-2.5">
            <span className="text-[12px] leading-4 text-fg-muted">
              <kbd className="font-[inherit] font-medium text-fg">Enter</kbd> — {CHAT.enterHint}
              {left <= 100 ? <span className="ml-3 tabular-nums">{left}</span> : null}
            </span>
            <button
              type="submit"
              aria-label={CHAT.send}
              title={CHAT.send}
              disabled={working !== null || draft.trim() === ""}
              className="relative inline-flex size-9 flex-none cursor-pointer items-center justify-center rounded-lg border-0 bg-brand text-on-brand after:absolute after:-inset-1 after:content-[''] enabled:hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-fg-muted"
            >
              <ArrowUp aria-hidden="true" size={16} />
            </button>
          </div>
        </div>
        <p className="m-0 text-center text-[12px] leading-4 text-fg-muted">{CHAT.caution}</p>
      </form>
    </section>
    <button
      ref={launcher}
      type="button"
      onClick={open ? close : () => setOpen(true)}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={open ? CHAT.close : CHAT.open}
      title={open ? CHAT.close : CHAT.open}
      className={cx(
        "td-launcher-in fixed right-4 bottom-4 z-50 size-12 cursor-pointer rounded-full border-0 bg-brand text-on-brand hover:bg-brand-hover sm:right-6 sm:bottom-6 sm:size-14",
        "motion-safe:transition-[scale,background-color] motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.2,1.6,0.4,1)] motion-safe:hover:scale-110 motion-safe:active:scale-90",
        // On a phone the open panel fills the screen; its header closes it.
        open && "max-sm:hidden",
        FLOAT_SHADOW,
      )}
    >
      <span aria-hidden="true" className={cx(LAUNCHER_ICON, open && "scale-30 rotate-60 opacity-0")}>
        <MessageCircle size={24} />
      </span>
      <span aria-hidden="true" className={cx(LAUNCHER_ICON, !open && "scale-30 -rotate-60 opacity-0")}>
        <ChevronDown size={26} />
      </span>
    </button>
    </>
  );
}

/** The launcher's two icons sit on top of each other; one turns into the other. */
const LAUNCHER_ICON = "absolute inset-0 flex items-center justify-center motion-safe:transition-[opacity,rotate,scale] motion-safe:duration-200";

/** Soft and wide: the launcher and the panel float above the page. */
const FLOAT_SHADOW = "shadow-[0_24px_70px_-24px_rgba(14,21,22,0.28),0_4px_16px_-8px_rgba(14,21,22,0.1)]";

/** One per example question, in CHAT.examples order. */
const EXAMPLE_ICONS = [TrendingUp, FileQuestion, Building2];

/**
 * The assistant's face: the "T." monogram on an ink tile, as
 * design/tenderly/logo/tenderly-monogram-on-dark.svg draws it.
 */
function AssistantMark({ large = false }: { large?: boolean }) {
  return (
    <span aria-hidden="true" className={cx("flex flex-none items-center justify-center bg-ink", large ? "size-11 rounded-xl" : "size-9 rounded-lg")}>
      <svg viewBox="0 0 32 32" className={large ? "size-8" : "size-6"}>
        <path d="M6 6h16v4h-6v16h-4V10H6z" fill="#F2F5F5" />
        <path d="M22 22h4v4h-4z" fill="#5CC6D0" />
      </svg>
    </span>
  );
}

/** Copies an answer's text; says so for a moment. Hidden where the clipboard is not available. */
function CopyAnswer({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };
  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={CHAT.copy}
      title={copied ? CHAT.copied : CHAT.copy}
      className="relative -ml-2 inline-flex size-8 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-fg-muted after:absolute after:-inset-1.5 after:content-[''] hover:bg-surface-muted hover:text-fg"
    >
      {copied ? <Check aria-hidden="true" size={14} className="text-link" /> : <Copy aria-hidden="true" size={14} />}
      <span role="status" className="sr-only">
        {copied ? CHAT.copied : ""}
      </span>
    </button>
  );
}

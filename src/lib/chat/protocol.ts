/**
 * What the assistant panel and POST /asuult exchange. No Node-only or
 * validation imports, so the browser can load it. The request is validated
 * on the server (request.ts).
 *
 * The response is newline-delimited JSON, one ChatEvent per line.
 */

export const CHAT_LIMITS = {
  /** Longest question a reader can send. */
  questionChars: 500,
  /** Earlier messages sent along with a new question (oldest dropped first). */
  historyMessages: 12,
  /** An earlier answer is cut to this length when sent back as history. */
  historyChars: 4000,
  /** Links shown under one answer. */
  sources: 8,
} as const;

export type ChatRole = "user" | "assistant";
export type ChatTurn = { role: ChatRole; text: string };
export type ChatRequest = { pathname: string; messages: ChatTurn[] };

/**
 * A record an answer was built from: a page of this site, or a source
 * document. Always produced by a tool from database rows, never by the model.
 */
export type ChatSource = { kind: "project" | "supplier" | "page" | "document"; label: string; href: string };

export type ChatErrorCode = "busy" | "unavailable" | "declined" | "failed";

export type ChatEvent =
  | { type: "text"; text: string }
  /** A lookup started; `label` says which, in Mongolian. */
  | { type: "status"; label: string }
  /** The text so far was a remark before a lookup; the answer starts over. */
  | { type: "interim" }
  | { type: "sources"; sources: ChatSource[] }
  | { type: "error"; code: ChatErrorCode }
  | { type: "done" };

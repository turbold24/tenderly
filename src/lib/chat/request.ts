/**
 * Validation of a POST /asuult body, and what the page a reader is on tells
 * the assistant: the district scope and the project or supplier in view.
 */
import { z } from "zod";
import { type District, districtFromPath } from "@/lib/districts";
import { CHAT_LIMITS, type ChatRequest, type ChatTurn } from "./protocol";

const turn = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().trim().min(1).max(CHAT_LIMITS.historyChars),
});

const schema = z.object({
  pathname: z.string().max(200).startsWith("/"),
  // One more than the history: the new question itself.
  messages: z.array(turn).min(1).max(CHAT_LIMITS.historyMessages + 1),
});

/** The request, or null when it is not one the panel could have sent. */
export function parseChatRequest(body: unknown): ChatRequest | null {
  const parsed = schema.safeParse(body);
  if (!parsed.success) return null;
  const { pathname, messages } = parsed.data;
  const question = messages.at(-1);
  if (question?.role !== "user" || question.text.length > CHAT_LIMITS.questionChars) return null;
  return { pathname, messages: fromFirstQuestion(messages) };
}

/** A conversation sent to the model starts with a reader's message. */
function fromFirstQuestion(messages: ChatTurn[]): ChatTurn[] {
  const first = messages.findIndex((m) => m.role === "user");
  return messages.slice(first);
}

export type PageContext = { district?: District; projectSlug?: string; supplierSlug?: string };

/** Slugs are lower-case project IDs or supplier keys: letters, digits, hyphens. */
const SLUG = /^[\p{L}\p{N}-]{1,80}$/u;

export function pageContext(pathname: string): PageContext {
  const segment = (prefix: string) => {
    const raw = new RegExp(`^/${prefix}/([^/]+)`).exec(pathname)?.[1];
    if (!raw) return undefined;
    let slug = raw;
    try {
      slug = decodeURIComponent(raw);
    } catch {
      return undefined;
    }
    return SLUG.test(slug) ? slug : undefined;
  };
  return { district: districtFromPath(pathname), projectSlug: segment("tusul"), supplierSlug: segment("niiluulegch") };
}

/**
 * The Anthropic client the assistant uses. With no ANTHROPIC_API_KEY the
 * assistant is off: the panel is not rendered and POST /asuult answers 404,
 * the same way articles are off without SANITY_PROJECT_ID.
 */
import Anthropic from "@anthropic-ai/sdk";

/** The cheapest current model; the tools do the counting, the model words the result. */
const DEFAULT_MODEL = "claude-haiku-5-5";

export function chatEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

export function chatModel(): string {
  return process.env.CHAT_MODEL?.trim() || DEFAULT_MODEL;
}

const globalForChat = globalThis as unknown as { anthropic?: Anthropic };

export function getAnthropic(): Anthropic | null {
  if (!chatEnabled()) return null;
  globalForChat.anthropic ??= new Anthropic();
  return globalForChat.anthropic;
}

/**
 * POST /asuult — the assistant. Takes the conversation so far and the page
 * the reader is on, lets the model look the answer up through the read-only
 * tools (lib/chat/tools.ts), and streams it back as newline-delimited JSON
 * (lib/chat/protocol.ts).
 *
 * Stateless: the browser holds the conversation and nothing about it is
 * stored here. Off (404) when no ANTHROPIC_API_KEY is set.
 */
import Anthropic from "@anthropic-ai/sdk";
import { chatModel, getAnthropic } from "@/lib/chat/client";
import { SYSTEM_PROMPT, requestContext } from "@/lib/chat/prompt";
import { CHAT_LIMITS, type ChatErrorCode, type ChatEvent, type ChatSource } from "@/lib/chat/protocol";
import { pageContext, parseChatRequest } from "@/lib/chat/request";
import { chatTools } from "@/lib/chat/tools";
import { getLatestImportRun } from "@/lib/data/queries";
import { formatDate } from "@/lib/format";

// Reads the database on every request, like the pages (see the root layout).
export const dynamic = "force-dynamic";

/** Requests to the model for one question: lookups, then the answer. */
const MAX_ITERATIONS = 6;
/** Room for the model's thinking and a short answer, per request to the model. */
const MAX_TOKENS = 4000;

export async function POST(request: Request) {
  const client = getAnthropic();
  if (!client) return Response.json({ error: "Туслах идэвхгүй байна" }, { status: 404 });

  const chat = parseChatRequest(await request.json().catch(() => null));
  if (!chat) return Response.json({ error: "Хүсэлт буруу байна" }, { status: 400 });

  const asOf = formatDate((await getLatestImportRun())?.asOfDate);
  const context = requestContext(asOf, pageContext(chat.pathname));
  const messages = chat.messages.map((m, i) => ({
    role: m.role,
    // The context rides with the newest question, after everything that repeats between requests.
    content: i === chat.messages.length - 1 ? `${m.text}\n\n${context}` : m.text,
  }));

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (event: ChatEvent) => {
        if (!closed) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      const sources = new Map<string, ChatSource>();
      const usage = { input: 0, output: 0, cacheRead: 0, requests: 0 };
      let failure: ChatErrorCode | null = null;
      let answered = false;

      try {
        const runner = client.beta.messages.toolRunner(
          {
            model: chatModel(),
            max_tokens: MAX_TOKENS,
            max_iterations: MAX_ITERATIONS,
            stream: true,
            // Each request carries the whole conversation; nothing is kept on Anthropic's side between them.
            thread: false,
            output_config: { effort: "medium" },
            system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
            tools: chatTools({
              onStatus: (label) => send({ type: "status", label }),
              onSources: (found) => {
                for (const s of found) if (!sources.has(s.href)) sources.set(s.href, s);
              },
            }),
            messages,
          },
          // The reader closing the panel or leaving the page stops the spend.
          { signal: request.signal },
        );

        for await (const turn of runner) {
          let wrote = false;
          for await (const event of turn) {
            if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
              send({ type: "text", text: event.delta.text });
              wrote = true;
            }
          }
          const message = await turn.finalMessage();
          usage.requests += 1;
          usage.input += message.usage.input_tokens;
          usage.output += message.usage.output_tokens;
          usage.cacheRead += message.usage.cache_read_input_tokens ?? 0;

          if (message.stop_reason === "refusal") {
            failure = "declined";
            break;
          }
          const looksUp = message.content.some((block) => block.type === "tool_use");
          if (looksUp && message.stop_reason === "max_tokens") {
            // A lookup cut off mid-input must not run.
            failure = "failed";
            break;
          }
          if (looksUp) {
            // Anything said before a lookup is not the answer.
            if (wrote) send({ type: "interim" });
          } else {
            answered = wrote;
          }
        }
        // Out of lookups before an answer was written.
        if (!failure && !answered) failure = "failed";
      } catch (error) {
        if (request.signal.aborted) {
          closed = true;
        } else {
          failure = errorCode(error);
          console.error("chat request failed:", error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error);
        }
      }

      // Token counts only: what was asked is not logged.
      console.info(`chat: ${usage.requests} requests, ${usage.input} in (${usage.cacheRead} cached), ${usage.output} out`);
      if (failure) send({ type: "error", code: failure });
      else send({ type: "sources", sources: [...sources.values()].slice(0, CHAT_LIMITS.sources) });
      send({ type: "done" });
      if (!closed) controller.close();
    },
  });

  return new Response(body, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}

function errorCode(error: unknown): ChatErrorCode {
  if (error instanceof Anthropic.RateLimitError) return "busy";
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return "unavailable";
  // 529 overloaded and other server-side trouble pass; a 400 is ours, or the spend limit.
  if (error instanceof Anthropic.APIError && typeof error.status === "number") return error.status >= 500 ? "busy" : "unavailable";
  return "failed";
}

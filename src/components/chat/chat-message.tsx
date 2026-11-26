/**
 * An answer's text. The assistant writes plain text: paragraphs, and lines
 * starting with "- " (or "1.") for a list. Nothing in it is treated as HTML
 * or as a link; the links under an answer come from the lookups
 * (ChatSource), never from this text.
 */
type Block = { kind: "p"; text: string } | { kind: "ul" | "ol"; items: string[] };

const BULLET = /^\s*[-•*]\s+/;
const NUMBER = /^\s*\d+[.)]\s+/;

/** Markdown marks a model may still write, taken off so they are not shown raw. */
const clean = (line: string) => line.replace(/\*\*|__/g, "").replace(/^\s*#{1,6}\s+/, "").trim();

export function answerBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of text.split("\n")) {
    const kind = BULLET.test(raw) ? "ul" : NUMBER.test(raw) ? "ol" : "p";
    const line = clean(raw.replace(kind === "ul" ? BULLET : kind === "ol" ? NUMBER : /^/, ""));
    if (line === "") continue;
    const last = blocks.at(-1);
    if (kind !== "p" && last?.kind === kind) last.items.push(line);
    else blocks.push(kind === "p" ? { kind, text: line } : { kind, items: [line] });
  }
  return blocks;
}

export function AnswerText({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-2">
      {answerBlocks(text).map((block, i) =>
        block.kind === "p" ? (
          <p key={i} className="m-0">
            {block.text}
          </p>
        ) : block.kind === "ul" ? (
          <ul key={i} className="m-0 flex list-disc flex-col gap-1 pl-5">
            {block.items.map((item, n) => (
              <li key={n}>{item}</li>
            ))}
          </ul>
        ) : (
          <ol key={i} className="m-0 flex list-decimal flex-col gap-1 pl-5">
            {block.items.map((item, n) => (
              <li key={n}>{item}</li>
            ))}
          </ol>
        ),
      )}
    </div>
  );
}

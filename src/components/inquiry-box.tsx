"use client";

/**
 * "Энэ талаар лавлах": the request-for-information text for one fired
 * signal, in a disclosure, with a copy button. Nothing is sent anywhere; the
 * reader copies the text and sends it themselves. The page address is added
 * in the browser, so the server never needs to know its own origin.
 */
import { Check, Copy } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "./button";

export function InquiryBox({ text }: { text: string }) {
  const id = useId();
  const [full, setFull] = useState(text);
  const area = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");

  useEffect(() => {
    setFull(`${text}\n\nTenderly дээрх хуудас: ${window.location.href}`);
  }, [text]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(full);
      setCopied("done");
    } catch {
      // No clipboard permission (an embedded or non-secure page): select the
      // text and use the older command; if that fails too, it stays selected.
      area.current?.select();
      setCopied(document.execCommand("copy") ? "done" : "failed");
    }
  }

  return (
    <details className="group rounded-md border border-line-strong">
      <summary className="flex min-h-11 cursor-pointer list-none items-center px-3 text-[15px] leading-5 font-semibold text-link underline decoration-1 underline-offset-[3px] hover:decoration-2 [&::-webkit-details-marker]:hidden">
        Энэ талаар лавлах
      </summary>
      <div className="grid gap-3 border-t border-line p-3">
        <p className="m-0 text-small text-fg-muted">
          Мэдээлэл хүсэх бичгийн загвар. Хуулж аваад хүлээн авагч болон өөрийн нэрийг бөглөн илгээнэ үү. Tenderly энэ бичгийг
          хэн рүү ч илгээхгүй.
        </p>
        <label htmlFor={id} className="sr-only">
          Мэдээлэл хүсэх бичгийн эх
        </label>
        <textarea
          id={id}
          ref={area}
          readOnly
          rows={12}
          value={full}
          className="box-border w-full resize-y rounded-md border border-line bg-surface-muted p-3 font-[inherit] text-small text-fg"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={copy}>
            {copied === "done" ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}
            Бичгийг хуулах
          </Button>
          <span role="status" className="text-small text-fg-muted">
            {copied === "done" ? "Хууллаа." : copied === "failed" ? "Хуулж чадсангүй. Бичиг сонгогдсон тул гараар хуулна уу." : ""}
          </span>
        </div>
      </div>
    </details>
  );
}

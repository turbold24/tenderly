"use client";

/**
 * "Хуваалцах" and "Facebook" for a page worth passing on, as items for the
 * caller's own row of buttons. The first opens
 * the device's own share sheet and, where there is none, copies the link.
 * The second is a plain link to Facebook's share dialog: no Facebook script
 * runs here, so nothing is sent until the reader clicks. The address is read
 * in the browser, so the server never needs to know its own origin.
 */
import { Check, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, buttonLinkClass } from "./button";

/** The page itself, without the query or the place scrolled to. */
function pageUrl() {
  return window.location.origin + window.location.pathname;
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // No clipboard permission (an embedded or non-secure page): the older command.
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const done = document.execCommand("copy");
    area.remove();
    return done;
  }
}

export function ShareButtons({ title, text }: { title: string; text: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");

  useEffect(() => {
    setUrl(pageUrl());
  }, []);

  // The confirmation goes away by itself, so a second click is answered again.
  useEffect(() => {
    if (copied === "idle") return;
    const timer = setTimeout(() => setCopied("idle"), 4000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function share() {
    const link = pageUrl();
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url: link });
        return;
      } catch (error) {
        // Closing the sheet is an answer, not a failure.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    setCopied((await copyText(link)) ? "done" : "failed");
  }

  return (
    <>
      <Button onClick={share}>
        {copied === "done" ? <Check aria-hidden="true" size={16} /> : <Share2 aria-hidden="true" size={16} />}
        Хуваалцах
      </Button>
      <a
        href={url ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}` : undefined}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonLinkClass("secondary")}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" width={16} height={16} fill="currentColor" className="flex-none">
          <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.3 0-3.9 1.4-3.9 4v2.2H8v3h2.5V21h3z" />
        </svg>
        Facebook
        <span className="sr-only"> дээр хуваалцах (шинэ цонхонд нээгдэнэ)</span>
      </a>
      {/* Last in the row, whatever follows these buttons: empty, it takes no room. */}
      <span role="status" className="order-last text-small text-fg-muted">
        {copied === "done" ? "Холбоос хуулагдлаа." : copied === "failed" ? "Холбоосыг хуулж чадсангүй. Хаягийн мөрөөс хуулна уу." : ""}
      </span>
    </>
  );
}

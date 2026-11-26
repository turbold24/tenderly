"use client";

import { type RefObject, useEffect, useRef } from "react";

/**
 * While `open`, calls `onDismiss` on Escape (byKey: true, so the caller can
 * return focus to its button) and on a press outside every given element.
 */
export function useDismiss(open: boolean, onDismiss: (byKey: boolean) => void, ...inside: RefObject<HTMLElement | null>[]) {
  const latest = useRef({ onDismiss, inside });
  latest.current = { onDismiss, inside };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") latest.current.onDismiss(true);
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!latest.current.inside.some((ref) => ref.current?.contains(target))) latest.current.onDismiss(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);
}

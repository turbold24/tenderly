"use client";

/**
 * In-page tabs: a row of tab buttons and one panel shown at a time. Left and
 * right arrows, Home and End move between the tabs and select as they go;
 * only the selected tab is in the Tab order. Every panel is rendered, the
 * others hidden, so the content can come from a server component.
 *
 * `segmented` gives the row the segmented control's look. Otherwise the look
 * is the caller's: `listClassName` lays the row out, `tabClassName` styles a
 * tab (`aria-selected:` for the selected one; each tab is a `group`, so what
 * is inside can use `group-aria-selected:`).
 */
import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { SEGMENTED_ITEM, SEGMENTED_LIST } from "./segmented-control";

export type TabItem = { key: string; tab: ReactNode; panel: ReactNode };

export function Tabs({
  label,
  items,
  initial,
  segmented = false,
  before,
  headClassName,
  listClassName,
  tabClassName,
  panelClassName,
}: {
  /** Names the tab row for assistive technology. */
  label: string;
  items: TabItem[];
  /** The key selected at first; the first tab when left out. */
  initial?: string;
  /** The segmented control's box and items (components/segmented-control.tsx). */
  segmented?: boolean;
  /** Shown beside the tab row (a section heading); `headClassName` lays the two out. */
  before?: ReactNode;
  headClassName?: string;
  listClassName?: string;
  tabClassName?: string;
  panelClassName?: string;
}) {
  const id = useId();
  const [selected, setSelected] = useState(initial ?? items[0]?.key);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const last = items.length - 1;
    const next =
      e.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : e.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : -1;
    if (next === -1) return;
    e.preventDefault();
    setSelected(items[next]!.key);
    tabs.current[next]?.focus();
  };

  const list = (
    <div role="tablist" aria-label={label} className={cx(segmented && SEGMENTED_LIST, listClassName)}>
      {items.map((item, index) => (
        <button
          key={item.key}
          ref={(el) => {
            tabs.current[index] = el;
          }}
          type="button"
          role="tab"
          id={`${id}-tab-${item.key}`}
          aria-selected={item.key === selected}
          aria-controls={`${id}-panel-${item.key}`}
          tabIndex={item.key === selected ? 0 : -1}
          onClick={() => setSelected(item.key)}
          onKeyDown={(e) => onKeyDown(e, index)}
          className={cx("group min-h-11 cursor-pointer font-[inherit]", segmented && SEGMENTED_ITEM, tabClassName)}
        >
          {item.tab}
        </button>
      ))}
    </div>
  );

  return (
    <>
      {before === undefined ? (
        list
      ) : (
        <div className={headClassName}>
          {before}
          {list}
        </div>
      )}
      {items.map((item) => (
        <div
          key={item.key}
          role="tabpanel"
          id={`${id}-panel-${item.key}`}
          aria-labelledby={`${id}-tab-${item.key}`}
          hidden={item.key !== selected}
          className={panelClassName}
        >
          {item.panel}
        </div>
      ))}
    </>
  );
}

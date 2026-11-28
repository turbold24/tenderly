"use client";

/**
 * The scope the reader is in, at the end of the notice bar: the country (the
 * national home only), the whole city or one district, with a list to switch. Switching keeps the page (the supplier
 * list of one district → the supplier list of another) where that page
 * exists at both scopes. Aimags with projects follow the districts. The
 * districts with no projects yet have no pages, so they are named in one line
 * under the list, not as rows; an aimag without data is on the home map only.
 */
import { Check, ChevronDown, MapPin } from "lucide-react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { AIMAGS, DISTRICTS, type Unit, scopeLabel, switchScopePath, unitFromPath, unitLabel } from "@/lib/districts";
import { useDismiss } from "@/lib/use-dismiss";

const ROW_LINK = cx("flex min-h-11 items-center justify-between gap-3 rounded-md px-3 text-small font-medium text-fg no-underline hover:bg-surface-muted aria-[current]:bg-brand-soft aria-[current]:font-semibold aria-[current]:text-link");

const NATION = "Монгол улс";

export function DistrictSwitcher({ withData }: { /** Codes of the districts and aimags that have projects. */ withData: string[] }) {
  const pathname = usePathname();
  const current = unitFromPath(pathname);
  const national = pathname === "/";
  const [open, setOpen] = useState(false);
  // The query string, read when the menu opens: the server-rendered links must not depend on it.
  const [search, setSearch] = useState("");
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useDismiss(
    open,
    (byKey) => {
      setOpen(false);
      if (byKey) button.current?.focus();
    },
    button,
    panel,
  );

  const noData = DISTRICTS.filter((d) => !withData.includes(d.code));

  const aimags = AIMAGS.filter((a) => withData.includes(a.code));

  const row = (district: Unit | undefined, label: string) => {
    const isCurrent = !national && district?.code === current?.code;
    return (
      <NextLink href={switchScopePath(pathname, district, search)} className={ROW_LINK} aria-current={isCurrent ? "true" : undefined} onClick={() => setOpen(false)}>
        {label}
        {isCurrent && <Check aria-hidden="true" size={16} className="flex-none" />}
      </NextLink>
    );
  };

  return (
    <div className="sm:relative">
      <button
        ref={button}
        type="button"
        aria-label={`Хамрах хүрээ: ${national ? NATION : scopeLabel(current)}. Солих`}
        aria-expanded={open}
        aria-controls="scope-menu"
        onClick={() => {
          setSearch(window.location.search);
          setOpen((v) => !v);
        }}
        className="inline-flex min-h-11 flex-none cursor-pointer items-center gap-1.5 rounded-md border-0 bg-transparent px-2 font-[inherit] text-meta font-semibold md:min-h-9 text-fg hover:text-link"
      >
        <MapPin aria-hidden="true" size={14} className="flex-none text-link" />
        <span className="sm:hidden">{current?.short ?? (national ? "МУ" : "УБ")}</span>
        <span className="hidden max-w-36 truncate sm:inline">{current?.name ?? (national ? NATION : "Улаанбаатар")}</span>
        <ChevronDown aria-hidden="true" size={16} className={cx("flex-none text-fg-muted", open && "rotate-180")} />
      </button>
      <div
        ref={panel}
        id="scope-menu"
        hidden={!open}
        // Below 640px the panel spans the notice bar (the positioned ancestor); from 640px it hangs under the button.
        className="absolute inset-x-4 top-full z-(--z-dropdown) mt-1 max-h-[70vh] overflow-y-auto rounded-lg border border-line bg-surface p-1 shadow-md sm:inset-x-auto sm:right-0 sm:w-64"
      >
        <nav aria-label="Хамрах хүрээ">
          <ul className="m-0 grid list-none gap-0.5 p-0">
            <li>
              <NextLink href="/" className={ROW_LINK} aria-current={national ? "true" : undefined} onClick={() => setOpen(false)}>
                {NATION}
                {national && <Check aria-hidden="true" size={16} className="flex-none" />}
              </NextLink>
            </li>
            <li>{row(undefined, "Улаанбаатар хот")}</li>
            <li role="separator" className="my-1 border-t border-line" />
            {DISTRICTS.filter((d) => withData.includes(d.code)).map((d) => (
              <li key={d.code}>{row(d, unitLabel(d))}</li>
            ))}
            {aimags.length > 0 && <li role="separator" className="my-1 border-t border-line" />}
            {aimags.map((a) => (
              <li key={a.code}>{row(a, unitLabel(a))}</li>
            ))}
          </ul>
        </nav>
        {noData.length > 0 && (
          <p className="m-0 mt-1 border-t border-line px-3 pt-2 pb-1.5 text-caption text-fg-muted">
            <span className="font-semibold">Өгөгдөл ороогүй:</span> {noData.map((d) => d.name).join(", ")}
          </p>
        )}
      </div>
    </div>
  );
}

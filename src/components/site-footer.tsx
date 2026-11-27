/**
 * The dark footer: the data-status line (date and counts from the database),
 * the brand line, the site's pages, the trial notice and the signal
 * disclaimer. Only links to pages that exist.
 */
import { Info } from "lucide-react";
import NextLink from "next/link";
import { DISCLAIMER, NOTICE, TAGLINE } from "@/lib/labels";
import { CITY_PATH } from "@/lib/provinces";
import { DATA_PAGES } from "./data-tabs";
import { Logo } from "./logo";

const COLUMNS = [
  {
    title: "Товч тойм",
    items: [
      { href: "/", label: "Нүүр" },
      { href: CITY_PATH, label: "Улаанбаатар хот" },
      { href: "/tusul", label: "Төслүүд" },
      { href: "/gazriin-zurag", label: "Газрын зураг" },
      { href: "/niiluulegch", label: "Нийлүүлэгчид" },
      { href: "/posts", label: "Нийтлэл" },
    ],
  },
  { title: "Өгөгдөл", items: DATA_PAGES },
];

const FOOT_LINK = "inline-flex min-h-8 items-center rounded-sm text-small text-on-ink-muted no-underline hover:text-on-ink hover:underline";

export function SiteFooter({
  asOf,
  counts,
  year,
}: {
  asOf: string | null;
  counts: { projects: number; tenders: number; contracts: number };
  year: number;
}) {
  const stats = [
    { label: "төсөл", value: counts.projects },
    { label: "тендер", value: counts.tenders },
    { label: "гэрээ", value: counts.contracts },
  ];
  return (
    <footer className="mt-12 bg-ink text-on-ink">
      <div className="mx-auto max-w-page px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-ink-line py-4 text-caption font-normal">
          <p className="m-0 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span aria-hidden="true" className="size-2 flex-none rounded-full bg-brand-on-ink" />
            <span className="font-semibold">Өгөгдлийн төлөв</span>
            <span className="text-on-ink-muted">
              Өгөгдлийн огноо: <span className="font-medium text-on-ink tabular-nums">{asOf ?? "өгөгдөл оруулаагүй"}</span>
            </span>
          </p>
          <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-on-ink-muted">
            {stats.map((s) => (
              <li key={s.label}>
                <span className="font-semibold text-on-ink tabular-nums">{s.value}</span> {s.label}
              </li>
            ))}
          </ul>
        </div>

        <div className="grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr] lg:gap-12">
          <div className="grid max-w-[44ch] content-start gap-3 text-small text-on-ink-muted [&>p]:m-0">
            <Logo size="sm" label="Tenderly" onInk />
            <p>{TAGLINE}. Мэдээлэл бүр эх баримтынхаа холбоостой.</p>
            <p>Дохионы тухай: {DISCLAIMER}</p>
          </div>
          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="m-0 text-caption tracking-wider text-on-ink-muted uppercase">{col.title}</p>
              <ul className="m-0 mt-3 grid list-none gap-0.5 p-0">
                {col.items.map((item) => (
                  <li key={item.href}>
                    <NextLink href={item.href} className={FOOT_LINK}>
                      {item.label}
                    </NextLink>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-ink-line py-5 text-caption font-normal text-on-ink-muted">
          <span>© {year} Tenderly</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ink-line px-2.5 py-1 font-medium text-on-ink">
            <Info aria-hidden="true" size={12} /> {NOTICE.join(" ")}
          </span>
        </div>
      </div>
    </footer>
  );
}

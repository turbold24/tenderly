"use client";

/**
 * The project list with its khoroo filter. Filtering happens in the browser
 * so the page reads nothing request-specific (it stays compatible with
 * static generation). Every item is in the server-rendered HTML.
 */
import Link from "next/link";
import { useState } from "react";

export type ProjectListItem = {
  slug: string;
  id: string;
  name: string;
  fiscalYear: number;
  /** "" when the project has no admin unit. */
  khorooCode: string;
  khorooName: string;
  budgets: { label: string; amount: string; unverified: boolean }[];
  attentionCount: number;
  dataGapCount: number;
};

export type KhorooOption = { code: string; name: string; count: number };

export function ProjectList({ items, khoroos }: { items: ProjectListItem[]; khoroos: KhorooOption[] }) {
  const [khoroo, setKhoroo] = useState<string | null>(null);
  const shown = khoroo === null ? items : items.filter((p) => p.khorooCode === khoroo);
  return (
    <section aria-labelledby="projects" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="projects" className="text-lg font-semibold">
          Төслүүд <span className="text-sm font-normal text-stone-500">({shown.length})</span>
        </h2>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-stone-600">Хороо</span>
          <select
            className="rounded border border-stone-300 bg-white px-2 py-1.5 text-sm"
            value={khoroo ?? "*"}
            onChange={(e) => setKhoroo(e.target.value === "*" ? null : e.target.value)}
          >
            <option value="*">Бүх хороо ({items.length})</option>
            {khoroos.map((k) => (
              <option key={k.code || "unknown"} value={k.code}>
                {k.name} ({k.count})
              </option>
            ))}
          </select>
        </label>
      </div>
      <ul className="space-y-2">
        {shown.map((p) => (
          <li key={p.slug}>
            <Link
              href={`/tusul/${p.slug}`}
              className="block space-y-1 rounded-lg border border-stone-200 bg-white p-3 no-underline hover:border-stone-400"
            >
              <p className="font-medium leading-snug text-stone-900">{p.name}</p>
              <p className="text-xs text-stone-500">
                {p.id} · Хороо: {p.khorooName} · {p.fiscalYear} он
              </p>
              {p.budgets.map((b) => (
                <p key={b.label} className="text-sm text-stone-700">
                  {b.label}: <span className="font-medium tabular-nums text-stone-900">{b.amount}</span>
                  {b.unverified ? <span className="text-xs text-amber-900"> · баталгаажаагүй</span> : null}
                </p>
              ))}
              {p.attentionCount > 0 || p.dataGapCount > 0 ? (
                <p className="flex flex-wrap gap-1.5 pt-0.5 text-xs">
                  {p.attentionCount > 0 ? (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-950 ring-1 ring-inset ring-amber-300">
                      Анхаарал шаардсан: {p.attentionCount}
                    </span>
                  ) : null}
                  {p.dataGapCount > 0 ? (
                    <span className="rounded-full bg-stone-100 px-2 py-0.5 text-stone-700 ring-1 ring-inset ring-stone-300">
                      Мэдээлэл дутуу: {p.dataGapCount}
                    </span>
                  ) : null}
                </p>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

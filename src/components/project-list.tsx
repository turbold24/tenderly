"use client";

/**
 * The project index: search, three filters and one card per project.
 * Filtering happens in the browser, so the page reads nothing
 * request-specific; every project is in the server-rendered HTML.
 */
import NextLink from "next/link";
import { useState } from "react";
import type { SearchStatus, SignalCategory } from "@/generated/prisma/enums";
import { cx } from "@/lib/cx";
import { STEP_LABELS } from "@/lib/labels";
import { SEARCH_STATES, SIGNAL_CATEGORIES, STATES } from "@/lib/states";
import { STEPS } from "@/lib/steps";
import { Amount } from "./amount";
import { Badge, BadgeList } from "./badge";
import { SearchField, SelectField } from "./field";
import { CompactTrail } from "./money-trail-stepper";
import { CARD } from "./card";

export type ProjectListItem = {
  slug: string;
  id: string;
  name: string;
  fiscalYear: number;
  /** "" when the project has no admin unit. */
  khorooCode: string;
  khorooName: string;
  /** Төсөв, Тендер, Гэрээ, Санхүүжилтийн гүйцэтгэл; null: nothing recorded. */
  steps: (SearchStatus | null)[];
  /** Categories of the fired signals, in display order. */
  categories: SignalCategory[];
  /** One headline amount; amountMnt is a digit string (null: unknown). */
  headline: { label: string; amountMnt: string | null };
};

export type KhorooOption = { code: string; name: string };

const ALL = "*";

export function ProjectList({ items, khoroos }: { items: ProjectListItem[]; khoroos: KhorooOption[] }) {
  const [query, setQuery] = useState("");
  const [khoroo, setKhoroo] = useState(ALL);
  const [signal, setSignal] = useState(ALL);
  const [search, setSearch] = useState(ALL);

  const q = query.trim().toLocaleLowerCase("mn");
  const shown = items.filter(
    (p) =>
      (q === "" || p.name.toLocaleLowerCase("mn").includes(q) || p.id.toLocaleLowerCase("mn").includes(q)) &&
      (khoroo === ALL || p.khorooCode === khoroo) &&
      (signal === ALL || p.categories.includes(signal as SignalCategory)) &&
      (search === ALL || p.steps.includes(search as SearchStatus)),
  );

  return (
    <section aria-labelledby="projects" className="grid gap-4">
      <h2 id="projects" className="m-0 text-h2">
        Төслүүд
      </h2>
      <form
        role="search"
        aria-label="Төслийн хайлт ба шүүлтүүр"
        className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))] sm:items-end"
        onSubmit={(e) => e.preventDefault()}
      >
        <SearchField id="q" label="Төсөл хайх" placeholder="Төслийн нэрээр хайх" value={query} onChange={setQuery} />
        <SelectField
          id="khoroo"
          label="Хороо"
          value={khoroo}
          onChange={setKhoroo}
          options={[{ value: ALL, label: "Бүгд" }, ...khoroos.map((k) => ({ value: k.code, label: k.name }))]}
        />
        <SelectField
          id="signal"
          label="Дохио"
          value={signal}
          onChange={setSignal}
          options={[{ value: ALL, label: "Бүгд" }, ...SIGNAL_CATEGORIES.map((c) => ({ value: c, label: STATES[c].label }))]}
        />
        <SelectField
          id="search-status"
          label="Хайлтын төлөв"
          value={search}
          onChange={setSearch}
          options={[{ value: ALL, label: "Бүгд" }, ...SEARCH_STATES.map((s) => ({ value: s, label: STATES[s].label }))]}
        />
      </form>
      <p role="status" className="m-0 text-small text-fg-muted">
        {shown.length} төсөл
      </p>
      <ul className="m-0 grid list-none gap-3 p-0">
        {shown.map((p) => (
          <ProjectRow key={p.slug} project={p} />
        ))}
      </ul>
    </section>
  );
}

function ProjectRow({ project: p }: { project: ProjectListItem }) {
  return (
    <li className={cx(CARD, "relative grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-start sm:gap-x-6")}>
      <div className="grid gap-2">
        <h3 className="m-0 text-h4">
          <NextLink
            href={`/tusul/${p.slug}`}
            className="rounded-[2px] text-fg underline decoration-line-strong decoration-1 underline-offset-[3px] after:absolute after:inset-0 after:rounded-lg after:content-[''] hover:decoration-link hover:decoration-2"
          >
            {p.name}
          </NextLink>
        </h3>
        <p className="m-0 text-small text-fg-muted">
          {p.id} · Хороо: {p.khorooName} · {p.fiscalYear} он
        </p>
        {p.categories.length > 0 ? (
          <BadgeList>{p.categories.map((c) => <Badge key={c} state={c} />)}</BadgeList>
        ) : null}
      </div>
      <div className="grid gap-3 sm:justify-items-end">
        <CompactTrail steps={STEPS.map((s, i) => ({ label: STEP_LABELS[s.key], state: p.steps[i] ?? null }))} />
        <div className="grid text-right">
          <span className="text-[12px] leading-4 text-fg-muted">{p.headline.label}</span>
          <Amount value={p.headline.amountMnt === null ? null : BigInt(p.headline.amountMnt)} compact />
        </div>
      </div>
    </li>
  );
}

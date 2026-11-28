"use client";

/**
 * The project index: search, six filters, a sort order and one compact
 * row per project.
 * Filtering happens in the browser, so the page reads nothing
 * request-specific; every project is in the server-rendered HTML. A link
 * may preselect the step filter with `?alkham=<step key>`, the category
 * filter with `?angilal=<category key>`, the signal filter with
 * `?dokhio=<rule id>` and the sort order with `?erembe=<sort value>`.
 */
import NextLink from "next/link";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import type { SearchStatus, SignalCategory } from "@/generated/prisma/enums";
import { cx } from "@/lib/cx";
import { SIGNAL_PARAM } from "@/lib/data/signal-summary";
import { khorooLine } from "@/lib/khoroo-line";
import { STEP_LABELS, UNKNOWN_ADMIN_UNIT } from "@/lib/labels";
import { CATEGORY_LABELS, CATEGORY_PARAM, PROJECT_CATEGORIES, type ProjectCategory } from "@/lib/project-category";
import { RULE_TITLES } from "@/lib/signals/messages";
import { SEARCH_STATES, SIGNAL_CATEGORIES, STATES } from "@/lib/states";
import { SORT_PARAM, STEP_PARAM, STEPS } from "@/lib/steps";
import { Amount } from "./amount";
import { Badge, BadgeList } from "./badge";
import { SearchField, SelectField } from "./field";
import { PageHead, StatTile, StatTiles } from "./page-head";
import { CompactTrail } from "./money-trail-stepper";
import { card } from "./card";

export type KhorooOption = { code: string; name: string };

export type ProjectListItem = {
  slug: string;
  id: string;
  name: string;
  fiscalYear: number;
  /** The kind of work, read from the name (lib/project-category.ts). */
  category: ProjectCategory;
  /** `label` is the name with its kind ("Баянзүрх дүүрэг", "Архангай аймаг"). */
  district: { code: string; name: string; label: string; aimag: boolean };
  /** The project's khoroo(s); empty when none is known. */
  khoroos: KhorooOption[];
  /** True when the khoroos were read from the project's name, not recorded. */
  khorooFromName: boolean;
  /** Төсөв, Тендер, Гэрээ, Санхүүжилтийн гүйцэтгэл; null: nothing recorded. */
  steps: (SearchStatus | null)[];
  /** Categories of the fired signals, in display order. */
  categories: SignalCategory[];
  /** Rule ids of the fired signals. */
  rules: string[];
  /** One headline amount; amountMnt is a digit string (null: unknown). */
  headline: { label: string; amountMnt: string | null };
};

const ALL = "*";

const SORTS = [
  { value: "id", label: "Төслийн дугаараар" },
  { value: "amount-desc", label: "Өртөг ихээс бага" },
  { value: "amount-asc", label: "Өртөг багаас их" },
] as const;
type Sort = (typeof SORTS)[number]["value"];

/** Orders by the headline amount; a project with no known amount goes last either way. */
function byAmount(direction: 1 | -1) {
  return (a: ProjectListItem, b: ProjectListItem) => {
    const x = a.headline.amountMnt;
    const y = b.headline.amountMnt;
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    const [p, q] = [BigInt(x), BigInt(y)];
    return p === q ? 0 : p < q ? -direction : direction;
  };
}

export function ProjectList({
  items,
  khoroos,
  districts,
  scope,
  subUnit = "khoroo",
}: {
  items: ProjectListItem[];
  khoroos: KhorooOption[];
  /** What a unit's projects are filtered by: a district's khoroos, an aimag's soums. */
  subUnit?: "khoroo" | "soum";
  /** City-wide list only: the districts to filter by, in place of the khoroo filter. */
  districts?: { code: string; name: string; disabled: boolean }[];
  /** "Баянзүрх дүүрэг" or "Улаанбаатар хот", shown above the heading. */
  scope: string;
}) {
  const [query, setQuery] = useState("");
  const [khoroo, setKhoroo] = useState(ALL);
  const [district, setDistrict] = useState(ALL);
  const [signal, setSignal] = useState(ALL);
  const [rule, setRule] = useState(ALL);
  const [search, setSearch] = useState(ALL);
  const [step, setStep] = useState(ALL);
  const [category, setCategory] = useState(ALL);
  const [sort, setSort] = useState<Sort>("id");

  // Read after hydration, so the server-rendered list stays complete.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const wanted = params.get(STEP_PARAM);
    if (STEPS.some((s) => s.key === wanted)) setStep(wanted as string);
    const kind = params.get(CATEGORY_PARAM);
    if (PROJECT_CATEGORIES.some((c) => c.key === kind)) setCategory(kind as string);
    // A rule that fired on no project of this list is not a filter it offers.
    const fired = params.get(SIGNAL_PARAM);
    if (items.some((p) => p.rules.includes(fired ?? ""))) setRule(fired as string);
    const order = params.get(SORT_PARAM);
    if (SORTS.some((s) => s.value === order)) setSort(order as Sort);
  }, [items]);
  const stepIndex = STEPS.findIndex((s) => s.key === step);

  const q = query.trim().toLocaleLowerCase("mn");
  const filtered = items.filter(
    (p) =>
      (q === "" || p.name.toLocaleLowerCase("mn").includes(q) || p.id.toLocaleLowerCase("mn").includes(q)) &&
      (district === ALL || p.district.code === district) &&
      (khoroo === ALL || (khoroo === "" ? p.khoroos.length === 0 : p.khoroos.some((k) => k.code === khoroo))) &&
      (signal === ALL || p.categories.includes(signal as SignalCategory)) &&
      (rule === ALL || p.rules.includes(rule)) &&
      (category === ALL || p.category === category) &&
      (search === ALL || p.steps.includes(search as SearchStatus)) &&
      (stepIndex === -1 || p.steps[stepIndex] === "FOUND"),
  );
  // The items arrive in project-number order.
  const shown = sort === "id" ? filtered : [...filtered].sort(byAmount(sort === "amount-asc" ? 1 : -1));
  const active = q !== "" || [khoroo, district, signal, rule, search, step, category].some((v) => v !== ALL);
  const reset = () => {
    setQuery("");
    for (const set of [setKhoroo, setDistrict, setSignal, setRule, setSearch, setStep, setCategory]) set(ALL);
  };
  const found = (index: number) => `${shown.filter((p) => p.steps[index] === "FOUND").length} / ${shown.length}`;
  // The rules that fired on a project of the list, the most frequent first.
  const ruleCounts = new Map<string, number>();
  for (const p of items) for (const id of p.rules) ruleCounts.set(id, (ruleCounts.get(id) ?? 0) + 1);
  const ruleOptions = [...ruleCounts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([id, count]) => ({ value: id, label: `${RULE_TITLES[id] ?? id} (${count})` }));
  const fromName = !districts && items.some((p) => p.khorooFromName && p.khoroos.length > 0);

  return (
    <section aria-labelledby="projects" className="grid gap-4">
      <PageHead scope={scope} title="Төслүүд" id="projects">
        <p className="m-0 max-w-prose text-fg-muted">
          Төсөл бүрийн мөнгийг төсөв, тендер, гэрээ, санхүүжилт гэсэн дөрвөн алхмаар мөрдөнө.
        </p>
      </PageHead>
      <StatTiles>
        <StatTile label={active ? "Шүүлтэд тохирсон төсөл" : "Төсөл"} value={shown.length} />
        <StatTile label={`${STEP_LABELS.tender} олдсон`} value={found(1)} />
        <StatTile label={`${STEP_LABELS.contract} олдсон`} value={found(2)} />
      </StatTiles>
      <form
        role="search"
        aria-label="Төслийн хайлт ба шүүлтүүр"
        className={card("grid gap-3 sm:grid-cols-2 sm:items-end lg:sticky lg:top-18 lg:z-(--z-raised) lg:grid-cols-4", { pad: "sm" })}
        onSubmit={(e) => e.preventDefault()}
      >
        <div className="sm:col-span-2 lg:col-span-3">
          <SearchField id="q" label="Төсөл хайх" placeholder="Төслийн нэр, дугаараар хайх" value={query} onChange={setQuery} />
        </div>
        <SelectField
          id="sort"
          label="Эрэмбэ"
          value={sort}
          onChange={(value) => setSort(value as Sort)}
          options={SORTS.map((s) => ({ value: s.value, label: s.label }))}
        />
        {districts ? (
          <SelectField
            id="district"
            label="Дүүрэг"
            value={district}
            onChange={setDistrict}
            options={[
              { value: ALL, label: "Бүгд" },
              ...districts.map((d) => ({ value: d.code, label: d.disabled ? `${d.name} (өгөгдөл ороогүй)` : d.name, disabled: d.disabled })),
            ]}
          />
        ) : (
          <SelectField
            id="khoroo"
            label={SUB_UNIT[subUnit].label}
            value={khoroo}
            onChange={setKhoroo}
            options={[{ value: ALL, label: "Бүгд" }, ...khoroos.map((k) => ({ value: k.code, label: k.name }))]}
          />
        )}
        <SelectField
          id="category"
          label="Ангилал"
          value={category}
          onChange={setCategory}
          options={[
            { value: ALL, label: "Бүгд" },
            // Only the kinds of work the list has.
            ...PROJECT_CATEGORIES.filter((c) => items.some((p) => p.category === c.key)).map((c) => ({ value: c.key, label: c.label })),
          ]}
        />
        <SelectField
          id="signal"
          label="Дохионы ангилал"
          value={signal}
          onChange={setSignal}
          options={[{ value: ALL, label: "Бүгд" }, ...SIGNAL_CATEGORIES.map((c) => ({ value: c, label: STATES[c].label }))]}
        />
        <SelectField
          id="rule"
          label="Илэрсэн дохио"
          value={rule}
          onChange={setRule}
          options={[{ value: ALL, label: "Бүгд" }, ...ruleOptions]}
        />
        <SelectField
          id="search-status"
          label="Хайлтын төлөв"
          value={search}
          onChange={setSearch}
          options={[{ value: ALL, label: "Бүгд" }, ...SEARCH_STATES.map((s) => ({ value: s, label: STATES[s].label }))]}
        />
        <SelectField
          id="step"
          label="Мэдээлэл олдсон алхам"
          value={step}
          onChange={setStep}
          options={[{ value: ALL, label: "Бүгд" }, ...STEPS.map((s) => ({ value: s.key, label: STEP_LABELS[s.key] }))]}
        />
      </form>
      <div className="grid gap-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p role="status" className="m-0 text-small text-fg-muted">
            {shown.length} төсөл
          </p>
          {active ? (
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full border border-line bg-surface px-3 font-[inherit] text-small font-medium text-fg hover:bg-surface-muted"
            >
              <X aria-hidden="true" size={14} /> Шүүлтүүр арилгах
            </button>
          ) : null}
        </div>
        {fromName ? (
          <p className="m-0 max-w-prose text-small text-fg-muted">
            {SUB_UNIT[subUnit].fromName} «{UNKNOWN_ADMIN_UNIT}»-д орно.
          </p>
        ) : null}
        <p className="m-0 max-w-prose text-small text-fg-muted">
          Ангиллыг төслийн нэрээс уншсан: албан ёсны ангилал биш, жагсаалтыг шүүхэд зориулсан.
        </p>
      </div>
      {shown.length > 0 ? (
        <div className={card("overflow-hidden", { pad: "none" })}>
          <div
            aria-hidden="true"
            className="hidden items-center justify-between gap-6 border-b border-line bg-surface-muted px-6 py-2.5 text-caption tracking-wider text-fg-muted uppercase md:flex"
          >
            <span>Төсөл</span>
            <span className="flex gap-6">
              <span className="w-40">Мөнгөний мөр</span>
              <span className="w-36 text-right">Төсөвт өртөг</span>
            </span>
          </div>
          <ul className="m-0 list-none p-0">
            {shown.map((p) => (
              <ProjectRow key={p.slug} project={p} showDistrict={districts !== undefined} subUnit={subUnit} />
            ))}
          </ul>
        </div>
      ) : (
        <p className={card("m-0 text-fg-muted")}>
          Энэ шүүлтэд тохирох төсөл алга.
        </p>
      )}
    </section>
  );
}

/** The words for a district's khoroos and an aimag's soums. */
const SUB_UNIT = {
  khoroo: {
    label: "Хороо",
    fromName:
      "Хороог төслийн нэрээс уншсан. Хэд хэдэн хороо нэрлэсэн төсөл хороо бүрийн шүүлтэд гарна; нэрэнд нь хороо бичигдээгүй төсөл",
  },
  soum: {
    label: "Сум",
    fromName: "Сумыг төслийн нэрээс уншсан. Хэд хэдэн сум нэрлэсэн төсөл сум бүрийн шүүлтэд гарна; нэрэнд нь сум бичигдээгүй төсөл",
  },
} as const;

function ProjectRow({ project: p, showDistrict, subUnit }: { project: ProjectListItem; showDistrict: boolean; subUnit: "khoroo" | "soum" }) {
  const khoroo = khorooLine(p, `${SUB_UNIT[subUnit].label}: ${UNKNOWN_ADMIN_UNIT}`);
  return (
    <li
      className={cx(
        "relative grid gap-x-6 gap-y-2 border-t border-line px-4 py-3 first:border-t-0 hover:bg-surface-muted sm:px-6",
        "md:grid-cols-[minmax(0,1fr)_auto] md:items-center",
      )}
    >
      <div className="grid gap-1">
        <h2 className="m-0 text-body font-semibold">
          <NextLink
            href={`/tusul/${p.slug}`}
            className="rounded-[2px] text-fg underline decoration-line-strong decoration-1 underline-offset-[3px] after:absolute after:inset-0 after:content-[''] hover:decoration-link hover:decoration-2"
          >
            {p.name}
          </NextLink>
        </h2>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="m-0 text-small text-fg-muted">
            {p.id} · {CATEGORY_LABELS[p.category]} · {showDistrict ? `${p.district.name} · ` : ""}
            {khoroo} · {p.fiscalYear} он
          </p>
          {p.categories.length > 0 ? (
            <BadgeList>{p.categories.map((c) => <Badge key={c} state={c} />)}</BadgeList>
          ) : null}
        </div>
      </div>
      <div className="flex items-center justify-between gap-6 md:justify-end">
        <div className="w-40 flex-none">
          <CompactTrail steps={STEPS.map((s, i) => ({ label: STEP_LABELS[s.key], state: p.steps[i] ?? null }))} />
        </div>
        <div className="grid flex-none text-right md:w-36">
          <span className="text-caption font-normal text-fg-muted">{p.headline.label}</span>
          <Amount value={p.headline.amountMnt === null ? null : BigInt(p.headline.amountMnt)} compact />
        </div>
      </div>
    </li>
  );
}

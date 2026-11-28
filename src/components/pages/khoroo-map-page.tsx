import { Badge, BadgeList } from "@/components/badge";
import { card } from "@/components/card";
import { KhorooBuilders } from "@/components/khoroo-builders";
import { KhorooExplorer } from "@/components/khoroo-explorer";
import { type KhorooMoney, KhorooMoneyList } from "@/components/khoroo-money";
import { Link } from "@/components/link";
import { PageHead, StatTile, StatTiles } from "@/components/page-head";
import { budgetTotals, resolveBudgets } from "@/lib/budget/effective";
import { khorooBuilders } from "@/lib/data/khoroo-builders";
import { getBidNetwork } from "@/lib/data/network";
import { getProjectList, scopeOf } from "@/lib/data/queries";
import type { District } from "@/lib/districts";
import { hasKhorooMap, khorooMap, khoroosFromName, outerKhoroos } from "@/lib/khoroo";
import { AMOUNT_SCOPE, BUDGET_LEVEL, NETWORK_ORGANIZER_NOTE } from "@/lib/labels";
import { SIGNAL_CATEGORIES } from "@/lib/states";

type Row = Awaited<ReturnType<typeof getProjectList>>[number];

/**
 * A khoroo's money: the total cost of the projects that name it, one line per budget level (levels are never added
 * together). A project that names several khoroos is in each one's total in full; the page says so.
 */
function khorooMoney(rows: Row[]): KhorooMoney[] {
  return budgetTotals(rows.map((p) => resolveBudgets(p.budgetLines)), "TOTAL_COST").map((t) => ({
    label: BUDGET_LEVEL[t.level],
    amountMnt: t.totalMnt.toString(),
    projectCount: t.projectCount,
    unresolvedCount: t.unresolvedCount,
  }));
}

/**
 * One district's projects by khoroo: a picker (map or grid of tiles), then a list per khoroo. `khoroo` opens the
 * picker on that khoroo; `located` says it was found from the reader's location.
 */
export async function KhorooMapPage({ district, khoroo = null, located = false }: { district: District; khoroo?: number | null; located?: boolean }) {
  const mapped = hasKhorooMap(district.code);
  const OUTER = outerKhoroos(district.code);
  // Who builds where is drawn over the outlines, so only where the district has them.
  const [projects, builders] = await Promise.all([
    getProjectList(scopeOf(district)),
    mapped ? getBidNetwork(scopeOf(district)).then((network) => khorooBuilders(network, district.khorooCount)) : null,
  ]);
  const byKhoroo = new Map<number, Row[]>();
  const unplaced: Row[] = [];
  let severalKhoroos = 0;
  for (const p of projects) {
    const numbers = khoroosFromName(p.name, district.khorooCount);
    if (numbers.length === 0) unplaced.push(p);
    if (numbers.length > 1) severalKhoroos += 1;
    for (const n of numbers) byKhoroo.set(n, [...(byKhoroo.get(n) ?? []), p]);
  }
  const numbers = Array.from({ length: district.khorooCount }, (_, i) => i + 1);
  const centre = new Set(numbers.filter((n) => !OUTER.has(n)));
  const placed = projects.length - unplaced.length;
  const money = new Map([...byKhoroo].map(([n, rows]) => [n, khorooMoney(rows)]));

  return (
    <div className="grid gap-8">
      <PageHead scope={`${district.name} дүүрэг`} title="Хорооны газрын зураг">
        <p className="m-0 max-w-prose">
          {district.name} дүүргийн {district.khorooCount} хороонд төслүүд хэрхэн хуваарилагдсаныг харуулна. Хороон дээр дарж тухайн
          хорооны төслүүдийг үзнэ үү.
        </p>
        <ul className="m-0 grid max-w-prose list-disc gap-1 pl-5 text-small text-fg-muted">
          <li>
            Төслийн хороог төсвийн хавсралтад бичигдсэн төслийн нэрээс уншсан ({placed} / {projects.length} төсөл). Нэрэнд
            хороо бичигдээгүй {unplaced.length} төслийг зурагт оруулаагүй, доор жагсаав.
          </li>
          <li>Хэд хэдэн хороо нэрлэсэн {severalKhoroos} төслийг хороо бүрд нь тоолсон тул тоонуудын нийлбэр төслийн тооноос их.</li>
          <li>
            Хилийн зураг албан ёсных биш (
            <Link href="https://github.com/Tuvshin-Level/khoroo-map" external>
              khoroo-map
            </Link>
            , 0BSD). Хорооны байршлыг ойролцоогоор харуулах зорилготой.
          </li>
          <li>
            Хорооны дүн нь тухайн хороог нэрэндээ бичсэн төслүүдийн {AMOUNT_SCOPE.TOTAL_COST.toLowerCase()}, төсвийн түвшин бүрээр
            тусад нь. Хэд хэдэн хороо нэрлэсэн төслийн өртгийг хороодод хуваагаагүй, хороо бүрд бүтнээр нь тооцсон тул хороодын дүнг
            хооронд нь нэмж болохгүй.
          </li>
        </ul>
      </PageHead>

      <StatTiles>
        <StatTile label="Хороо нь нэрэндээ бичигдсэн төсөл" value={`${placed} / ${projects.length}`} />
        <StatTile label="Төсөлтэй хороо" value={`${byKhoroo.size} / ${district.khorooCount}`} />
        <StatTile label="Хороо тодорхойгүй төсөл" value={unplaced.length} />
      </StatTiles>

      <KhorooExplorer
        districtName={district.name}
        numbers={numbers}
        initial={khoroo}
        located={located}
        money={Object.fromEntries(money)}
        projects={Object.fromEntries([...byKhoroo].map(([n, rows]) => [n, rows.map((p) => ({ slug: p.slug, id: p.id, name: p.name }))]))}
        maps={mapped ? { centre: khorooMap(district.code, 1000, centre), all: khorooMap(district.code, 1000), outer: [...OUTER] } : null}
      />

      {builders && builders.companies.length > 0 ? (
        <KhorooBuilders map={khorooMap(district.code, 1000)} outer={[...OUTER]} data={builders} heading="Хэн хаана барьдаг вэ">
          <p className="m-0">
            Хороодод шалгарсан буюу гэрээ байгуулсан компаниудыг газрын зураг дээр харуулав. Компани шалгарсан хороо бүртэйгээ шугамаар
            холбогдоно: олон хороонд ажилласан компани тэдгээрийн дунд, нэг хороонд ажилласан нь тухайн хороон дээрээ байрлана.
          </p>
          <p className="m-0">
            Хороог төсөл, тендерийн нэрээс уншсан ({builders.placed}). Нэрэнд нь хороо бичигдээгүй {builders.unplaced} төсөл, тендерийг
            оруулаагүй. Нэг компани олон хороонд шалгарсан нь зөрчил гэсэн үг биш.
          </p>
          <p className="m-0">{NETWORK_ORGANIZER_NOTE}</p>
        </KhorooBuilders>
      ) : null}

      <section aria-labelledby="khoroos" className="grid gap-4">
        <h2 id="khoroos" className="m-0 text-h2">
          Хороо тус бүрийн төсөл
        </h2>
        <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2 md:items-start">
          {numbers.map((n) => {
            const rows = byKhoroo.get(n) ?? [];
            return (
              <li key={n} id={`khoroo-${n}`} className={card("grid scroll-mt-4 gap-2 target:border-line-strong")}>
                <h3 className="m-0 flex flex-wrap items-baseline justify-between gap-x-3 text-h4">
                  {n}-р хороо
                  <span className="text-small font-normal text-fg-muted tabular-nums">{rows.length} төсөл</span>
                </h3>
                {rows.length === 0 ? (
                  <p className="m-0 text-small text-fg-muted">Нэрэндээ энэ хороог бичсэн төсөл бүртгэгдээгүй.</p>
                ) : (
                  <>
                    <KhorooMoneyList money={money.get(n) ?? []} />
                    <ProjectLinks rows={rows} />
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {unplaced.length > 0 ? (
        <section aria-labelledby="unplaced" className="grid gap-4">
          <div className="grid gap-1">
            <h2 id="unplaced" className="m-0 text-h2">
              Хороо тодорхойгүй төсөл
            </h2>
            <p className="m-0 max-w-prose text-small text-fg-muted">
              Нэрэнд нь хороо бичигдээгүй. Хороогүй гэсэн үг биш, хороо нь бүртгэгдээгүй байна.
            </p>
          </div>
          <div className={card()}>
            <ProjectLinks rows={unplaced} />
          </div>
        </section>
      ) : null}
    </div>
  );
}

function ProjectLinks({ rows }: { rows: Row[] }) {
  return (
    <ul className="m-0 grid list-none gap-2 p-0">
      {rows.map((p) => {
        const fired = new Set(p.signals.map((s) => s.category));
        const categories = SIGNAL_CATEGORIES.filter((c) => fired.has(c));
        return (
          <li key={p.id} className="grid gap-1 border-t border-line pt-2 first:border-t-0 first:pt-0">
            <Link href={`/tusul/${p.slug}`} className="break-words">
              {p.name}
            </Link>
            <span className="flex flex-wrap items-center gap-2 text-small text-fg-muted">
              {p.id}
              {categories.length > 0 ? <BadgeList>{categories.map((c) => <Badge key={c} state={c} />)}</BadgeList> : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

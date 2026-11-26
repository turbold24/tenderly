import type { Metadata } from "next";
import { Badge, BadgeList } from "@/components/badge";
import { CARD } from "@/components/card";
import { KhorooMapLegend, KhorooMapSvg } from "@/components/khoroo-map";
import { Link } from "@/components/link";
import { getProjectList } from "@/lib/data/queries";
import { KHOROO_COUNT, khorooMap, khoroosFromName } from "@/lib/khoroo";
import { SIGNAL_CATEGORIES } from "@/lib/states";

export const metadata: Metadata = { title: "Хорооны газрын зураг" };

/** Khoroos far larger than the rest; leaving them out lets the dense centre be drawn large. */
const OUTER = new Set([11, 20, 33, 35]);

type Row = Awaited<ReturnType<typeof getProjectList>>[number];

export default async function KhorooMapPage() {
  const projects = await getProjectList();
  const byKhoroo = new Map<number, Row[]>();
  const unplaced: Row[] = [];
  let severalKhoroos = 0;
  for (const p of projects) {
    const numbers = khoroosFromName(p.name);
    if (numbers.length === 0) unplaced.push(p);
    if (numbers.length > 1) severalKhoroos += 1;
    for (const n of numbers) byKhoroo.set(n, [...(byKhoroo.get(n) ?? []), p]);
  }
  const counts = new Map([...byKhoroo].map(([n, rows]) => [n, rows.length]));
  const numbers = Array.from({ length: KHOROO_COUNT }, (_, i) => i + 1);
  const centre = new Set(numbers.filter((n) => !OUTER.has(n)));
  const placed = projects.length - unplaced.length;

  return (
    <div className="grid gap-8">
      <div className="grid gap-2">
        <h1 className="m-0 text-h1">Хорооны газрын зураг</h1>
        <p className="m-0 max-w-[65ch]">
          Баянзүрх дүүргийн {KHOROO_COUNT} хороонд төслүүд хэрхэн хуваарилагдсаныг харуулна. Хороон дээр дарж тухайн
          хорооны төслүүдийг үзнэ үү.
        </p>
        <ul className="m-0 grid max-w-[70ch] list-disc gap-1 pl-5 text-small text-fg-muted">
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
        </ul>
      </div>

      <section aria-labelledby="map" className="grid gap-4">
        <h2 id="map" className="sr-only">
          Газрын зураг
        </h2>
        <KhorooMapLegend />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
          <figure className={`${CARD} m-0 grid gap-3`}>
            <figcaption className="text-small text-fg-muted">
              Төвийн хэсэг, томруулсан ({centre.size} хороо). Захын {OUTER.size} том хороог хажуугийн зурагт харуулав.
            </figcaption>
            <KhorooMapSvg map={khorooMap(1000, centre)} counts={counts} label="Баянзүрх дүүргийн төвийн хороод, төслийн тоогоор будсан" fontSize={17} />
          </figure>
          <figure className={`${CARD} m-0 grid gap-3`}>
            <figcaption className="text-small text-fg-muted">Дүүрэг бүхэлдээ</figcaption>
            <KhorooMapSvg map={khorooMap(1000)} counts={counts} label="Баянзүрх дүүргийн бүх хороо, төслийн тоогоор будсан" fontSize={44} labelOnly={OUTER} />
          </figure>
        </div>
      </section>

      <section aria-labelledby="khoroos" className="grid gap-4">
        <h2 id="khoroos" className="m-0 text-h2">
          Хороо тус бүрийн төсөл
        </h2>
        <ul className="m-0 grid list-none gap-3 p-0">
          {numbers.map((n) => {
            const rows = byKhoroo.get(n) ?? [];
            return (
              <li key={n} id={`khoroo-${n}`} className={`${CARD} grid scroll-mt-4 gap-2 target:border-line-strong`}>
                <h3 className="m-0 flex flex-wrap items-baseline justify-between gap-x-3 text-h4">
                  {n}-р хороо
                  <span className="text-small font-normal text-fg-muted tabular-nums">{rows.length} төсөл</span>
                </h3>
                {rows.length === 0 ? (
                  <p className="m-0 text-small text-fg-muted">Нэрэндээ энэ хороог бичсэн төсөл бүртгэгдээгүй.</p>
                ) : (
                  <ProjectLinks rows={rows} />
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
            <p className="m-0 max-w-[65ch] text-small text-fg-muted">
              Нэрэнд нь хороо бичигдээгүй. Хороогүй гэсэн үг биш, хороо нь бүртгэгдээгүй байна.
            </p>
          </div>
          <div className={CARD}>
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

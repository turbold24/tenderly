import { card } from "@/components/card";
import { DataTabs } from "@/components/data-tabs";
import { EvidenceNetwork } from "@/components/evidence-network";
import { Link } from "@/components/link";
import { PageHead, StatTile, StatTiles } from "@/components/page-head";
import { type CoverageItem, computeCoverage, coveragePercent } from "@/lib/data/coverage";
import { buildEvidenceNetwork, thinlySourced } from "@/lib/data/evidence-network";
import { getCoverageRows, getEvidenceRows, scopeOf } from "@/lib/data/queries";
import { type District, scopeLabel } from "@/lib/districts";
import { RULE_TITLES } from "@/lib/signals/messages";
import { STATES } from "@/lib/states";

/** What is recorded and what is missing, for one district or the whole city. */
export async function CoveragePage({ district }: { district?: District }) {
  const scope = scopeOf(district);
  const [rows, evidenceRows] = await Promise.all([getCoverageRows(scope), getEvidenceRows(scope)]);
  const { groups, signals } = computeCoverage(rows);
  const evidence = buildEvidenceNetwork(evidenceRows, { scoped: district !== undefined });
  const thin = thinlySourced(evidence);
  const unused = evidence.documents.filter((d) => d.unused).length;

  return (
    <div className="grid gap-8">
      <DataTabs current="/burdel" district={district} />
      <PageHead scope={scopeLabel(district)} title="Өгөгдлийн бүрдэл">
        <p className="m-0 max-w-prose">
          Tenderly-д юу бүртгэгдсэн, юу дутуу байгааг энд тоогоор харуулав. Дохио зөвхөн бүртгэгдсэн өгөгдөл дээр
          тооцогддог тул дутуу талбар нь «Тооцох боломжгүй» дохио болж харагдана.
        </p>
        <p className="m-0 max-w-prose text-small text-fg-muted">
          Хоосон талбар нь «мэдээлэл олдоогүй, эсвэл хараахан оруулаагүй» гэсэн үг. Ямар нэг зүйл болоогүй гэсэн
          нотолгоо биш. «Татгалзсан» мөрийг тоолоогүй.
        </p>
      </PageHead>

      <StatTiles className="sm:grid-cols-4">
        <StatTile label="Төсөл" value={rows.projects.length} />
        <StatTile label="Тендер" value={rows.tenders.length} />
        <StatTile label="Гэрээ" value={rows.contracts.length} />
        <StatTile label="Үнийн санал" value={rows.bids.length} />
      </StatTiles>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`coverage-${group.id}`} className="grid gap-4">
          <div className="grid gap-1">
            <h2 id={`coverage-${group.id}`} className="m-0 text-h2">
              {group.title}
            </h2>
            {group.note ? <p className="m-0 max-w-prose text-small text-fg-muted">{group.note}</p> : null}
          </div>
          <ul className={card("m-0 grid list-none gap-4")}>
            {group.items.map((item) => (
              <CoverageRow key={item.label} item={item} unit={group.unit} />
            ))}
          </ul>
        </section>
      ))}
      </div>

      <section aria-labelledby="coverage-signals" className="grid gap-4">
        <div className="grid gap-1">
          <h2 id="coverage-signals" className="m-0 text-h2">
            Дохио тооцогдсон байдал
          </h2>
          <p className="m-0 max-w-prose text-small text-fg-muted">
            Дүрэм бүр хэдэн төсөлд тооцогдож, хэдэд нь мэдээлэл дутуугаас тооцогдоогүйг харуулна. Дүрмийн тайлбарыг{" "}
            <Link href="/argachlal">Аргачлал</Link> хуудаснаас үзнэ үү.
          </p>
        </div>
        <div className={card("overflow-x-auto")}>
          <table className="w-full border-collapse text-small tabular-nums">
            <caption className="sr-only">Дүрэм бүрийн үр дүн, төслийн тоогоор</caption>
            <thead>
              <tr className="text-left text-fg-muted">
                <th scope="col" className="py-2 pr-4 font-semibold">
                  Дохио
                </th>
                {(["FIRED", "NOT_FIRED", "NOT_COMPUTABLE"] as const).map((s) => (
                  <th key={s} scope="col" className="py-2 pl-3 text-right font-semibold whitespace-nowrap">
                    {STATES[s].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {signals.map((s) => (
                <tr key={s.ruleId} className="border-t border-line align-top">
                  <th scope="row" className="py-2.5 pr-4 text-left font-normal">
                    <Link href={`/argachlal#${s.ruleId}`}>{RULE_TITLES[s.ruleId] ?? s.ruleId}</Link>
                  </th>
                  <td className="py-2.5 pl-3 text-right font-semibold">{s.fired}</td>
                  <td className="py-2.5 pl-3 text-right">{s.notFired}</td>
                  <td className="py-2.5 pl-3 text-right text-fg-muted">{s.notComputable}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {evidence.documents.length > 0 ? (
        <section aria-labelledby="evidence" className="grid gap-4">
          <EvidenceNetwork network={evidence} heading="Эх баримтын сүлжээ">
            <p className="m-0">
              Tenderly-ийн мөр бүр эх баримт иш татдаг. Энд эх баримт бүрийг түүнд тулгуурласан төслүүдтэй нь холбож харуулав: аль баримтад олон
              төсөл тулгуурласан, аль төсөл ганц баримтад тулгуурласныг эндээс харна.
            </p>
            <p className="m-0">
              Тендер, үнийн санал, гэрээ, явцын тайлангийн эх баримтыг төсөлд нь тооцсон. Төслүүдийн талаас илүү нь иш татсан баримтыг дээд талд
              тусад нь байрлуулсан бөгөөд шугамыг нь заахад л зурна. «Татгалзсан» мөрийг тоолоогүй.
            </p>
            <p className="m-0">
              Ганц эх баримттай төсөл: {thin.length} / {evidence.projects.length}.{unused > 0 ? ` Юу ч иш татаагүй баримт: ${unused}.` : ""} Ганц эх
              баримттай гэдэг нь алдаатай гэсэн үг биш: тухайн төслийн талаар өөр баримт хараахан бүртгэгдээгүй байна.
            </p>
          </EvidenceNetwork>
          {thin.length > 0 ? (
            <details className={card("grid gap-3")}>
              <summary className="cursor-pointer text-h4">Ганц эх баримттай төсөл ({thin.length})</summary>
              <ul className="m-0 mt-3 grid list-none gap-2 p-0 md:grid-cols-2">
                {thin.map((p) => (
                  <li key={p.id} className="border-t border-line pt-2">
                    <Link href={`/tusul/${p.slug}`} className="break-words">
                      {p.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

/** One counted fact: its label, "have / of" with the percentage, and a bar that is decoration only. */
function CoverageRow({ item, unit }: { item: CoverageItem; unit: string }) {
  const percent = coveragePercent(item);
  return (
    <li className="grid gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <span className="text-body">{item.label}</span>
        <span className="text-small tabular-nums text-fg-muted">
          <span className="text-body font-semibold text-fg">
            {item.have} / {item.of}
          </span>{" "}
          {unit}
          {percent !== null ? ` · ${percent}%` : " · тоолох мөр алга"}
        </span>
      </div>
      <span
        aria-hidden="true"
        className="box-border block h-3 overflow-hidden rounded-[2px] border border-line-strong bg-surface-muted"
        style={percent === null ? { borderStyle: "dashed" } : undefined}
      >
        {percent !== null ? <span className="block h-full bg-brand" style={{ width: `${(item.have * 100) / item.of}%` }} /> : null}
      </span>
    </li>
  );
}

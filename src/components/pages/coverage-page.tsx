import { CARD } from "@/components/card";
import { DataTabs } from "@/components/data-tabs";
import { Link } from "@/components/link";
import { type CoverageItem, computeCoverage, coveragePercent } from "@/lib/data/coverage";
import { getCoverageRows } from "@/lib/data/queries";
import { type District, scopeLabel } from "@/lib/districts";
import { RULE_TITLES } from "@/lib/signals/messages";
import { STATES } from "@/lib/states";

/** What is recorded and what is missing, for one district or the whole city. */
export async function CoveragePage({ district }: { district?: District }) {
  const { groups, signals } = computeCoverage(await getCoverageRows(district?.code));

  return (
    <div className="grid gap-8">
      <DataTabs current="/burdel" district={district} />
      <div className="grid gap-2">
        <p className="m-0 text-caption tracking-wider text-link uppercase">{scopeLabel(district)}</p>
        <h1 className="m-0 text-h1">Өгөгдлийн бүрдэл</h1>
        <p className="m-0 max-w-[65ch]">
          Tenderly-д юу бүртгэгдсэн, юу дутуу байгааг энд тоогоор харуулав. Дохио зөвхөн бүртгэгдсэн өгөгдөл дээр
          тооцогддог тул дутуу талбар нь «Тооцох боломжгүй» дохио болж харагдана.
        </p>
        <p className="m-0 max-w-[65ch] text-small text-fg-muted">
          Хоосон талбар нь «мэдээлэл олдоогүй, эсвэл хараахан оруулаагүй» гэсэн үг. Ямар нэг зүйл болоогүй гэсэн
          нотолгоо биш. «Татгалзсан» мөрийг тоолоогүй.
        </p>
      </div>

      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`coverage-${group.id}`} className="grid gap-4">
          <div className="grid gap-1">
            <h2 id={`coverage-${group.id}`} className="m-0 text-h2">
              {group.title}
            </h2>
            {group.note ? <p className="m-0 max-w-[65ch] text-small text-fg-muted">{group.note}</p> : null}
          </div>
          <ul className={`${CARD} m-0 grid list-none gap-4`}>
            {group.items.map((item) => (
              <CoverageRow key={item.label} item={item} unit={group.unit} />
            ))}
          </ul>
        </section>
      ))}

      <section aria-labelledby="coverage-signals" className="grid gap-4">
        <div className="grid gap-1">
          <h2 id="coverage-signals" className="m-0 text-h2">
            Дохио тооцогдсон байдал
          </h2>
          <p className="m-0 max-w-[65ch] text-small text-fg-muted">
            Дүрэм бүр хэдэн төсөлд тооцогдож, хэдэд нь мэдээлэл дутуугаас тооцогдоогүйг харуулна. Дүрмийн тайлбарыг{" "}
            <Link href="/argachlal">Аргачлал</Link> хуудаснаас үзнэ үү.
          </p>
        </div>
        <div className={`${CARD} overflow-x-auto`}>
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

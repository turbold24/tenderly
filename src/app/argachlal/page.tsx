import type { Metadata } from "next";
import { Badge } from "@/components/badge";
import { CARD } from "@/components/card";
import { DataTabs } from "@/components/data-tabs";
import { Link } from "@/components/link";
import { Facts } from "@/components/step-card";
import { DISCLAIMER } from "@/lib/labels";
import { RULE_TITLES } from "@/lib/signals/messages";
import { METHODOLOGY } from "@/lib/signals/methodology";
import { RULES } from "@/lib/signals/rules";
import { REPEAT_WINNER } from "@/lib/signals/supplier-rules";
import { SIGNAL_CATEGORIES, STATES } from "@/lib/states";

export const metadata: Metadata = { title: "Аргачлал" };

const CATEGORY = new Map<string, (typeof SIGNAL_CATEGORIES)[number]>([
  ...RULES.map((r) => [r.id, r.category] as const),
  [REPEAT_WINNER.id, REPEAT_WINNER.category],
]);

const PRINCIPLES = [
  "Дохио бол шалгах шалтгаан. Зөрчил, буруутай үйлдлийн нотолгоо биш.",
  "Дохио бүр тогтсон дүрмээр тооцогдоно. Хиймэл оюун, таамаг, нууц оноо ашиглаагүй тул томьёо, оролтын тоог харж гараар дахин тооцож болно.",
  "«Татгалзсан» мөрийг аль ч тооцоонд оруулахгүй. «Баталгаажаагүй» мөр тооцоонд орох бөгөөд үр дүн түүнээс шалтгаалж байвал «Баталгаажаагүй өгөгдөл дээр суурилсан» гэж тэмдэглэнэ.",
  "Мэдээлэл дутуу бол дүрмийг сулруулахгүй, «Тооцох боломжгүй» гэж шалтгаантай нь харуулна. Хоосон нүдийг таамгаар нөхөхгүй.",
  "«Өнөөдөр» гэдэг нь хуудасны доод хэсэгт бичсэн өгөгдлийн огноо.",
  "Санхүүжилтийн гүйцэтгэлийн хувь нь тухайн жилийн төсвөөс олгосон мөнгөний хувь. Ажлын биет гүйцэтгэл гэж аль ч дүрэм уншихгүй.",
];

export default function MethodologyPage() {
  return (
    <div className="grid max-w-4xl gap-8">
      <DataTabs current="/argachlal" />
      <div className="grid gap-2">
        <h1 className="m-0 text-h1">Аргачлал</h1>
        <p className="m-0 max-w-[65ch]">
          Tenderly-ийн дохио бүр юуг юутай харьцуулдаг, ямар босготой, хэзээ тооцох боломжгүй болдог, олон улсын аль
          үзүүлэлттэй харгалздагийг энд жагсаав.
        </p>
        <p className="m-0 text-small text-fg-muted">{DISCLAIMER}</p>
      </div>

      <section aria-labelledby="principles" className="grid gap-4">
        <h2 id="principles" className="m-0 text-h2">
          Баримтлах зарчим
        </h2>
        <ul className={`${CARD} m-0 grid list-disc gap-2 pl-8 sm:pl-10`}>
          {PRINCIPLES.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </section>

      {SIGNAL_CATEGORIES.map((category) => (
        <section key={category} aria-labelledby={`rules-${category}`} className="grid gap-4">
          <div className="grid gap-1">
            <h2 id={`rules-${category}`} className="m-0 text-h2">
              «{STATES[category].label}» дохио
            </h2>
            <p className="m-0 text-small text-fg-muted">
              {category === "ATTENTION"
                ? "Өгөгдөл байгаа бөгөөд түүнд нягтлах шаардлагатай зүйл ажиглагдсан."
                : "Мөнгөний мөрийн аль нэг шатны мэдээлэл олдоогүй эсвэл хуучирсан."}
            </p>
          </div>
          {METHODOLOGY.filter((m) => CATEGORY.get(m.ruleId) === category).map((m) => (
            <article key={m.ruleId} id={m.ruleId} className={`${CARD} grid gap-3`}>
              <div>
                <Badge state={category} />
              </div>
              <h3 className="m-0 text-h4">{RULE_TITLES[m.ruleId] ?? m.ruleId}</h3>
              <Facts
                rows={[
                  ["Илрэх нөхцөл", <Prose key="formula">{m.formula}</Prose>],
                  ["Тооцох боломжгүй", <Prose key="nc">{m.notComputable}</Prose>],
                  [
                    "Хамрах хүрээ",
                    <Prose key="scope">{m.ruleId === REPEAT_WINNER.id ? "Нийлүүлэгч бүрээр, бүх төслийн гэрээн дээр" : "Төсөл бүрээр"}</Prose>,
                  ],
                  [
                    "Open Contracting үзүүлэлт",
                    m.indicator ? (
                      <Prose key="indicator">
                        <Link href={m.indicator.url} external>
                          {m.indicator.code} {m.indicator.name}
                        </Link>
                        . {m.indicator.note}
                      </Prose>
                    ) : (
                      <Prose key="indicator">{m.noIndicator}</Prose>
                    ),
                  ],
                ]}
              />
            </article>
          ))}
        </section>
      ))}

      <section aria-labelledby="reference" className="grid gap-4">
        <h2 id="reference" className="m-0 text-h2">
          Харьцуулсан эх сурвалж
        </h2>
        <p className={`${CARD} m-0`}>
          Үзүүлэлтийн код, нэрийг Open Contracting Partnership-ийн{" "}
          <Link href="https://cardinal.readthedocs.io/en/latest/cli/indicators/index.html" external>
            Cardinal
          </Link>{" "}
          сангаас авсан. Тус байгууллагын{" "}
          <Link href="https://www.open-contracting.org/wp-content/uploads/2024/12/OCP2024-RedFlagProcurement-1.pdf" external>
            эрсдэлийн үзүүлэлтийн гарын авлага
          </Link>{" "}
          «үзүүлэлт нь эрсдэлийг заана, хууль бус үйлдлийн нотолгоо биш» гэсэн зарчмыг баримталдаг.
        </p>
      </section>
    </div>
  );
}

/** A sentence-long value: regular weight and left-aligned, so it reads as text. */
function Prose({ children }: { children: React.ReactNode }) {
  return <span className="block max-w-[60ch] text-left font-normal sm:text-right">{children}</span>;
}

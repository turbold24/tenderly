"use client";

/**
 * The home page's "what is being built near me?": two ways to the reader's khoroo on the khoroo map page
 * (lib/khoroo.ts, khorooPath), which opens on that khoroo with its projects and money.
 *
 * - By location: asked for only on the button's click. The outlines and the point-in-polygon test
 *   (lib/khoroo-locate.ts) are loaded then and run here in the browser, so the coordinates never leave the device.
 *   The outlines are unofficial, so the khoroo is approximate; the page it opens says so.
 * - By choosing the district and the khoroo, for a reader who knows them, and when location is refused or fails.
 *
 * A free-text address is not offered: Ulaanbaatar addresses geocode poorly, and it would send the address to a
 * third party.
 */
import { ArrowRight, LocateFixed } from "lucide-react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { khorooPath } from "@/lib/khoroo";
import { Button, buttonLinkClass } from "./button";
import { card } from "./card";
import { SelectField } from "./field";

export type NearMeDistrict = {
  code: string;
  slug: string;
  name: string;
  khorooCount: number;
  /** False for a district with no projects yet: it has no pages to open. */
  hasData: boolean;
};

type Status =
  | { kind: "idle" }
  | { kind: "locating" }
  | { kind: "opening"; text: string }
  | { kind: "problem"; text: string };

/** GeolocationPositionError.PERMISSION_DENIED. */
const DENIED = 1;

export function NearMe({ districts }: { districts: NearMeDistrict[] }) {
  const router = useRouter();
  const withData = districts.filter((d) => d.hasData);
  const [code, setCode] = useState(withData[0]?.code ?? "");
  const [khoroo, setKhoroo] = useState("1");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const district = districts.find((d) => d.code === code);

  if (!district) return null;

  const chooseDistrict = (next: string) => {
    setCode(next);
    setKhoroo("1");
  };

  const locate = () => {
    if (!("geolocation" in navigator)) {
      setStatus({ kind: "problem", text: "Энэ хөтөч байршил тодорхойлохыг дэмжихгүй байна. Доороос дүүрэг, хороогоо сонгоно уу." });
      return;
    }
    setStatus({ kind: "locating" });
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { locateKhoroo } = await import("@/lib/khoroo-locate");
          const found = locateKhoroo(position.coords.longitude, position.coords.latitude);
          const at = found ? districts.find((d) => d.code === found.districtCode) : undefined;
          if (!found || !at) {
            setStatus({ kind: "problem", text: "Таны байршил Улаанбаатарын хороодын зурагт орсонгүй. Одоогоор зөвхөн нийслэлийн хороод орсон." });
            return;
          }
          const where = `${at.name} дүүргийн ${found.number}-р хороо`;
          if (!at.hasData) {
            setStatus({ kind: "problem", text: `Таны байршил: ${where} (ойролцоогоор). Энэ дүүргийн өгөгдөл хараахан ороогүй байна.` });
            return;
          }
          setCode(at.code);
          setKhoroo(String(found.number));
          setStatus({ kind: "opening", text: `${where} (ойролцоогоор). Нээж байна…` });
          router.push(khorooPath(at.slug, found.number, true));
        } catch {
          setStatus({ kind: "problem", text: "Хороог тодорхойлж чадсангүй. Доороос дүүрэг, хороогоо сонгоно уу." });
        }
      },
      (error) => {
        setStatus({
          kind: "problem",
          text:
            error.code === DENIED
              ? "Байршил ашиглах зөвшөөрөл олгогдоогүй. Доороос дүүрэг, хороогоо сонгоно уу."
              : "Байршлыг тодорхойлж чадсангүй. Доороос дүүрэг, хороогоо сонгоно уу.",
        });
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  };

  return (
    <section aria-labelledby="near-me" className={card("grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:gap-10")}>
      <div className="grid gap-2">
        <p className="m-0 text-caption font-semibold tracking-wider text-link uppercase">Миний хороо</p>
        <h2 id="near-me" className="m-0 text-h2 text-balance">
          Миний ойролцоо юу баригдаж байна вэ?
        </h2>
        <p className="m-0 max-w-prose text-small text-fg-muted">
          Байршлаа ашиглах эсвэл дүүрэг, хороогоо сонгоход тухайн хорооны төсөл, төсөвт өртгийг хорооны газрын зураг дээр нээнэ.
        </p>
      </div>

      <div className="grid gap-4">
        <div className="grid gap-2">
          <Button variant="ink" onClick={locate} disabled={status.kind === "locating" || status.kind === "opening"} className="w-full sm:w-fit">
            <LocateFixed aria-hidden="true" size={18} />
            {status.kind === "locating" ? "Байршлыг тодорхойлж байна…" : "Байршлаа ашиглах"}
          </Button>
          <p className="m-0 text-caption font-normal text-fg-muted">
            Байршлыг таны төхөөрөмж дээр хороодын зурагтай тулгана: серверт илгээхгүй, хадгалахгүй.
          </p>
          <p aria-live="polite" className={status.kind === "problem" || status.kind === "opening" ? "m-0 rounded-lg bg-surface-muted px-3 py-2 text-small text-fg" : "sr-only"}>
            {status.kind === "problem" || status.kind === "opening" ? status.text : ""}
          </p>
        </div>

        <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
          <SelectField
            id="near-me-district"
            label="Дүүрэг"
            value={code}
            onChange={chooseDistrict}
            options={districts.map((d) => ({ value: d.code, label: d.hasData ? d.name : `${d.name} (өгөгдөл ороогүй)`, disabled: !d.hasData }))}
          />
          <SelectField
            id="near-me-khoroo"
            label="Хороо"
            value={khoroo}
            onChange={setKhoroo}
            options={Array.from({ length: district.khorooCount }, (_, i) => ({ value: String(i + 1), label: `${i + 1}-р хороо` }))}
          />
          <NextLink href={khorooPath(district.slug, Number(khoroo))} className={buttonLinkClass("secondary")}>
            Хороог нээх
            <ArrowRight aria-hidden="true" size={16} />
          </NextLink>
        </div>
      </div>
    </section>
  );
}

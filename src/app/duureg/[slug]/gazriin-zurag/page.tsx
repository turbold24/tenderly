import type { Metadata } from "next";
import { KhorooMapPage } from "@/components/pages/khoroo-map-page";
import { type DistrictParams, districtTitle, requireDistrict } from "@/lib/data/district-route";
import { KHOROO_PARAM, LOCATED_PARAM, khorooFromParam } from "@/lib/khoroo";

type Props = DistrictParams & { searchParams: Promise<Record<string, string | string[] | undefined>> };

export function generateMetadata(props: DistrictParams): Promise<Metadata> {
  return districtTitle(props, "Хорооны газрын зураг");
}

/** `?khoroo=12` opens the page on that khoroo; `&bairshil=1` says it was found from the reader's location (the home page's "near me"). */
export default async function Page(props: Props) {
  const [district, query] = await Promise.all([requireDistrict(props), props.searchParams]);
  const khoroo = khorooFromParam(query[KHOROO_PARAM], district.khorooCount);
  return <KhorooMapPage district={district} khoroo={khoroo} located={khoroo !== null && query[LOCATED_PARAM] === "1"} />;
}

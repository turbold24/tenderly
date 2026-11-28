/**
 * A line across the top of every page of the demo site, saying which data is
 * invented. It follows the data, not the deployment: it shows when the latest
 * import read a demo dataset (lib/demo/source.ts), which only the staging
 * sync ever imports. Server component.
 */
import { getDemoRealDistricts } from "@/lib/data/queries";
import { getDistrict } from "@/lib/districts";
import { DEMO_NOTICE } from "@/lib/labels";

export async function DemoNotice() {
  const real = await getDemoRealDistricts();
  if (real === null) return null;
  const names = real.map((code) => getDistrict(code)?.name).filter((name) => name !== undefined);
  return (
    <p role="note" className="m-0 border-b border-attention-border bg-attention-bg px-4 py-1.5 text-center text-meta text-attention-text">
      <strong className="font-semibold">{DEMO_NOTICE.title}</strong> {names.length > 0 ? DEMO_NOTICE.partly(names.join(", ")) : DEMO_NOTICE.all}
    </p>
  );
}

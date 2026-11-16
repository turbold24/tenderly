/** One line above the header on every page while the data is unverified. Informs; never warns. */
import { Info } from "lucide-react";
import { NOTICE } from "@/lib/labels";

export function NoticeBar() {
  const [lead, rest] = NOTICE;
  return (
    <aside aria-label="Сайтын мэдэгдэл" className="border-b border-brand-border bg-brand-soft text-fg">
      <div className="mx-auto flex max-w-page items-start gap-2 px-4 py-2 text-small sm:px-6">
        <Info aria-hidden="true" size={16} className="mt-0.5 flex-none text-link" />
        <p className="m-0">
          <strong className="font-semibold">{lead}</strong> {rest}
        </p>
      </div>
    </aside>
  );
}

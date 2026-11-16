/** The brand line, the trial notice, the data date and the signal disclaimer. */
import { DISCLAIMER, NOTICE, TAGLINE } from "@/lib/labels";
import { Logo } from "./logo";

export function SiteFooter({ asOf }: { asOf: string | null }) {
  return (
    <footer className="border-t border-line bg-surface text-small text-fg-muted">
      <div className="mx-auto grid max-w-page gap-4 px-4 py-6 sm:px-6">
        <div className="grid gap-2 [&>p]:m-0 [&>p]:max-w-[60ch]">
          <div className="flex items-center">
            <Logo size="sm" label="Tenderly" />
          </div>
          <p>{TAGLINE}. Мэдээлэл бүр эх баримтынхаа холбоостой.</p>
          <p>{NOTICE.join(" ")}</p>
          <p>
            Өгөгдлийн огноо: <span className="font-medium text-fg">{asOf ?? "өгөгдөл оруулаагүй"}</span>
          </p>
          <p>Дохионы тухай: {DISCLAIMER}</p>
        </div>
      </div>
    </footer>
  );
}

/**
 * The home page's "Онцлох төслүүд": three tabs, each with the three largest
 * projects of a view (lib/featured-projects.ts). A card shows the project's
 * headline budgeted cost, where it is, and which of the four steps have data.
 */
import { ArrowRight, ArrowUpRight, FileQuestion, FileSignature, MapPin, TrendingUp } from "lucide-react";
import NextLink from "next/link";
import { FEATURED_VIEWS, type FeaturedView, featuredProjects } from "@/lib/featured-projects";
import { khorooLine } from "@/lib/khoroo-line";
import { STEP_LABELS, UNKNOWN_ADMIN_UNIT } from "@/lib/labels";
import { STEPS } from "@/lib/steps";
import { Amount } from "./amount";
import { Link } from "./link";
import { CompactTrail } from "./money-trail-stepper";
import type { ProjectListItem } from "./project-list";
import { Tabs } from "./tabs";

const VIEW_INFO: Record<FeaturedView, { label: string; icon: typeof TrendingUp; text: string }> = {
  budget: { label: "Өндөр төсөвтэй", icon: TrendingUp, text: "Төсөвт өртгөөр эрэмбэлсэн эхний 3 төсөл." },
  contracted: { label: "Гэрээтэй", icon: FileSignature, text: "Гэрээ нь олдсон төслүүдээс төсөвт өртгөөр эхний 3." },
  incomplete: {
    label: "Мэдээлэл дутуу",
    icon: FileQuestion,
    text: "Нэг буюу хэд хэдэн алхмын мэдээлэл олдоогүй төслүүдээс төсөвт өртгөөр эхний 3. Мэдээлэл дутуу байгаа нь зөрчлийн нотолгоо биш.",
  },
};

export function FeaturedProjects({ items }: { items: ProjectListItem[] }) {
  return (
    <section aria-labelledby="featured" className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <div className="grid gap-1">
          <p className="m-0 text-caption font-semibold tracking-wider text-link uppercase">Төслийн тойм</p>
          <h2 id="featured" className="m-0 text-h2">
            Онцлох төслүүд
          </h2>
        </div>
        <Link href="/tusul" block>
          Бүх төсөл
          <ArrowRight aria-hidden="true" size={16} className="ml-1" />
        </Link>
      </div>
      <div className="grid">
        <Tabs
          label="Онцлох төслийн ангилал"
          listClassName="flex w-fit max-w-full flex-wrap gap-1 rounded-lg border border-line bg-surface p-1"
          tabClassName="inline-flex items-center gap-2 rounded-md border-0 bg-transparent px-3 text-small font-medium text-fg-muted hover:bg-surface-muted hover:text-fg aria-selected:bg-brand-soft aria-selected:font-semibold aria-selected:text-link"
          panelClassName="mt-4 grid gap-3"
          items={FEATURED_VIEWS.map((view) => {
            const info = VIEW_INFO[view];
            const Icon = info.icon;
            const picked = featuredProjects(items, view);
            return {
              key: view,
              tab: (
                <>
                  <Icon aria-hidden="true" size={16} />
                  {info.label}
                </>
              ),
              panel: (
                <>
                  <p className="m-0 max-w-[75ch] text-small text-fg-muted">{info.text}</p>
                  {picked.length > 0 ? (
                    <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-3">
                      {picked.map((p, index) => (
                        <FeaturedCard key={p.slug} project={p} rank={index + 1} />
                      ))}
                    </ul>
                  ) : (
                    <p className="m-0 rounded-xl border border-dashed border-line-strong p-4 text-small text-fg-muted sm:p-5">
                      Энэ ангилалд төсөл алга.
                    </p>
                  )}
                </>
              ),
            };
          })}
        />
      </div>
    </section>
  );
}

function FeaturedCard({ project: p, rank }: { project: ProjectListItem; rank: number }) {
  const found = p.steps.filter((s) => s === "FOUND").length;
  return (
    <li className="td-line relative flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-surface p-4 shadow-card hover:border-brand sm:p-5">
      <div className="flex items-center justify-between gap-3 text-caption font-medium text-fg-muted tabular-nums">
        <span>{p.id}</span>
        <span className="text-link">{String(rank).padStart(2, "0")}</span>
      </div>
      <div className="grid gap-1 border-b border-line pb-4">
        <span className="text-caption text-fg-muted">{p.headline.label}</span>
        <span>
          <Amount value={p.headline.amountMnt === null ? null : BigInt(p.headline.amountMnt)} size="lg" compact />
        </span>
      </div>
      <h3 className="m-0 text-body font-semibold">
        <NextLink href={`/tusul/${p.slug}`} className="rounded-[2px] text-fg no-underline after:absolute after:inset-0 after:rounded-xl after:content-[''] hover:text-link">
          {p.name}
        </NextLink>
      </h3>
      <p className="m-0 flex items-start gap-1.5 text-caption text-fg-muted">
        <MapPin aria-hidden="true" size={14} className="mt-0.5 flex-none" />
        <span>
          {p.district.name} дүүрэг · {khorooLine(p, `Хороо: ${UNKNOWN_ADMIN_UNIT}`)}
        </span>
      </p>
      <div className="mt-auto grid gap-2 pt-1">
        <div className="flex items-center justify-between gap-3 text-caption text-fg-muted">
          <span>Мэдээлэл олдсон алхам</span>
          <span className="tabular-nums">
            {found} / {STEPS.length}
          </span>
        </div>
        <CompactTrail steps={STEPS.map((s, i) => ({ label: STEP_LABELS[s.key], state: p.steps[i] ?? null }))} />
        <span className="mt-2 flex items-center justify-between border-t border-line pt-3 text-small font-semibold text-link">
          Төслийн дэлгэрэнгүй <ArrowUpRight aria-hidden="true" size={16} />
        </span>
      </div>
    </li>
  );
}

import NextLink from "next/link";
import { Badge } from "@/components/badge";
import { DataTabs } from "@/components/data-tabs";
import { PageHead } from "@/components/page-head";
import { type ChangeLine, groupChanges } from "@/lib/data/changes";
import { getImportChanges, getLatestImportRun, scopeOf } from "@/lib/data/queries";
import { type District, getUnit, scopeLabel } from "@/lib/districts";
import { formatDate, formatMnt } from "@/lib/format";
import { DISCLAIMER, WHATS_NEW } from "@/lib/labels";
import { NO_LEVEL } from "@/lib/import/changes";
import { RISK_LEVELS } from "@/lib/signals/config";
import { RULE_TITLES } from "@/lib/signals/messages";
import { RULES } from "@/lib/signals/rules";

/** An import's clock time in Ulaanbaatar, as in the notice bar: "14:05". */
const TIME = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ulaanbaatar", hour: "2-digit", minute: "2-digit", hour12: false });

const stamp = (run: { asOfDate: Date; importedAt: Date }) => `${formatDate(run.asOfDate)} ${TIME.format(run.importedAt)}`;

const EMPTY = "m-0 rounded-xl border border-line bg-surface p-4 text-fg-muted shadow-card sm:p-6";

/** "MEDIUM>HIGH" as "Дунд → Өндөр", in the words the index card uses. */
function levelChange(ref: string): string {
  const label = (key: string) => (key === NO_LEVEL ? WHATS_NEW.noLevel : (RISK_LEVELS.find((l) => l.key === key)?.label ?? key));
  return ref.split(">").map(label).join(" → ");
}

/** What the entry points at, after its kind: a supplier and amount, a tender code, a rule's title, two levels. */
function detail(line: ChangeLine): string | null {
  if (line.kind === "RISK_LEVEL_CHANGED") return line.ref ? levelChange(line.ref) : null;
  const isSignal = line.kind === "SIGNAL_FIRED" || line.kind === "SIGNAL_CLEARED";
  const ref = isSignal && line.ref ? (RULE_TITLES[line.ref] ?? line.ref) : line.ref;
  const parts = [ref, line.amountMnt === null ? null : formatMnt(line.amountMnt)].filter((p) => p !== null);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * What changed, import by import, for one district or the whole city: the
 * rows and signals each import added to what the site showed before it.
 */
export async function ChangesPage({ district }: { district?: District }) {
  const [rows, run] = await Promise.all([getImportChanges(scopeOf(district)), getLatestImportRun()]);
  const groups = groupChanges(rows);
  const latestUnchanged = run && groups[0]?.importedAt.getTime() !== run.ranAt.getTime();
  const hasSignal = rows.changes.some((c) => c.kind === "SIGNAL_FIRED" || c.kind === "RISK_LEVEL_CHANGED");

  return (
    <div className="grid gap-8">
      <DataTabs current="/shinechlel" district={district} />
      <PageHead scope={scopeLabel(district)} title={WHATS_NEW.title}>
        <p className="m-0 max-w-[65ch]">{WHATS_NEW.intro}</p>
        <p className="m-0 max-w-[65ch] text-small text-fg-muted">
          {WHATS_NEW.caution}
          {hasSignal ? ` ${DISCLAIMER}` : ""}
        </p>
      </PageHead>

      {groups.length === 0 ? <p className={EMPTY}>{WHATS_NEW.empty}</p> : null}
      {groups.length > 0 && latestUnchanged ? (
        <p className="m-0 text-small text-fg-muted">{WHATS_NEW.unchanged(stamp({ asOfDate: run.asOfDate, importedAt: run.ranAt }))}</p>
      ) : null}

      {groups.map((group) => {
        const id = `import-${group.importedAt.getTime()}`;
        return (
          <section key={id} aria-labelledby={id} className="grid gap-3">
            <h2 id={id} className="m-0 flex flex-wrap items-baseline gap-x-3 text-h3">
              <time dateTime={group.importedAt.toISOString()} className="tabular-nums">
                {stamp(group)}
              </time>
              <span className="text-small font-normal text-fg-muted">{WHATS_NEW.count(group.count)}</span>
            </h2>
            <ul className="m-0 list-none overflow-hidden rounded-xl border border-line bg-surface p-0 shadow-card">
              {group.projects.map((project) => (
                <li key={project.id} className="grid gap-3 border-t border-line px-4 py-4 first:border-t-0 sm:px-6">
                  <div className="grid min-w-0 gap-1">
                    <h3 className="m-0 text-body font-semibold">
                      {project.slug ? (
                        <NextLink
                          href={`/tusul/${project.slug}`}
                          className="rounded-[2px] text-fg underline decoration-line-strong decoration-1 underline-offset-[3px] hover:decoration-link hover:decoration-2"
                        >
                          {project.name}
                        </NextLink>
                      ) : (
                        project.name
                      )}
                    </h3>
                    <p className="m-0 text-small text-fg-muted">
                      {project.id}
                      {district ? "" : ` · ${getUnit(project.districtCode)?.name ?? project.districtCode}`}
                    </p>
                  </div>
                  <ul className="m-0 grid list-none gap-2 p-0">
                    {project.lines.map((line, i) => {
                      const text = detail(line);
                      const category = line.kind === "SIGNAL_FIRED" ? RULES.find((r) => r.id === line.ref)?.category : undefined;
                      return (
                        <li key={i} className="grid gap-0.5 rounded-md border border-line bg-surface-muted px-3 py-2">
                          <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-small font-medium">
                            {WHATS_NEW.kinds[line.kind]}
                            {category ? <Badge state={category} /> : null}
                          </p>
                          {text ? <p className="m-0 text-small break-words text-fg-muted tabular-nums">{text}</p> : null}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

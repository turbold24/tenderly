/**
 * Who builds where: the companies that won work in each khoroo of a district,
 * as the nodes and links of a graph laid over the khoroo map (components/
 * khoroo-builders.tsx draws it). Pure.
 *
 * Read off the bidding network (bid-network.ts): a link there that is `won`
 * says the company won a bid for the project or tender, or holds a contract
 * for it. The khoroo is read from the project's or tender's name (lib/
 * khoroo.ts, khoroosFromName), as on the rest of the khoroo page. A name that
 * lists several khoroos counts in each; a name with none is left out and
 * counted in `unplaced`.
 *
 * The network carries the organizer's invitation lists, so this does too. It
 * is a drawing aid only: no signal, total or list uses it.
 */
import type { SignalCategory } from "@/generated/prisma/enums";
import { khoroosFromName } from "@/lib/khoroo";
import type { BidNetwork } from "./bid-network";

export type BuilderCompany = {
  id: string;
  /** Its page, or null for a company known only from the organizer's lists. */
  slug: string | null;
  name: string;
  /** Won projects and tenders that name a khoroo, and the khoroos they name (ascending). */
  projectCount: number;
  khoroos: number[];
  fired: SignalCategory | null;
};

export type BuilderKhoroo = {
  number: number;
  /** Won projects and tenders that name it, and the companies that won them. */
  projectCount: number;
  companyCount: number;
};

export type BuilderLink = {
  company: string;
  khoroo: number;
  /** Projects and tenders the company won in that khoroo. */
  projectCount: number;
};

export type KhorooBuilders = {
  companies: BuilderCompany[];
  /** Only the khoroos with at least one won project. */
  khoroos: BuilderKhoroo[];
  links: BuilderLink[];
  /** Won projects and tenders that name a khoroo, and those that name none. */
  placed: number;
  unplaced: number;
};

export function khorooBuilders(network: BidNetwork, khorooCount: number): KhorooBuilders {
  const khoroosOf = new Map(network.projects.map((p) => [p.id, khoroosFromName(p.name, khorooCount)]));
  const supplierOf = new Map(network.suppliers.map((s) => [s.id, s]));

  const links = new Map<string, BuilderLink>();
  const projectsOf = new Map<string, number>();
  const khorooProjects = new Map<number, Set<string>>();
  const won = new Set<string>();
  for (const l of network.links) {
    if (!l.won || !supplierOf.has(l.source)) continue;
    won.add(l.target);
    const numbers = khoroosOf.get(l.target) ?? [];
    if (numbers.length === 0) continue;
    projectsOf.set(l.source, (projectsOf.get(l.source) ?? 0) + 1);
    for (const number of numbers) {
      const key = `${l.source}|${number}`;
      const found = links.get(key);
      if (found) found.projectCount += 1;
      else links.set(key, { company: l.source, khoroo: number, projectCount: 1 });
      let set = khorooProjects.get(number);
      if (!set) khorooProjects.set(number, (set = new Set()));
      set.add(l.target);
    }
  }

  const all = [...links.values()];
  const companies = [...projectsOf].map(([id, projectCount]): BuilderCompany => {
    const s = supplierOf.get(id)!;
    return {
      id,
      slug: s.slug,
      name: s.name,
      projectCount,
      khoroos: all.filter((l) => l.company === id).map((l) => l.khoroo).sort((a, b) => a - b),
      fired: s.fired,
    };
  });
  const khoroos = [...khorooProjects]
    .map(([number, projects]): BuilderKhoroo => ({ number, projectCount: projects.size, companyCount: all.filter((l) => l.khoroo === number).length }))
    .sort((a, b) => a.number - b.number);
  const placed = [...won].filter((id) => (khoroosOf.get(id) ?? []).length > 0).length;

  return { companies, khoroos, links: all, placed, unplaced: won.size - placed };
}

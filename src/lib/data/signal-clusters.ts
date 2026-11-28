/**
 * Signal clusters: projects and the signal rules that fired on them, as the
 * nodes and links of a graph (components/signal-clusters.tsx draws it).
 * Projects with the same pattern of signals end up side by side. Pure.
 *
 * Only a FIRED signal makes a link. A project with none is left out and
 * counted in `withoutFired`.
 *
 * A rule that fires on most of the projects would tie every one of them to a
 * single node and turn the graph into a star. Such a rule is a hub: it keeps
 * its node and its count, and its links are marked not to be drawn. They still
 * say which projects it fired on, and they hold the projects with no other
 * signal next to it.
 *
 * The organizer's invitation lists (lib/data/organizer.ts) carry no signals
 * and have no part in this graph.
 */
import type { SignalCategory, SignalStatus } from "@/generated/prisma/enums";
import { RULE_TITLES } from "@/lib/signals/messages";

export type ClusterRow = {
  id: string;
  slug: string;
  name: string;
  signals: { ruleId: string; category: SignalCategory; status: SignalStatus }[];
};

export type ClusterProject = {
  id: string;
  kind: "project";
  slug: string;
  name: string;
  /** Fired signals, by category. */
  fired: Record<SignalCategory, number>;
  /** True when every rule that fired on it is a hub: it has no drawn line. */
  loose: boolean;
};

export type ClusterRule = {
  id: string;
  kind: "rule";
  ruleId: string;
  /** The rule's title. */
  name: string;
  category: SignalCategory;
  /** Projects it fired on. */
  projectCount: number;
  /** True when it fired on most projects: its links are not drawn. */
  hub: boolean;
};

export type ClusterLink = {
  /** A project node. */
  source: string;
  /** A rule node. */
  target: string;
  /** False for a hub's link. */
  drawn: boolean;
};

export type SignalClusters = {
  projects: ClusterProject[];
  rules: ClusterRule[];
  links: ClusterLink[];
  /** Projects left out because nothing fired on them. */
  withoutFired: number;
  /** Projects that have two or more fired rules in common with another project. */
  sharing: number;
};

/** A rule is a hub when it fired on more than this share of the projects in the graph... */
export const HUB_SHARE = 0.5;
/** ...and on at least this many: a handful of projects is not a star. */
export const HUB_MIN = 8;

const projectId = (id: string) => `p:${id}`;
const ruleNodeId = (ruleId: string) => `r:${ruleId}`;

export function buildSignalClusters(rows: ClusterRow[]): SignalClusters {
  const projects: ClusterProject[] = [];
  const rules = new Map<string, ClusterRule>();
  const links: ClusterLink[] = [];
  // How many projects fired each pair of rules: a pair seen twice is a shared pattern.
  const pairs = new Map<string, number>();
  const pairsOf = new Map<string, string[]>();

  for (const row of rows) {
    // One link per rule, whatever the rows hold.
    const fired = [...new Map(row.signals.filter((s) => s.status === "FIRED").map((s) => [s.ruleId, s])).values()];
    if (fired.length === 0) continue;
    const id = projectId(row.id);
    const count: Record<SignalCategory, number> = { ATTENTION: 0, DATA_GAP: 0 };
    for (const s of fired) {
      count[s.category] += 1;
      const target = ruleNodeId(s.ruleId);
      const rule = rules.get(target);
      if (rule) rule.projectCount += 1;
      else rules.set(target, { id: target, kind: "rule", ruleId: s.ruleId, name: RULE_TITLES[s.ruleId] ?? s.ruleId, category: s.category, projectCount: 1, hub: false });
      links.push({ source: id, target, drawn: true });
    }
    projects.push({ id, kind: "project", slug: row.slug, name: row.name, fired: count, loose: false });

    const ids = fired.map((s) => s.ruleId).sort();
    const own: string[] = [];
    for (let i = 0; i < ids.length; i += 1) {
      for (let j = i + 1; j < ids.length; j += 1) {
        const key = `${ids[i]}|${ids[j]}`;
        own.push(key);
        pairs.set(key, (pairs.get(key) ?? 0) + 1);
      }
    }
    pairsOf.set(id, own);
  }

  for (const rule of rules.values()) rule.hub = rule.projectCount >= HUB_MIN && rule.projectCount > HUB_SHARE * projects.length;
  const drawn = new Set<string>();
  for (const l of links) {
    l.drawn = !rules.get(l.target)!.hub;
    if (l.drawn) drawn.add(l.source);
  }
  for (const p of projects) p.loose = !drawn.has(p.id);

  return {
    projects,
    // The rule seen most first; the id settles a tie, so the order does not depend on the rows'.
    rules: [...rules.values()].sort((a, b) => b.projectCount - a.projectCount || a.ruleId.localeCompare(b.ruleId)),
    links,
    withoutFired: rows.length - projects.length,
    sharing: projects.filter((p) => pairsOf.get(p.id)!.some((key) => pairs.get(key)! >= 2)).length,
  };
}

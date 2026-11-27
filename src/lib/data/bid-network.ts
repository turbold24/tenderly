/**
 * The bidding network: companies and the projects or tenders they bid on or
 * hold a contract for, as the nodes and links of a graph (components/
 * bid-network.tsx draws it). Pure.
 *
 * Two layers. The curated rows (the suppliers the lists show) come first and
 * are never changed. The organizer's invitation lists (lib/data/organizer.ts)
 * are laid over them, and add only what the curated rows do not have:
 *
 * - An invitation the database has as a tender lands on that tender's project.
 *   When the database already lists that tender's bids, the invitation adds
 *   nothing: the curated list, with names, stands.
 * - Any other invitation is a node of its own, a tender without a page.
 * - A register number becomes the curated company it can be shown to be (see
 *   `aliases`), and otherwise a company known by its register number only.
 *
 * The second kind of curated node is the project, not the tender: a tender has
 * no page of its own, a contract is not always tied to one, and a re-tender of
 * the same project belongs with the first.
 */
import type { SignalCategory } from "@/generated/prisma/enums";
import type { OrganizerInvitation } from "./organizer";
import type { Supplier } from "./suppliers";

export type NetworkSupplier = {
  id: string;
  kind: "supplier";
  /** Its page, or null for a company known only from the organizer's lists. */
  slug: string | null;
  name: string;
  register: string | null;
  /** Projects and tenders it is linked to, and how many of those it won. */
  projectCount: number;
  wonCount: number;
  /** Curated rows only. */
  bidCount: number;
  contractCount: number;
  /** Digit string; "0" for a supplier with no curated contract. */
  amountMnt: string;
  /** 0–1: its contract total against the largest supplier's. Sizes the node. */
  weight: number;
  /** The category of its fired signal, if any. */
  fired: SignalCategory | null;
  blacklisted: boolean;
  /** True when it is on more than one project or tender, and meets another such company on one of them. */
  connected: boolean;
};

export type NetworkProject = {
  id: string;
  /** "project": a curated project with a page. "tender": an invitation from the organizer's lists. */
  kind: "project" | "tender";
  slug: string | null;
  name: string;
  /** Companies linked to it, and how many of those won. */
  supplierCount: number;
  winnerCount: number;
  complaintCount: number;
  /** True when at least two of its companies are on more than one project or tender: where repeat bidders meet. */
  connected: boolean;
};

export type NetworkLink = {
  source: string;
  target: string;
  /** True when the supplier won a bid for the project or holds a contract for it. */
  won: boolean;
};

export type BidNetwork = { suppliers: NetworkSupplier[]; projects: NetworkProject[]; links: NetworkLink[] };

/** A curated tender, as far as the organizer layer needs it. */
export type TenderLink = {
  id: string;
  /** The invitation number its notes record (organizer.ts, invitationOf). */
  invitation: string | null;
  project: { id: string; slug: string; name: string };
  complaintCount: number;
};

export type NetworkExtras = {
  /** Every curated tender, of every district: an invitation outside the scope still finds its project. */
  tenders?: TenderLink[];
  invitations?: OrganizerInvitation[];
  /** Register numbers with a blacklist entry. */
  blacklist?: string[];
};

const supplierId = (s: Supplier) => `s:${s.identity.key}`;

/**
 * Register number → curated supplier, for suppliers the documents name without
 * one. Shown, not guessed: the invitation and the curated tender are the same
 * tender, and either both list exactly one participant, or both name exactly
 * one winner. A register that would point at two suppliers, or a supplier at
 * two registers, is left out.
 */
export function aliases(suppliers: Supplier[], tenders: TenderLink[], invitations: OrganizerInvitation[]): Map<string, string> {
  const bidders = new Map<string, Set<string>>();
  const winners = new Map<string, Set<string>>();
  const add = (map: Map<string, Set<string>>, tenderId: string | null, id: string) => {
    if (!tenderId) return;
    let set = map.get(tenderId);
    if (!set) map.set(tenderId, (set = new Set()));
    set.add(id);
  };
  for (const s of suppliers) {
    if (s.identity.register) continue;
    for (const b of s.bids) {
      add(bidders, b.tenderId, supplierId(s));
      if (b.isWinner) add(winners, b.tenderId, supplierId(s));
    }
    for (const c of s.contracts) add(winners, c.tenderId, supplierId(s));
  }
  // A tender where a supplier with a register also bid or won is not a clean one-to-one.
  const mixed = new Set(suppliers.filter((s) => s.identity.register).flatMap((s) => [...s.bids.map((b) => b.tenderId), ...s.contracts.map((c) => c.tenderId)]));

  const tenderOf = new Map(tenders.flatMap((t) => (t.invitation ? [[t.invitation, t.id] as const] : [])));
  const pairs = new Map<string, Set<string>>();
  const pair = (register: string, id: string) => {
    let set = pairs.get(register);
    if (!set) pairs.set(register, (set = new Set()));
    set.add(id);
  };
  const only = <T,>(set: Iterable<T> | undefined): T | null => {
    const items = [...(set ?? [])];
    return items.length === 1 ? items[0]! : null;
  };
  for (const inv of invitations) {
    const tenderId = tenderOf.get(inv.id);
    if (!tenderId || mixed.has(tenderId)) continue;
    const soleBidder = only(bidders.get(tenderId));
    if (soleBidder && inv.participants.length === 1 && inv.others === 0) pair(inv.participants[0]!, soleBidder);
    const soleWinner = only(winners.get(tenderId));
    if (soleWinner && inv.winners.length === 1) pair(inv.winners[0]!, soleWinner);
  }

  const registersOf = new Map<string, number>();
  for (const ids of pairs.values()) if (ids.size === 1) for (const id of ids) registersOf.set(id, (registersOf.get(id) ?? 0) + 1);
  const result = new Map<string, string>();
  for (const [register, ids] of pairs) {
    const id = only(ids);
    if (id && registersOf.get(id) === 1) result.set(register, id);
  }
  return result;
}

export function buildBidNetwork(suppliers: Supplier[], extras: NetworkExtras = {}): BidNetwork {
  const tenders = extras.tenders ?? [];
  const invitations = extras.invitations ?? [];
  const largest = suppliers.reduce((max, s) => (s.contractAmountMnt > max ? s.contractAmountMnt : max), 0n);
  const blacklist = new Set(extras.blacklist ?? []);

  const supplierNodes = new Map<string, NetworkSupplier>();
  const projects = new Map<string, NetworkProject>();
  const links = new Map<string, NetworkLink>();

  const complaintsOf = new Map<string, number>();
  for (const t of tenders) complaintsOf.set(t.project.id, (complaintsOf.get(t.project.id) ?? 0) + t.complaintCount);

  const projectNode = (project: { id: string; slug: string; name: string }): string => {
    const id = `p:${project.id}`;
    if (!projects.has(id)) {
      projects.set(id, {
        id,
        kind: "project",
        slug: project.slug,
        name: project.name,
        supplierCount: 0,
        winnerCount: 0,
        complaintCount: complaintsOf.get(project.id) ?? 0,
        connected: false,
      });
    }
    return id;
  };
  const link = (source: string, target: string, won: boolean) => {
    const key = `${source}|${target}`;
    const found = links.get(key);
    if (found) found.won ||= won;
    else links.set(key, { source, target, won });
  };

  // ---- The curated layer.
  const curatedTenders = new Set<string>();
  for (const s of suppliers) {
    if (s.bids.length + s.contracts.length === 0) continue;
    const id = supplierId(s);
    supplierNodes.set(id, {
      id,
      kind: "supplier",
      slug: s.identity.slug,
      name: s.name,
      register: s.identity.register,
      projectCount: 0,
      wonCount: 0,
      bidCount: s.bids.length,
      contractCount: s.contracts.length,
      amountMnt: s.contractAmountMnt.toString(),
      // Thousandths: enough for a radius, and safe for amounts beyond 2^53.
      weight: largest === 0n ? 0 : Number((s.contractAmountMnt * 1000n) / largest) / 1000,
      fired: s.signal.status === "FIRED" ? s.signal.category : null,
      blacklisted: s.identity.register !== null && blacklist.has(s.identity.register),
      connected: false,
    });
    for (const b of s.bids) {
      curatedTenders.add(b.tenderId);
      link(id, projectNode(b.tender.project), b.isWinner);
    }
    for (const c of s.contracts) link(id, projectNode(c.project), true);
  }

  // ---- The organizer's layer.
  const tenderOf = new Map(tenders.flatMap((t) => (t.invitation ? [[t.invitation, t] as const] : [])));
  const byRegister = new Map<string, string>([
    ...aliases(suppliers, tenders, invitations),
    ...suppliers.flatMap((s) => (s.identity.register ? [[s.identity.register, supplierId(s)] as const] : [])),
  ]);
  for (const [register, id] of byRegister) {
    const node = supplierNodes.get(id);
    if (!node) continue;
    node.register ??= register;
    node.blacklisted ||= blacklist.has(register);
  }
  const companyNode = (register: string): string => {
    const known = byRegister.get(register);
    if (known && supplierNodes.has(known)) return known;
    const id = `o:${register}`;
    if (!supplierNodes.has(id)) {
      supplierNodes.set(id, {
        id,
        kind: "supplier",
        slug: null,
        name: `РД ${register}`,
        register,
        projectCount: 0,
        wonCount: 0,
        bidCount: 0,
        contractCount: 0,
        amountMnt: "0",
        weight: 0,
        fired: null,
        blacklisted: blacklist.has(register),
        connected: false,
      });
    }
    return id;
  };
  for (const inv of invitations) {
    const tender = tenderOf.get(inv.id);
    if (tender && curatedTenders.has(tender.id)) continue;
    let target: string;
    if (tender) {
      target = projectNode(tender.project);
    } else {
      target = `t:${inv.id}`;
      projects.set(target, { id: target, kind: "tender", slug: null, name: inv.name, supplierCount: 0, winnerCount: 0, complaintCount: 0, connected: false });
    }
    const winners = new Set(inv.winners);
    for (const register of inv.participants) link(companyNode(register), target, winners.has(register));
  }

  // ---- Counts, from the links.
  for (const l of links.values()) {
    const s = supplierNodes.get(l.source)!;
    const p = projects.get(l.target)!;
    s.projectCount += 1;
    p.supplierCount += 1;
    if (l.won) {
      s.wonCount += 1;
      p.winnerCount += 1;
    }
  }
  // Where repeat bidders meet: a project with two or more companies that appear elsewhere too, and those companies.
  const repeat = (l: NetworkLink) => supplierNodes.get(l.source)!.projectCount > 1;
  const repeats = new Map<string, number>();
  for (const l of links.values()) if (repeat(l)) repeats.set(l.target, (repeats.get(l.target) ?? 0) + 1);
  for (const [id, count] of repeats) if (count >= 2) projects.get(id)!.connected = true;
  for (const l of links.values()) if (repeat(l) && projects.get(l.target)!.connected) supplierNodes.get(l.source)!.connected = true;

  return { suppliers: [...supplierNodes.values()], projects: [...projects.values()], links: [...links.values()] };
}

/**
 * One company's neighbourhood: itself, the projects and tenders it is linked
 * to, and every other company linked to those. Null when the company is not in
 * the network. Counts on the nodes stay those of the whole network.
 */
export function egoNetwork(network: BidNetwork, supplierNodeId: string): BidNetwork | null {
  if (!network.suppliers.some((s) => s.id === supplierNodeId)) return null;
  const targets = new Set(network.links.filter((l) => l.source === supplierNodeId).map((l) => l.target));
  const links = network.links.filter((l) => targets.has(l.target));
  const sources = new Set(links.map((l) => l.source));
  return {
    suppliers: network.suppliers.filter((s) => sources.has(s.id)),
    projects: network.projects.filter((p) => targets.has(p.id)),
    links,
  };
}

/** The node id of a curated supplier (the id `buildBidNetwork` gives it). */
export const supplierNodeId = supplierId;

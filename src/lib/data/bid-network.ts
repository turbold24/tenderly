/**
 * The bidding network: suppliers and the projects they bid on or hold a
 * contract for, as the nodes and links of a graph (components/bid-network.tsx
 * draws it). Pure, and built from the same suppliers the lists show, so the
 * graph and the lists never disagree.
 *
 * The second kind of node is the project, not the tender: a tender has no page
 * of its own, a contract is not always tied to one, and a re-tender of the same
 * project belongs with the first.
 */
import type { SignalCategory } from "@/generated/prisma/enums";
import type { Supplier } from "./suppliers";

export type NetworkSupplier = {
  id: string;
  kind: "supplier";
  slug: string;
  name: string;
  /** Projects it is linked to, and how many of those it won. */
  projectCount: number;
  wonCount: number;
  bidCount: number;
  contractCount: number;
  /** Digit string; "0" for a supplier that only bid. */
  amountMnt: string;
  /** 0–1: its contract total against the largest supplier's. Sizes the node. */
  weight: number;
  /** The category of its fired signal, if any. */
  fired: SignalCategory | null;
};

export type NetworkProject = {
  id: string;
  kind: "project";
  slug: string;
  name: string;
  /** Suppliers linked to it, and how many of those won. */
  supplierCount: number;
  winnerCount: number;
};

export type NetworkLink = {
  source: string;
  target: string;
  /** True when the supplier won a bid for the project or holds a contract for it. */
  won: boolean;
};

export type BidNetwork = { suppliers: NetworkSupplier[]; projects: NetworkProject[]; links: NetworkLink[] };

export function buildBidNetwork(suppliers: Supplier[]): BidNetwork {
  const largest = suppliers.reduce((max, s) => (s.contractAmountMnt > max ? s.contractAmountMnt : max), 0n);
  const projects = new Map<string, NetworkProject>();
  const links: NetworkLink[] = [];
  const supplierNodes: NetworkSupplier[] = [];

  for (const s of suppliers) {
    // One link per project, however many bids or contracts tie the two.
    const mine = new Map<string, { project: { id: string; slug: string; name: string }; won: boolean }>();
    const touch = (project: { id: string; slug: string; name: string }, won: boolean) => {
      const link = mine.get(project.id);
      if (link) link.won ||= won;
      else mine.set(project.id, { project, won });
    };
    for (const b of s.bids) touch(b.tender.project, b.isWinner);
    for (const c of s.contracts) touch(c.project, true);
    if (mine.size === 0) continue;

    const id = `s:${s.identity.key}`;
    let wonCount = 0;
    for (const { project, won } of mine.values()) {
      const projectId = `p:${project.id}`;
      let node = projects.get(projectId);
      if (!node) {
        node = { id: projectId, kind: "project", slug: project.slug, name: project.name, supplierCount: 0, winnerCount: 0 };
        projects.set(projectId, node);
      }
      node.supplierCount += 1;
      if (won) {
        node.winnerCount += 1;
        wonCount += 1;
      }
      links.push({ source: id, target: projectId, won });
    }
    supplierNodes.push({
      id,
      kind: "supplier",
      slug: s.identity.slug,
      name: s.name,
      projectCount: mine.size,
      wonCount,
      bidCount: s.bids.length,
      contractCount: s.contracts.length,
      amountMnt: s.contractAmountMnt.toString(),
      // Thousandths: enough for a radius, and safe for amounts beyond 2^53.
      weight: largest === 0n ? 0 : Number((s.contractAmountMnt * 1000n) / largest) / 1000,
      fired: s.signal.status === "FIRED" ? s.signal.category : null,
    });
  }

  return { suppliers: supplierNodes, projects: [...projects.values()], links };
}

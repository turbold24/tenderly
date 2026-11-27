import { describe, expect, it } from "vitest";
import { buildBidNetwork } from "@/lib/data/bid-network";
import { type SupplierBid, type SupplierContract, buildSuppliers } from "@/lib/data/suppliers";

const doc = (id: string) => ({ id, title: id, url: `https://example.org/${id}` }) as SupplierContract["sourceDocument"];
const project = (n: number) => ({ id: `P-${n}`, slug: `p-${n}`, name: `Project ${n}` });

let seq = 0;

const contractRow = (projectNo: number, name: string, amountMnt: bigint) => {
  seq += 1;
  return {
    id: seq,
    projectId: `P-${projectNo}`,
    project: project(projectNo),
    tenderId: null,
    supplierRegister: null,
    registerSourceDocumentId: null,
    registerSourceDocument: null,
    supplierName: name,
    amountMnt,
    sourceDocumentId: `C-${seq}`,
    sourcePage: null,
    sourceDocument: doc(`C-${seq}`),
    verificationStatus: "VERIFIED",
  } as unknown as SupplierContract;
};

const bidRow = (projectNo: number, name: string, isWinner = false, tender = `T-${projectNo}`) => {
  seq += 1;
  return {
    id: seq,
    tenderId: tender,
    supplierRegister: null,
    registerSourceDocumentId: null,
    registerSourceDocument: null,
    supplierName: name,
    isWinner,
    sourceDocument: doc(`B-${seq}`),
    tender: { id: tender, tenderCode: null, verificationStatus: "VERIFIED", project: project(projectNo) },
  } as unknown as SupplierBid;
};

describe("bid network", () => {
  const network = buildBidNetwork(
    buildSuppliers({
      contracts: [contractRow(1, "Альфа ХХК", 4000n), contractRow(3, "Бета ХХК", 1000n)],
      bids: [
        bidRow(1, "Альфа ХХК", true),
        bidRow(1, "Бета ХХК"),
        bidRow(2, "Альфа ХХК"),
        // A re-tender of project 2: the same supplier, the same project, one link.
        bidRow(2, "Альфа ХХК", false, "T-2b"),
        bidRow(2, "Гамма ХХК"),
      ],
    }),
  );
  const supplier = (name: string) => network.suppliers.find((s) => s.name === name)!;
  const linkOf = (name: string, projectNo: number) => network.links.find((l) => l.source === supplier(name).id && l.target === `p:P-${projectNo}`);

  it("has a node per supplier and per project they touch", () => {
    expect(network.suppliers.map((s) => s.name).sort()).toEqual(["Альфа ХХК", "Бета ХХК", "Гамма ХХК"]);
    expect(network.projects.map((p) => p.id).sort()).toEqual(["p:P-1", "p:P-2", "p:P-3"]);
  });

  it("links a supplier to a project once, however many bids and contracts tie them", () => {
    expect(network.links).toHaveLength(5);
    expect(network.links.filter((l) => l.source === supplier("Альфа ХХК").id)).toHaveLength(2);
    expect(supplier("Альфа ХХК")).toMatchObject({ projectCount: 2, wonCount: 1, bidCount: 3, contractCount: 1 });
  });

  it("marks a link won for a winning bid or a contract, also one with no bid", () => {
    expect(linkOf("Альфа ХХК", 1)?.won).toBe(true);
    expect(linkOf("Альфа ХХК", 2)?.won).toBe(false);
    expect(linkOf("Бета ХХК", 1)?.won).toBe(false);
    expect(linkOf("Бета ХХК", 3)?.won).toBe(true);
    expect(network.projects.find((p) => p.id === "p:P-1")).toMatchObject({ supplierCount: 2, winnerCount: 1 });
  });

  it("weighs a supplier by its contract total against the largest", () => {
    expect(supplier("Альфа ХХК").weight).toBe(1);
    expect(supplier("Бета ХХК").weight).toBe(0.25);
    expect(supplier("Гамма ХХК")).toMatchObject({ weight: 0, amountMnt: "0", fired: null });
  });

  it("is empty when there are no suppliers", () => {
    expect(buildBidNetwork([])).toEqual({ suppliers: [], projects: [], links: [] });
  });
});

import { describe, expect, it } from "vitest";
import { type TenderLink, aliases, buildBidNetwork, egoNetwork } from "@/lib/data/bid-network";
import { type OrganizerInvitation, invitationOf, parseInvitationRows } from "@/lib/data/organizer";
import { type SupplierBid, type SupplierContract, buildSuppliers } from "@/lib/data/suppliers";

const doc = (id: string) => ({ id, title: id, url: `https://example.org/${id}` }) as SupplierContract["sourceDocument"];
const project = (n: number) => ({ id: `P-${n}`, slug: `p-${n}`, name: `Project ${n}` });

let seq = 0;

const contractRow = (projectNo: number, name: string, amountMnt: bigint, tender: string | null = null) => {
  seq += 1;
  return {
    id: seq,
    projectId: `P-${projectNo}`,
    project: project(projectNo),
    tenderId: tender,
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

  it("cuts one company's neighbourhood: its projects and everyone on them", () => {
    const ego = egoNetwork(network, supplier("Гамма ХХК").id)!;
    expect(ego.projects.map((p) => p.id)).toEqual(["p:P-2"]);
    expect(ego.suppliers.map((s) => s.name).sort()).toEqual(["Альфа ХХК", "Гамма ХХК"]);
    expect(ego.links).toHaveLength(2);
    expect(egoNetwork(network, "s:nobody")).toBeNull();
  });
});

// ------------------------------------------------------- the organizer's layer

const invitation = (id: string, participants: string[], winners: string[] = [], over: Partial<OrganizerInvitation> = {}): OrganizerInvitation => ({
  id,
  code: id.split("/").slice(0, 2).join("/"),
  name: `Tender ${id}`,
  district: "BZD",
  year: 2026,
  winners,
  participants,
  others: 0,
  ...over,
});
const tenderLink = (id: string, projectNo: number, inv: string | null): TenderLink => ({ id, invitation: inv, project: project(projectNo), complaintCount: 0 });

describe("bid network with the organizer's invitations", () => {
  // Project 1: one named bidder, who won. Project 2: two named bidders. Project 3: a tender with no bid rows.
  const suppliers = buildSuppliers({
    contracts: [contractRow(1, "Альфа ХХК", 4000n, "T-1")],
    bids: [bidRow(1, "Альфа ХХК", true), bidRow(2, "Бета ХХК"), bidRow(2, "Гамма ХХК")],
  });
  const tenders = [tenderLink("T-1", 1, "A/1/01/01"), tenderLink("T-2", 2, "A/2/01/01"), tenderLink("T-3", 3, "A/3/01/01")];
  const invitations = [
    invitation("A/1/01/01", ["1111111"], ["1111111"]),
    invitation("A/2/01/01", ["2222222", "3333333"]),
    invitation("A/3/01/01", ["1111111", "4444444"], ["4444444"]),
    invitation("A/9/01/01", ["4444444", "5555555"], ["5555555"]),
  ];
  const network = buildBidNetwork(suppliers, { tenders, invitations, blacklist: ["5555555"] });
  const byName = (name: string) => network.suppliers.find((s) => s.name === name)!;
  const targetsOf = (name: string) => network.links.filter((l) => l.source === byName(name).id).map((l) => l.target).sort();

  it("learns a register only where the invitation and the curated tender name one and the same company", () => {
    const found = aliases(suppliers, tenders, invitations);
    expect([...found]).toEqual([["1111111", byName("Альфа ХХК").id]]);
  });

  it("adds nothing to a tender whose bids are already curated", () => {
    expect(network.projects.find((p) => p.id === "p:P-2")).toMatchObject({ supplierCount: 2 });
    expect(network.suppliers.some((s) => s.register === "2222222" || s.register === "3333333")).toBe(false);
  });

  it("puts an invitation the database has as a tender on that tender's project", () => {
    expect(network.projects.find((p) => p.id === "p:P-3")).toMatchObject({ kind: "project", slug: "p-3", supplierCount: 2, winnerCount: 1 });
    // The curated company is found by the register it was shown to have.
    expect(targetsOf("Альфа ХХК")).toEqual(["p:P-1", "p:P-3"]);
    expect(byName("Альфа ХХК")).toMatchObject({ register: "1111111", projectCount: 2, wonCount: 1 });
  });

  it("makes any other invitation a tender without a page, and its companies nodes known by register", () => {
    expect(network.projects.find((p) => p.id === "t:A/9/01/01")).toMatchObject({ kind: "tender", slug: null, supplierCount: 2, winnerCount: 1 });
    expect(byName("РД 4444444")).toMatchObject({ slug: null, projectCount: 2, wonCount: 1, blacklisted: false });
    expect(byName("РД 5555555")).toMatchObject({ slug: null, projectCount: 1, wonCount: 1, blacklisted: true });
  });

  it("marks where repeat bidders meet: a project with two companies that appear elsewhere, and those companies", () => {
    const connected = (id: string) => network.projects.find((p) => p.id === id)!.connected;
    expect([connected("p:P-1"), connected("p:P-2"), connected("p:P-3"), connected("t:A/9/01/01")]).toEqual([false, false, true, false]);
    expect([byName("Альфа ХХК").connected, byName("РД 4444444").connected]).toEqual([true, true]);
    expect([byName("Бета ХХК").connected, byName("РД 5555555").connected]).toEqual([false, false]);
  });

  it("does not learn a register that would point at two suppliers", () => {
    const clash = [...invitations, invitation("A/2/01/01", ["1111111"], ["1111111"])];
    const two = buildSuppliers({ contracts: [], bids: [bidRow(1, "Альфа ХХК", true), bidRow(2, "Бета ХХК", true)] });
    expect(aliases(two, tenders, clash.slice(0, 1).concat(clash.slice(-1))).size).toBe(0);
  });
});

describe("organizer invitation rows", () => {
  const row = (over: Record<string, string>) => ({
    "Урилгын дугаар": "БЗДХААА/20260101023/03/01",
    "Тендерийн код": "БЗДХААА/20260101023",
    "Тендерийн нэр": "Тендер",
    "Багцын нэр": "Багц  нэг",
    "Захиалагч": "Баянзүрх дүүргийн худалдан авах ажиллагааны алба",
    "Тендерийн он": "2026",
    "Ялагчийн регистр": "6738958",
    "Оролцогчдын регистр": "6738958; 5012345",
    ...over,
  });

  it("keeps a district office's invitation with its legal-entity registers", () => {
    expect(parseInvitationRows([row({})])).toEqual([
      { id: "БЗДХААА/20260101023/03/01", code: "БЗДХААА/20260101023", name: "Багц нэг", district: "BZD", year: 2026, winners: ["6738958"], participants: ["6738958", "5012345"], others: 0 },
    ]);
  });

  it("drops a citizen's or a foreign register, and counts it", () => {
    const [inv] = parseInvitationRows([row({ "Оролцогчдын регистр": "6738958; УК90010112; 91152501MA0Q" })]);
    expect(inv).toMatchObject({ participants: ["6738958"], others: 2 });
  });

  it("leaves out other procuring entities, rows without a legal-entity participant, and repeats", () => {
    const rows = [
      row({ "Захиалагч": "Хөвсгөл аймгийн Баянзүрх сумын засаг даргын тамгын газар" }),
      row({ "Урилгын дугаар": "X/1/01/01", "Оролцогчдын регистр": "", "Ялагчийн регистр": "" }),
      row({ "Урилгын дугаар": "X/2/01/01", "Оролцогчдын регистр": "УК90010112", "Ялагчийн регистр": "" }),
      row({ "Урилгын дугаар": "X/3/01/01" }),
      row({ "Урилгын дугаар": "X/3/01/01" }),
    ];
    expect(parseInvitationRows(rows).map((i) => i.id)).toEqual(["X/3/01/01"]);
  });

  it("reads the invitation number from a tender row's notes", () => {
    expect(invitationOf("Урилгын дугаар: БЗДХААА/20260101023/03/01. tender.gov.mn багцын төлөв")).toBe("БЗДХААА/20260101023/03/01");
    expect(invitationOf("Тайлбар")).toBeNull();
    expect(invitationOf(null)).toBeNull();
  });
});

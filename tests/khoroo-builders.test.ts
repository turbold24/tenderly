import { describe, expect, it } from "vitest";
import type { BidNetwork, NetworkProject, NetworkSupplier } from "@/lib/data/bid-network";
import { khorooBuilders } from "@/lib/data/khoroo-builders";

const supplier = (id: string, slug: string | null = id): NetworkSupplier => ({
  id,
  kind: "supplier",
  slug,
  name: id,
  register: null,
  projectCount: 0,
  wonCount: 0,
  bidCount: 0,
  contractCount: 0,
  amountMnt: "0",
  weight: 0,
  fired: null,
  blacklisted: false,
  connected: false,
});
const project = (id: string, name: string, kind: NetworkProject["kind"] = "project"): NetworkProject => ({
  id,
  kind,
  slug: kind === "project" ? id : null,
  name,
  supplierCount: 0,
  winnerCount: 0,
  complaintCount: 0,
  connected: false,
});

const network: BidNetwork = {
  suppliers: [supplier("alpha"), supplier("beta"), supplier("o:1234567", null)],
  projects: [
    project("p1", "3 дугаар хороо, тоглоомын талбай"),
    project("p2", "7-р хороо, явган зам"),
    project("p3", "3, 7 дугаар хороо, гэрэлтүүлэг"),
    project("p4", "Дүүргийн төв зам"),
    project("t5", "7-р хороо 10-р байрны дээвэр", "tender"),
  ],
  links: [
    { source: "alpha", target: "p1", won: true },
    { source: "alpha", target: "p2", won: true },
    { source: "alpha", target: "p3", won: true },
    { source: "alpha", target: "p4", won: true },
    { source: "beta", target: "p1", won: false },
    { source: "beta", target: "p2", won: true },
    { source: "o:1234567", target: "t5", won: true },
  ],
};

describe("who builds where", () => {
  const built = khorooBuilders(network, 43);
  const company = (id: string) => built.companies.find((c) => c.id === id)!;
  const link = (id: string, khoroo: number) => built.links.find((l) => l.company === id && l.khoroo === khoroo);

  it("ties a company to each khoroo it won in, once, with the number of projects", () => {
    expect(company("alpha")).toMatchObject({ projectCount: 3, khoroos: [3, 7] });
    expect(link("alpha", 3)?.projectCount).toBe(2);
    expect(link("alpha", 7)?.projectCount).toBe(2);
  });

  it("leaves out a bid that did not win", () => {
    expect(company("beta")).toMatchObject({ projectCount: 1, khoroos: [7] });
    expect(link("beta", 3)).toBeUndefined();
  });

  it("carries a company from the organizer's lists, without a page", () => {
    expect(company("o:1234567")).toMatchObject({ slug: null, khoroos: [7] });
  });

  it("counts a khoroo's projects once each, and its companies", () => {
    expect(built.khoroos).toEqual([
      { number: 3, projectCount: 2, companyCount: 1 },
      { number: 7, projectCount: 3, companyCount: 3 },
    ]);
  });

  it("counts apart the won projects whose name gives no khoroo", () => {
    expect(built).toMatchObject({ placed: 4, unplaced: 1 });
  });

  it("is empty for a network with nothing won", () => {
    expect(khorooBuilders({ suppliers: [supplier("alpha")], projects: [project("p1", "3 дугаар хороо")], links: [{ source: "alpha", target: "p1", won: false }] }, 43)).toEqual({
      companies: [],
      khoroos: [],
      links: [],
      placed: 0,
      unplaced: 0,
    });
  });
});

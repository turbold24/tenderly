import { describe, expect, it } from "vitest";
import { getDistrict, switchScopePath } from "@/lib/districts";
import { buildSearchIndex, searchEntries } from "@/lib/search";

const index = buildSearchIndex({
  projects: [
    { slug: "bzd-2026-001", id: "BZD-2026-001", name: "14-р хорооны цэцэрлэгийн барилга", districtName: "Баянзүрх" },
    { slug: "bzd-2026-002", id: "BZD-2026-002", name: "Авто замын засвар", districtName: null },
  ],
  suppliers: [
    { slug: "rd-1234567", names: ["Булган Өндөр ХХК", "Булган өндөр"], register: "1234567" },
    { slug: "n-abc", names: ["Замын Од ХХК"], register: null },
    { slug: "n-none", names: [], register: null },
  ],
  tenders: [
    { tenderCode: "БЗД/202601001", project: { slug: "bzd-2026-001", name: "14-р хорооны цэцэрлэгийн барилга" } },
    { tenderCode: " БЗД/202601001 ", project: { slug: "bzd-2026-001", name: "14-р хорооны цэцэрлэгийн барилга" } },
    { tenderCode: "БЗД/202601001", project: { slug: "bzd-2026-002", name: "Авто замын засвар" } },
    { tenderCode: null, project: { slug: "bzd-2026-002", name: "Авто замын засвар" } },
  ],
});

const labels = (query: string) => {
  const found = searchEntries(index, query);
  return { project: found.project.map((e) => e.label), supplier: found.supplier.map((e) => e.label), tender: found.tender.map((e) => e.label) };
};

describe("buildSearchIndex", () => {
  it("has one entry per project, per named supplier and per tender code of a project", () => {
    expect(index.filter((e) => e.kind === "project")).toHaveLength(2);
    expect(index.filter((e) => e.kind === "supplier")).toHaveLength(2);
    expect(index.filter((e) => e.kind === "tender").map((e) => e.href)).toEqual(["/tusul/bzd-2026-001#tender", "/tusul/bzd-2026-002#tender"]);
  });

  it("says where each entry is", () => {
    expect(index[0]).toMatchObject({ detail: "BZD-2026-001 · Баянзүрх дүүрэг", href: "/tusul/bzd-2026-001" });
    expect(index[1]?.detail).toBe("BZD-2026-002");
    expect(index.find((e) => e.label === "Замын Од ХХК")).toMatchObject({ detail: "Регистрийн дугааргүй", href: "/niiluulegch/n-abc" });
  });
});

describe("searchEntries", () => {
  it("finds nothing for an empty query", () => {
    expect(labels("   ")).toEqual({ project: [], supplier: [], tender: [] });
  });

  it("ignores case and finds a project by number", () => {
    expect(labels("bzd-2026-002").project).toEqual(["Авто замын засвар"]);
    expect(labels("ЦЭЦЭРЛЭГ").project).toEqual(["14-р хорооны цэцэрлэгийн барилга"]);
  });

  it("finds a supplier by register and by any spelling", () => {
    expect(labels("1234567").supplier).toEqual(["Булган Өндөр ХХК"]);
    expect(labels("булган  өндөр").supplier).toEqual(["Булган Өндөр ХХК"]);
  });

  it("needs every word, in any order", () => {
    expect(labels("засвар авто").project).toEqual(["Авто замын засвар"]);
    expect(labels("засвар цэцэрлэг").project).toEqual([]);
  });

  it("searches all kinds at once and puts a leading match first", () => {
    const found = labels("зам");
    expect(found.project).toEqual(["Авто замын засвар"]);
    expect(found.supplier).toEqual(["Замын Од ХХК"]);
    expect(labels("бзд").tender).toHaveLength(2);
  });

  it("keeps at most the given number of each kind", () => {
    expect(searchEntries(index, "бзд", 1).tender).toHaveLength(1);
  });
});

describe("switchScopePath", () => {
  const bzd = getDistrict("BZD");
  const sbd = getDistrict("SBD");

  it("keeps a list page across scopes", () => {
    expect(switchScopePath("/niiluulegch", bzd)).toBe("/duureg/bzd/niiluulegch");
    expect(switchScopePath("/duureg/bzd/tusul", undefined)).toBe("/tusul");
    expect(switchScopePath("/duureg/bzd/gazriin-zurag", sbd)).toBe("/duureg/sbd/gazriin-zurag");
    expect(switchScopePath("/dutuu", bzd)).toBe("/duureg/bzd/dutuu");
    expect(switchScopePath("/duureg/bzd/dutuu", undefined)).toBe("/dutuu");
  });

  it("opens the scope's overview from any other page", () => {
    expect(switchScopePath("/", bzd)).toBe("/duureg/bzd");
    expect(switchScopePath("/tusul/bzd-2026-001", bzd)).toBe("/duureg/bzd");
    expect(switchScopePath("/duureg/bzd", undefined)).toBe("/aimag/ulaanbaatar");
    expect(switchScopePath("/", undefined)).toBe("/aimag/ulaanbaatar");
    expect(switchScopePath("/aimag/ulaanbaatar", bzd)).toBe("/duureg/bzd");
    expect(switchScopePath("/aimag/ulaanbaatar", undefined)).toBe("/aimag/ulaanbaatar");
  });

  it("opens a district's coverage page from the methodology page", () => {
    expect(switchScopePath("/argachlal", bzd)).toBe("/duureg/bzd/burdel");
  });

  it("carries the step filter between project lists only", () => {
    expect(switchScopePath("/tusul", bzd, "?alkham=tender")).toBe("/duureg/bzd/tusul?alkham=tender");
    expect(switchScopePath("/duureg/bzd/tusul", undefined, "?alkham=contract&x=1")).toBe("/tusul?alkham=contract");
    expect(switchScopePath("/niiluulegch", bzd, "?alkham=tender")).toBe("/duureg/bzd/niiluulegch");
    expect(switchScopePath("/tusul", bzd, "")).toBe("/duureg/bzd/tusul");
  });

  it("stays put when the scope does not change", () => {
    expect(switchScopePath("/argachlal", undefined)).toBe("/argachlal");
    expect(switchScopePath("/duureg/bzd/burdel", bzd)).toBe("/duureg/bzd/burdel");
  });
});

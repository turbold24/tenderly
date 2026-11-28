import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { formatIssue } from "@/lib/import/errors";
import { validateDatasetDir } from "@/lib/import/read";
import { ROW_SCHEMAS } from "@/lib/import/schemas";
import { EXAMPLE_PREFIX } from "@/lib/import/tables";
import { type Dataset, validateDataset } from "@/lib/import/validate";
import {
  SAMPLE_DIR,
  TEMPLATE_DIR,
  appendRow,
  expectOnlyIssue,
  issuesOf,
  removeRows,
  sampleRaw,
  setCell,
} from "./helpers";

// Sample sheet rows referenced below (rows 1–7 are the template's title,
// header, description and ЖИШЭЭ example rows; sample data starts on row 8):
//   admin_units:      SAMPLE-BZD 8, -01 9, -02 10, -03 11
//   source_documents: SAMPLE-SRC-0nn on row 11 + nn (SRC-001 = row 12)
//   projects:         P001 8, P002 9 (tender/contract SEARCHED_NOT_FOUND), P003 10
//   budget_lines:     P001 8–9, P002 10–13 (12 conflicts with 11), P003 14–16 (16 REJECTED)
//   tenders:          T001 8 (COMPLETE, 3 bids), T002 9 (REJECTED), T003 10 (PARTIAL, 4 reported)
//   bids:             T001 8–10 (8 wins), T003 11–12 (11 wins, 12 evaluation blank)
//   contracts:        P001 8 (handed over), P003 9 (extended)
//   progress_reports: P001 8–9, P003 10–12 (11 and 12 share a date; 12 REJECTED)

async function sampleDataset(): Promise<Dataset> {
  const result = validateDataset(await sampleRaw());
  if (!result.ok) throw new Error(`sample invalid: ${JSON.stringify(result.issues)}`);
  return result.dataset;
}

describe("sample data", () => {
  it("validates with no issues and skips the template's ЖИШЭЭ rows", async () => {
    const result = await validateDatasetDir(SAMPLE_DIR);
    expect(issuesOf(result)).toEqual([]);
    expect(result.ok && result.skippedExampleRows).toBe(15);
  });

  it("marks every name as fictional and uses only example.org", async () => {
    const d = await sampleDataset();
    const names = [
      ...d.adminUnits.map((x) => x.name),
      ...d.projects.map((x) => x.name),
      ...d.sourceDocuments.flatMap((x) => [x.title, x.publisher]),
      ...d.bids.map((x) => x.supplierName),
      ...d.contracts.map((x) => x.supplierName),
      ...d.tenders.map((x) => x.procuringEntity),
    ];
    for (const name of names) expect(name.startsWith(EXAMPLE_PREFIX), name).toBe(true);
    for (const doc of d.sourceDocuments) expect(new URL(doc.url).hostname).toBe("example.org");
  });

  it("covers the states the spec asks for", async () => {
    const d = await sampleDataset();
    const tender = (id: string) => d.tenders.find((t) => t.id === id);
    const contract = (projectId: string) => d.contracts.find((c) => c.projectId === projectId);
    // complete chain
    expect(tender("SAMPLE-T001")).toMatchObject({ verificationStatus: "VERIFIED", bidListStatus: "COMPLETE" });
    expect(contract("SAMPLE-P001")).toMatchObject({ handoverSourceDocumentId: "SAMPLE-SRC-008" });
    // missing tender: the only candidate is rejected, and the search found nothing
    expect(d.tenders.filter((t) => t.projectId === "SAMPLE-P002").map((t) => t.verificationStatus)).toEqual(["REJECTED"]);
    expect(d.projects.find((p) => p.id === "SAMPLE-P002")?.tenderSearchStatus).toBe("SEARCHED_NOT_FOUND");
    // incomplete bid list
    expect(tender("SAMPLE-T003")).toMatchObject({ bidListStatus: "PARTIAL", reportedBidderCount: 4 });
    // extended contract with its own evidence
    expect(contract("SAMPLE-P003")).toMatchObject({ amendmentSourceDocumentId: "SAMPLE-SRC-013", amendmentSourcePage: "2" });
    // rejected rows are kept for internal checking
    expect(d.budgetLines.filter((b) => b.verificationStatus === "REJECTED")).toHaveLength(1);
    expect(d.progressReports.filter((p) => p.verificationStatus === "REJECTED")).toHaveLength(1);
  });

  it("uses exactly the template's columns", async () => {
    const header = async (dir: string, file: string) => (await readFile(`${dir}/${file}`, "utf8")).split("\n")[4];
    for (const file of ["projects.csv", "contracts.csv", "budget_lines.csv"]) {
      expect(await header(SAMPLE_DIR, file)).toBe(await header(TEMPLATE_DIR, file));
    }
  });
});

describe("derived values", () => {
  it("makes the URL slug from project_id only", async () => {
    const d = await sampleDataset();
    expect(d.projects.map((p) => p.slug)).toEqual(["sample-p001", "sample-p002", "sample-p003"]);
  });

  it("turns blank dropdowns into their 'not known' value, never a stronger one", async () => {
    const d = await sampleDataset();
    expect(d.projects.find((p) => p.id === "SAMPLE-P002")?.progressSearchStatus).toBe("NOT_SEARCHED");
    expect(d.budgetLines[5]?.verificationStatus).toBe("UNVERIFIED"); // row 13, blank
    expect(d.bids[4]?.evaluationStatus).toBe("UNKNOWN"); // row 12, blank
    expect(d.tenders.find((t) => t.id === "SAMPLE-T002")?.bidListStatus).toBe("UNKNOWN");
  });

  it("stores the normalized amount, its unit, the cell text and the document's own wording", async () => {
    const d = await sampleDataset();
    expect(d.budgetLines[1]).toMatchObject({
      amountMnt: 300_000_000n,
      amountUnit: "THOUSAND_MNT",
      amountText: "300,000",
      originalAmountText: "300,000.0 мянган төгрөг",
    });
    expect(d.contracts[1]).toMatchObject({ amountMnt: 405_000_000n, amountUnit: "MILLION_MNT", amountText: "405" });
  });

  it("keeps conflicting same-date amendments (resolution happens later, not at import)", async () => {
    const d = await sampleDataset();
    const amended = d.budgetLines.filter((b) => b.projectId === "SAMPLE-P002" && b.kind === "AMENDED");
    expect(amended.map((b) => b.amountMnt)).toEqual([165_000_000n, 158_500_000n]);
  });
});

describe("CSV validation errors", () => {
  it("reports file, sheet row, column and reason", async () => {
    const raw = setCell(await sampleRaw(), "budget_lines", 12, "decided_at", "20/04/2026");
    expectOnlyIssue(raw, { file: "budget_lines.csv", row: 12, field: "decided_at", message: /YYYY-MM-DD.*got "20\/04\/2026"/ });
  });

  it("formats issues for the terminal", () => {
    expect(formatIssue({ file: "bids.csv", row: 9, field: "price", message: "is required" })).toBe(
      "bids.csv row 9, price: is required",
    );
    expect(formatIssue({ file: "bids.csv", row: null, field: null, message: "is missing" })).toBe("bids.csv: is missing");
  });

  it("reports every problem across files in one run", async () => {
    const raw = await sampleRaw();
    setCell(raw, "projects", 8, "fiscal_year", "26");
    setCell(raw, "tenders", 8, "status", "CONTRACTED");
    setCell(raw, "progress_reports", 10, "percent", "120");
    setCell(raw, "source_documents", 12, "url", "budget-2026.pdf");
    const issues = issuesOf(validateDataset(raw));
    expect(issues.map((i) => `${i.file}:${i.row}:${i.field}`).sort()).toEqual([
      "progress_reports.csv:10:percent",
      "projects.csv:8:fiscal_year",
      "source_documents.csv:12:url",
      "tenders.csv:8:status",
    ]);
  });

  it("still reports row problems in other files when one file is missing", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "tenderly-"));
    try {
      await cp(SAMPLE_DIR, dir, { recursive: true });
      await rm(path.join(dir, "progress_reports.csv"));
      const bids = path.join(dir, "bids.csv");
      await writeFile(bids, (await readFile(bids, "utf8")).replace("0000002", "УБ12345678"));

      const issues = issuesOf(await validateDatasetDir(dir));
      expect(issues.map((i) => `${i.file}:${i.row}:${i.field}`)).toEqual([
        "progress_reports.csv:null:null",
        "bids.csv:9:supplier_register",
      ]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("rejects impossible dates", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 8, "signed_at", "2026-02-30");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 8, field: "signed_at", message: /YYYY-MM-DD/ });
  });

  it("requires required cells", async () => {
    const raw = setCell(await sampleRaw(), "bids", 9, "supplier_name", "");
    expectOnlyIssue(raw, { file: "bids.csv", row: 9, field: "supplier_name", message: /required/ });
  });

  it("accepts dropdown values in any case and rejects values not in the list", async () => {
    expect(issuesOf(validateDataset(setCell(await sampleRaw(), "budget_lines", 8, "kind", "approved")))).toEqual([]);
    expectOnlyIssue(setCell(await sampleRaw(), "budget_lines", 8, "kind", "BATALSAN"), {
      file: "budget_lines.csv",
      row: 8,
      field: "kind",
      message: /must be one of: APPROVED, AMENDED \(got "BATALSAN"\)/,
    });
  });

  it("only accepts the sheet's dropdown values for doc_type and level", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "source_documents", 19, "doc_type", "ACCEPTANCE_ACT"), {
      file: "source_documents.csv", row: 19, field: "doc_type", message: /BUDGET_RESOLUTION, TENDER_NOTICE, TENDER_RESULT, CONTRACT, PROGRESS_REPORT, OTHER/,
    });
    expectOnlyIssue(setCell(await sampleRaw(), "admin_units", 8, "level", "CITY"), {
      file: "admin_units.csv", row: 8, field: "level", message: /DISTRICT, KHOROO/,
    });
  });

  it("reports amount format errors on the amount column", async () => {
    const raw = setCell(await sampleRaw(), "budget_lines", 12, "amount", "158,5");
    expectOnlyIssue(raw, { file: "budget_lines.csv", row: 12, field: "amount", message: /use a dot for decimals/ });
  });

  it("requires an amount and its unit together", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "bids", 8, "price_unit", ""), {
      file: "bids.csv", row: 8, field: "price_unit", message: /required when price is filled in/,
    });
    expectOnlyIssue(setCell(await sampleRaw(), "tenders", 8, "budget_amount", ""), {
      file: "tenders.csv", row: 8, field: "budget_amount", message: /fill in both or neither/,
    });
  });

  it("rejects IDs with spaces", async () => {
    const raw = setCell(await sampleRaw(), "progress_reports", 8, "source_document_id", "SAMPLE SRC 007");
    expectOnlyIssue(raw, { file: "progress_reports.csv", row: 8, field: "source_document_id", message: /no spaces/ });
  });

  it("requires latitude and longitude together, inside Ulaanbaatar, with a location note", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "projects", 8, "longitude", ""), {
      file: "projects.csv", row: 8, field: "longitude", message: /together/,
    });

    const swapped = await sampleRaw();
    setCell(swapped, "projects", 8, "latitude", "106.9581");
    setCell(swapped, "projects", 8, "longitude", "47.9172");
    expectOnlyIssue(swapped, { file: "projects.csv", row: 8, field: "latitude", message: /swapped/ });

    expectOnlyIssue(setCell(await sampleRaw(), "projects", 8, "location_note", ""), {
      file: "projects.csv", row: 8, field: "location_note", message: /required when latitude\/longitude/,
    });
  });

  it("rejects a document retrieved before it was published", async () => {
    const raw = setCell(await sampleRaw(), "source_documents", 12, "retrieved_at", "2025-12-01");
    expectOnlyIssue(raw, { file: "source_documents.csv", row: 12, field: "retrieved_at", message: /earlier than published_at/ });
  });

  it("rejects the same document entered twice", async () => {
    const raw = setCell(await sampleRaw(), "source_documents", 13, "url", "https://example.org/sample/budget-2026.pdf");
    expectOnlyIssue(raw, { file: "source_documents.csv", row: 13, field: "url", message: /already entered as "SAMPLE-SRC-001" in row 12/ });
  });
});

describe("companies only", () => {
  it("rejects an individual's register number", async () => {
    const raw = setCell(await sampleRaw(), "bids", 9, "supplier_register", "УБ12345678");
    expectOnlyIssue(raw, { file: "bids.csv", row: 9, field: "supplier_register", message: /individual/ });
  });

  it("requires a 7-digit company register number", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 8, "supplier_register", "123456");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 8, field: "supplier_register", message: /7-digit/ });
  });

  it("accepts a blank supplier_register (the source names the company only)", async () => {
    const raw = await sampleRaw();
    setCell(raw, "bids", 9, "supplier_register", "");
    setCell(raw, "contracts", 8, "supplier_register", "");
    // A founding date is only kept for a company identified by its number.
    setCell(raw, "contracts", 8, "supplier_founded_at", "");
    const result = validateDataset(raw);
    expect(issuesOf(result)).toEqual([]);
    expect(result.ok && result.dataset.contracts[0]!.supplierRegister).toBeNull();
  });
});

describe("where a register number comes from", () => {
  it("keeps the document a name-matched register was taken from (sample P003)", async () => {
    const result = validateDataset(await sampleRaw());
    expect(issuesOf(result)).toEqual([]);
    if (!result.ok) return;
    const fromRegistry = (rows: { supplierRegister?: string | null; registerSourceDocumentId?: string | null }[]) =>
      rows.filter((r) => r.registerSourceDocumentId != null).map((r) => [r.supplierRegister, r.registerSourceDocumentId]);
    expect(fromRegistry(result.dataset.bids)).toEqual([["0000004", "SAMPLE-SRC-017"]]);
    expect(fromRegistry(result.dataset.contracts)).toEqual([["0000004", "SAMPLE-SRC-017"]]);
  });

  it("rejects a register source without a register number", async () => {
    const raw = setCell(await sampleRaw(), "bids", 11, "supplier_register", "");
    expectOnlyIssue(raw, { file: "bids.csv", row: 11, field: "register_source_document_id", message: /supplier_register is blank/ });
  });

  it("rejects the row's own document as the register source", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 9, "register_source_document_id", "SAMPLE-SRC-012");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 9, field: "register_source_document_id", message: /same document as source_document_id/ });
  });

  it("rejects a register source that is not in Sources", async () => {
    const raw = setCell(await sampleRaw(), "bids", 8, "register_source_document_id", "SAMPLE-SRC-999");
    expectOnlyIssue(raw, { file: "bids.csv", row: 8, field: "register_source_document_id", message: /does not match any source_document_id/ });
  });
});

describe("winner / evaluation consistency", () => {
  it("rejects a winner that is not VALID", async () => {
    const raw = setCell(await sampleRaw(), "bids", 8, "evaluation_status", "ELIMINATED");
    expectOnlyIssue(raw, { file: "bids.csv", row: 8, field: "is_winner", message: /must have evaluation_status VALID \(got ELIMINATED\)/ });
  });

  it("rejects a winner whose evaluation is blank (UNKNOWN)", async () => {
    const raw = setCell(await sampleRaw(), "bids", 11, "evaluation_status", "");
    expectOnlyIssue(raw, { file: "bids.csv", row: 11, field: "is_winner", message: /VALID \(got UNKNOWN\)/ });
  });

  it("rejects two winners on one tender", async () => {
    const raw = await sampleRaw();
    setCell(raw, "bids", 9, "evaluation_status", "VALID");
    setCell(raw, "bids", 9, "is_winner", "TRUE");
    expectOnlyIssue(raw, { file: "bids.csv", row: 9, field: "is_winner", message: /already has a winning bid in row 8/ });
  });

  it("treats a blank is_winner as FALSE and rejects other values", async () => {
    expect(issuesOf(validateDataset(setCell(await sampleRaw(), "bids", 9, "is_winner", "")))).toEqual([]);
    expectOnlyIssue(setCell(await sampleRaw(), "bids", 9, "is_winner", "yes"), {
      file: "bids.csv", row: 9, field: "is_winner", message: /TRUE or FALSE/,
    });
  });

  it("rejects the same company bidding twice on one tender", async () => {
    const raw = setCell(await sampleRaw(), "bids", 9, "supplier_register", "0000001");
    expectOnlyIssue(raw, { file: "bids.csv", row: 9, field: "supplier_register", message: /already has a bid .* in row 8/ });
  });

  it("compares company names when the register is blank", async () => {
    const raw = await sampleRaw();
    setCell(raw, "bids", 8, "supplier_register", "");
    setCell(raw, "bids", 9, "supplier_register", "");
    setCell(raw, "bids", 9, "supplier_name", "  жишээ  барилга ХХК ");
    expectOnlyIssue(raw, { file: "bids.csv", row: 9, field: "supplier_name", message: /already has a bid .* in row 8/ });
  });
});

describe("incomplete bid lists", () => {
  it("requires reported_bidder_count for a COMPLETE list", async () => {
    const raw = setCell(await sampleRaw(), "tenders", 8, "reported_bidder_count", "");
    expectOnlyIssue(raw, { file: "tenders.csv", row: 8, field: "reported_bidder_count", message: /required when bid_list_status is COMPLETE/ });
  });

  it("rejects COMPLETE when the bid rows don't match the reported count", async () => {
    const raw = removeRows(await sampleRaw(), "bids", (c) => c.supplier_register === "0000003");
    expectOnlyIssue(raw, { file: "tenders.csv", row: 8, field: "bid_list_status", message: /COMPLETE, but bids.csv has 2 bid\(s\).*reported_bidder_count is 3/ });
  });

  it("allows PARTIAL with fewer rows than reported, but not more", async () => {
    expect(issuesOf(validateDataset(await sampleRaw()))).toEqual([]); // T003: 2 of 4
    const raw = setCell(await sampleRaw(), "tenders", 10, "reported_bidder_count", "1");
    expectOnlyIssue(raw, { file: "tenders.csv", row: 10, field: "reported_bidder_count", message: /is 1, but bids.csv has 2 bids/ });
  });

  it("accepts a COMPLETE list with zero bids when a document says so", async () => {
    const raw = await sampleRaw();
    setCell(raw, "tenders", 9, "bid_list_status", "COMPLETE");
    setCell(raw, "tenders", 9, "reported_bidder_count", "0");
    expect(issuesOf(validateDataset(raw))).toEqual([]);
  });
});

describe("tender rules", () => {
  it("requires verified_at for VERIFIED tenders", async () => {
    const raw = setCell(await sampleRaw(), "tenders", 8, "verified_at", "");
    expectOnlyIssue(raw, { file: "tenders.csv", row: 8, field: "verified_at", message: /required when verification_status is VERIFIED/ });
  });

  it("requires link_note for NAME and MANUAL matches, not for CODE", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "tenders", 10, "link_note", ""), {
      file: "tenders.csv", row: 10, field: "link_note", message: /required when match_method is MANUAL/,
    });
    expectOnlyIssue(setCell(await sampleRaw(), "tenders", 9, "link_note", ""), {
      file: "tenders.csv", row: 9, field: "link_note", message: /required when match_method is NAME/,
    });
    expect(issuesOf(validateDataset(setCell(await sampleRaw(), "tenders", 8, "link_note", "")))).toEqual([]);
  });

  it("requires a verification_status for tenders (the sheet marks it required)", async () => {
    const raw = setCell(await sampleRaw(), "tenders", 10, "verification_status", "");
    expectOnlyIssue(raw, { file: "tenders.csv", row: 10, field: "verification_status", message: /is required/ });
  });
});

describe("search statuses", () => {
  it("rejects SEARCHED_NOT_FOUND when rows were entered", async () => {
    const raw = setCell(await sampleRaw(), "projects", 8, "contract_search_status", "SEARCHED_NOT_FOUND");
    expectOnlyIssue(raw, { file: "projects.csv", row: 8, field: "contract_search_status", message: /contracts.csv has 1 row\(s\).*set FOUND/ });
  });

  it("rejects FOUND when no row that counts as evidence was entered", async () => {
    // P002's only tender is REJECTED, so it does not count as found.
    const raw = setCell(await sampleRaw(), "projects", 9, "tender_search_status", "FOUND");
    expectOnlyIssue(raw, { file: "projects.csv", row: 9, field: "tender_search_status", message: /tenders.csv has no row for this project that is not REJECTED/ });
  });

  it("allows NOT_SEARCHED (or blank) whether or not rows exist", async () => {
    const raw = setCell(await sampleRaw(), "projects", 8, "progress_search_status", "");
    expect(issuesOf(validateDataset(raw))).toEqual([]);
  });
});

describe("references between files (foreign keys)", () => {
  it("reports a missing source document", async () => {
    const raw = setCell(await sampleRaw(), "budget_lines", 8, "source_document_id", "SAMPLE-SRC-999");
    expectOnlyIssue(raw, { file: "budget_lines.csv", row: 8, field: "source_document_id", message: /"SAMPLE-SRC-999" does not match any source_document_id in source_documents.csv/ });
  });

  it("suggests the right ID when only the case differs", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 8, "tender_id", "sample-t001");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 8, field: "tender_id", message: /did you mean "SAMPLE-T001"\?/ });
  });

  it("explains when a real row points to a ЖИШЭЭ example", async () => {
    const raw = setCell(await sampleRaw(), "progress_reports", 8, "source_document_id", "ЖИШЭЭ-SRC-005");
    expectOnlyIssue(raw, { file: "progress_reports.csv", row: 8, field: "source_document_id", message: /"ЖИШЭЭ-SRC-005" is a ЖИШЭЭ example ID; example rows are never imported/ });
  });

  it("checks every reference column", async () => {
    const raw = await sampleRaw();
    setCell(raw, "admin_units", 9, "parent_code", "NOPE");
    setCell(raw, "projects", 8, "admin_unit_code", "NOPE");
    setCell(raw, "projects", 9, "source_document_id", "NOPE");
    setCell(raw, "tenders", 8, "source_document_id", "NOPE");
    setCell(raw, "bids", 8, "tender_id", "NOPE");
    setCell(raw, "contracts", 9, "amendment_source_document_id", "NOPE");
    setCell(raw, "contracts", 8, "handover_source_document_id", "NOPE");
    setCell(raw, "progress_reports", 8, "project_id", "NOPE");
    const fields = issuesOf(validateDataset(raw))
      .filter((i) => i.message.includes('"NOPE" does not match'))
      .map((i) => `${i.file}:${i.field}`)
      .sort();
    expect(fields).toEqual([
      "admin_units.csv:parent_code",
      "bids.csv:tender_id",
      "contracts.csv:amendment_source_document_id",
      "contracts.csv:handover_source_document_id",
      "progress_reports.csv:project_id",
      "projects.csv:admin_unit_code",
      "projects.csv:source_document_id",
      "tenders.csv:source_document_id",
    ]);
  });

  it("does not report a reference twice when the cell already has a format error", async () => {
    const raw = setCell(await sampleRaw(), "bids", 8, "source_document_id", "SAMPLE SRC 005");
    expect(issuesOf(validateDataset(raw))).toHaveLength(1);
  });

  it("rejects duplicate IDs regardless of case", async () => {
    const raw = await sampleRaw();
    const row = appendRow(raw, "source_documents", {
      source_document_id: "sample-src-001",
      url: "https://example.org/sample/dup.pdf",
      publisher: "ЖИШЭЭ",
      title: "ЖИШЭЭ",
      doc_type: "OTHER",
      retrieved_at: "2026-01-01",
    });
    expectOnlyIssue(raw, { file: "source_documents.csv", row, field: "source_document_id", message: /duplicate ID "sample-src-001" \(already used in row 12\)/ });
  });

  it("rejects a loop in the admin unit hierarchy", async () => {
    const raw = setCell(await sampleRaw(), "admin_units", 8, "parent_code", "SAMPLE-BZD-01");
    const issues = issuesOf(validateDataset(raw));
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.every((i) => i.field === "parent_code" && /loops back/.test(i.message))).toBe(true);
  });

  it("rejects a contract linked to another project's tender", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 9, "tender_id", "SAMPLE-T001");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 9, field: "tender_id", message: /belongs to project "SAMPLE-P001", but this contract is for project "SAMPLE-P003"/ });
  });

  it("rejects a contract linked to a REJECTED tender, unless the contract is rejected too", async () => {
    const contract = {
      project_id: "SAMPLE-P002",
      tender_id: "SAMPLE-T002",
      supplier_register: "0000006",
      supplier_name: "ЖИШЭЭ Гэрэл ХХК",
      contract_amount: "90",
      contract_amount_unit: "MILLION_MNT",
      source_document_id: "SAMPLE-SRC-009",
    };
    const raw = await sampleRaw();
    const row = appendRow(raw, "contracts", contract);
    setCell(raw, "projects", 9, "contract_search_status", "FOUND");
    expectOnlyIssue(raw, { file: "contracts.csv", row, field: "tender_id", message: /REJECTED/ });

    const both = await sampleRaw();
    appendRow(both, "contracts", { ...contract, verification_status: "REJECTED" });
    expect(issuesOf(validateDataset(both))).toEqual([]);
  });
});

describe("admin units", () => {
  it("accepts a blank admin_unit_code (the khoroo codes are not entered yet)", async () => {
    const raw = setCell(await sampleRaw(), "projects", 8, "admin_unit_code", "");
    const result = validateDataset(raw);
    expect(issuesOf(result)).toEqual([]);
    expect(result.ok && result.dataset.projects[0]!.adminUnitCode).toBeNull();
  });
});

describe("a source for every project name", () => {
  it("accepts a project whose only source is its own source_document_id", async () => {
    const raw = removeRows(await sampleRaw(), "budget_lines", (c) => c.project_id === "SAMPLE-P002");
    expect(issuesOf(validateDataset(raw))).toEqual([]);
  });

  it("rejects a project with neither a source_document_id nor a budget line", async () => {
    const raw = removeRows(await sampleRaw(), "budget_lines", (c) => c.project_id === "SAMPLE-P001");
    expectOnlyIssue(raw, { file: "projects.csv", row: 8, field: "source_document_id", message: /needs a source for its name/ });
  });

  it("does not count REJECTED budget lines as a source", async () => {
    const raw = removeRows(await sampleRaw(), "budget_lines", (c) => c.project_id === "SAMPLE-P003" && c.verification_status !== "REJECTED");
    expectOnlyIssue(raw, { file: "projects.csv", row: 10, field: "source_document_id", message: /not REJECTED/ });
  });
});

describe("contract extensions and handovers carry their own evidence", () => {
  it("requires the amendment document when extended", async () => {
    const raw = await sampleRaw();
    setCell(raw, "contracts", 9, "amendment_source_document_id", "");
    setCell(raw, "contracts", 9, "amendment_source_page", "");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 9, field: "amendment_source_document_id", message: /required when extended_end_date.*extension/ });
  });

  it("requires the extended date to be after the original end date", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 9, "extended_end_date", "2026-08-31");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 9, field: "extended_end_date", message: /later than end_date/ });
  });

  it("requires the original end date when extended", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 9, "end_date", "");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 9, field: "end_date", message: /required when extended_end_date/ });
  });

  it("rejects an amendment document without an extended date", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 9, "extended_end_date", "");
    setCell(raw, "contracts", 9, "extension_count", "");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 9, field: "amendment_source_document_id", message: /must be blank when extended_end_date is blank/ });
  });

  it("rejects a page without its document", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 8, "amendment_source_page", "3");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 8, field: "amendment_source_page", message: /must be blank when amendment_source_document_id is blank/ });
  });

  it("requires the handover document when handed over", async () => {
    const raw = await sampleRaw();
    setCell(raw, "contracts", 8, "handover_source_document_id", "");
    setCell(raw, "contracts", 8, "handover_source_page", "");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 8, field: "handover_source_document_id", message: /required when handed_over_at.*handover/ });
  });

  it("rejects a handover document without a handover date", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 8, "handed_over_at", "");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 8, field: "handover_source_document_id", message: /must be blank when handed_over_at is blank/ });
  });

  it("rejects an end date before the start date", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 8, "end_date", "2026-06-30");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 8, field: "end_date", message: /earlier than start_date/ });
  });
});

describe("progress reports", () => {
  it("accepts a trailing % and decimals", async () => {
    const result = validateDataset(setCell(await sampleRaw(), "progress_reports", 8, "percent", "87.5 %"));
    expect(issuesOf(result)).toEqual([]);
    if (result.ok) expect(result.dataset.progressReports[0]!.percent).toBe(87.5);
  });

  it("rejects two reports that count as evidence for one project on the same date", async () => {
    const raw = setCell(await sampleRaw(), "progress_reports", 12, "verification_status", "VERIFIED");
    expectOnlyIssue(raw, { file: "progress_reports.csv", row: 12, field: "report_date", message: /already has a progress report dated 2026-10-31 in row 11/ });
  });

  it("allows a REJECTED report on the same date as a valid one", async () => {
    expect(issuesOf(validateDataset(await sampleRaw()))).toEqual([]); // rows 11 and 12
  });
});

describe("district", () => {
  it("takes the district from district_code, in any letter case", async () => {
    const raw = setCell(await sampleRaw(), "projects", 8, "district_code", "sbd");
    const result = validateDataset(raw);
    expect(issuesOf(result)).toEqual([]);
    expect(result.ok && result.dataset.projects[0]!.districtCode).toBe("SBD");
  });

  it("reads the district from the project ID when district_code is blank", async () => {
    const cells = { ...(await sampleRaw()).projects.rows[0]!.cells, project_id: "HUD-2026-001", district_code: "" };
    const parsed = ROW_SCHEMAS.projects.safeParse(cells);
    expect(parsed.success && parsed.data.districtCode).toBe("HUD");
  });

  it("rejects a blank district_code when the ID names no district", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "projects", 8, "district_code", ""), {
      file: "projects.csv", row: 8, field: "district_code", message: /does not start with a district or aimag code.*BZD, SBD.*ARK/,
    });
  });

  it("takes an aimag the same two ways, and stores its code", async () => {
    const byColumn = validateDataset(setCell(await sampleRaw(), "projects", 8, "district_code", "ark"));
    expect(issuesOf(byColumn)).toEqual([]);
    expect(byColumn.ok && byColumn.dataset.projects[0]!.districtCode).toBe("ARK");

    const cells = { ...(await sampleRaw()).projects.rows[0]!.cells, project_id: "KHV-2026-001", district_code: "" };
    const parsed = ROW_SCHEMAS.projects.safeParse(cells);
    expect(parsed.success && parsed.data.districtCode).toBe("KHV");
  });

  it("checks an aimag project's coordinates against the country, a district's against the city", async () => {
    // Tsetserleg, Arkhangai: far outside Ulaanbaatar's box.
    const point = { latitude: "47.4753", longitude: "101.4544", location_note: "Цэцэрлэг сум" };
    const base = (await sampleRaw()).projects.rows[0]!.cells;
    expect(ROW_SCHEMAS.projects.safeParse({ ...base, ...point, district_code: "ARK" }).success).toBe(true);
    const inDistrict = ROW_SCHEMAS.projects.safeParse({ ...base, ...point, district_code: "BZD" });
    expect(inDistrict.success ? [] : inDistrict.error.issues.map((i) => i.message)).toEqual([expect.stringMatching(/outside Ulaanbaatar/)]);
    const abroad = ROW_SCHEMAS.projects.safeParse({ ...base, ...point, latitude: "39.9", district_code: "ARK" });
    expect(abroad.success ? [] : abroad.error.issues.map((i) => i.message)).toEqual([expect.stringMatching(/outside Mongolia/)]);
  });

  it("accepts an aimag's and a soum's budget", async () => {
    const base = (await sampleRaw()).budget_lines.rows[0]!.cells;
    for (const level of ["AIMAG", "SOUM"]) {
      const parsed = ROW_SCHEMAS.budget_lines.safeParse({ ...base, budget_level: level });
      expect(parsed.success && parsed.data.budgetLevel).toBe(level);
    }
  });

  it("rejects a district_code that is not a district", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "projects", 8, "district_code", "XYZ"), {
      file: "projects.csv", row: 8, field: "district_code", message: /must be one of: BZD.*got "XYZ"/,
    });
  });
});

describe("amendment and registry columns", () => {
  it("reads a blank count and a blank TRUE/FALSE as not known, never as 0 or FALSE", async () => {
    const raw = await sampleRaw();
    setCell(raw, "tenders", 8, "deadline_extension_count", "");
    setCell(raw, "tenders", 8, "evaluation_extended", "");
    setCell(raw, "contracts", 8, "extension_count", "");
    setCell(raw, "contracts", 8, "supplier_changed", "");
    const result = validateDataset(raw);
    expect(issuesOf(result)).toEqual([]);
    if (!result.ok) return;
    expect(result.dataset.tenders[0]).toMatchObject({ deadlineExtensionCount: null, evaluationExtended: null });
    expect(result.dataset.contracts[0]).toMatchObject({ extensionCount: null, supplierChanged: null });
  });

  it("rejects anything but TRUE, FALSE or blank in a TRUE/FALSE dropdown", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "tenders", 8, "evaluation_extended", "тийм"), {
      file: "tenders.csv", row: 8, field: "evaluation_extended", message: /TRUE, FALSE or blank.*got "тийм"/,
    });
  });

  it("rejects a notice marked not found that has a publication date, and one marked found without it", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "tenders", 8, "award_notice_search_status", "SEARCHED_NOT_FOUND"), {
      file: "tenders.csv", row: 8, field: "award_notice_search_status", message: /SEARCHED_NOT_FOUND but award_notice_published_at is filled in/,
    });
    expectOnlyIssue(setCell(await sampleRaw(), "tenders", 8, "award_notice_published_at", ""), {
      file: "tenders.csv", row: 8, field: "award_notice_published_at", message: /required when award_notice_search_status is FOUND/,
    });
  });

  it("rejects a document change dated outside the bidding period", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "tenders", 8, "documents_amended_at", "2026-06-05"), {
      file: "tenders.csv", row: 8, field: "documents_amended_at", message: /later than opened_at/,
    });
    expectOnlyIssue(setCell(await sampleRaw(), "tenders", 8, "documents_amended_at", "2026-05-04"), {
      file: "tenders.csv", row: 8, field: "documents_amended_at", message: /earlier than published_at/,
    });
  });

  it("rejects a retender_of that names itself, no tender, or a tender of another project", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "tenders", 8, "retender_of", "SAMPLE-T001"), {
      file: "tenders.csv", row: 8, field: "retender_of", message: /must not be the tender's own ID/,
    });
    expectOnlyIssue(setCell(await sampleRaw(), "tenders", 8, "retender_of", "SAMPLE-T999"), {
      file: "tenders.csv", row: 8, field: "retender_of", message: /does not match any tender_id/,
    });
    expectOnlyIssue(setCell(await sampleRaw(), "tenders", 8, "retender_of", "SAMPLE-T003"), {
      file: "tenders.csv", row: 8, field: "retender_of", message: /of another project \(SAMPLE-P003\)/,
    });
  });

  it("keeps a contract's extension count and its extended end date in step", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "contracts", 9, "extension_count", "0"), {
      file: "contracts.csv", row: 9, field: "extension_count", message: /is 0 but extended_end_date is filled in/,
    });
    expectOnlyIssue(setCell(await sampleRaw(), "contracts", 8, "extension_count", "2"), {
      file: "contracts.csv", row: 8, field: "extended_end_date", message: /required when extension_count is above 0/,
    });
  });

  it("asks for the document behind a change of supplier", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "contracts", 8, "supplier_changed", "TRUE"), {
      file: "contracts.csv", row: 8, field: "notes", message: /required when supplier_changed is TRUE/,
    });
    const raw = setCell(await sampleRaw(), "contracts", 8, "supplier_changed", "TRUE");
    setCell(raw, "contracts", 8, "notes", "ЖИШЭЭ: нэмэлт өөрчлөлт №2, SAMPLE-SRC-006");
    expect(issuesOf(validateDataset(raw))).toEqual([]);
  });

  it("rejects a founding date after the contract", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "contracts", 8, "supplier_founded_at", "2026-07-01"), {
      file: "contracts.csv", row: 8, field: "supplier_founded_at", message: /later than signed_at/,
    });
  });

  it("rejects a founding date for a supplier known by name only", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 8, "supplier_register", "");
    expectOnlyIssue(raw, {
      file: "contracts.csv", row: 8, field: "supplier_founded_at", message: /supplier_register is blank/,
    });
  });
});

describe("opening time and cancellation reason columns", () => {
  it("reads a deadline to the minute and a time of day, in either spelling", async () => {
    const raw = setCell(await sampleRaw(), "tenders", 8, "opened_time", "9:05");
    setCell(raw, "tenders", 8, "bid_deadline_at", "2026-06-04T09:00");
    const result = validateDataset(raw);
    expect(issuesOf(result)).toEqual([]);
    if (!result.ok) return;
    expect(result.dataset.tenders[0]!.openedTime).toBe("09:05");
    expect(result.dataset.tenders[0]!.bidDeadlineAt).toEqual(new Date("2026-06-04T09:00:00Z"));
  });

  it("rejects a time or a deadline that is not written as asked", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "tenders", 8, "opened_time", "25:00"), {
      file: "tenders.csv", row: 8, field: "opened_time", message: /HH:MM on a 24-hour clock.*got "25:00"/,
    });
    expectOnlyIssue(setCell(await sampleRaw(), "tenders", 8, "bid_deadline_at", "2026-06-04"), {
      file: "tenders.csv", row: 8, field: "bid_deadline_at", message: /YYYY-MM-DD HH:MM.*got "2026-06-04"/,
    });
  });

  it("rejects a deadline after the opening, or before the publication", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "tenders", 8, "bid_deadline_at", "2026-06-04 10:31"), {
      file: "tenders.csv", row: 8, field: "bid_deadline_at", message: /later than the opening/,
    });
    expectOnlyIssue(setCell(await sampleRaw(), "tenders", 8, "bid_deadline_at", "2026-05-04 10:00"), {
      file: "tenders.csv", row: 8, field: "bid_deadline_at", message: /earlier than published_at/,
    });
    // With no time of day the opening may be at any minute of its date.
    const raw = setCell(await sampleRaw(), "tenders", 8, "opened_time", "");
    setCell(raw, "tenders", 8, "bid_deadline_at", "2026-06-04 16:00");
    expect(issuesOf(validateDataset(raw))).toEqual([]);
  });

  it("accepts a cancellation-reason search only on a cancelled tender", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "tenders", 8, "cancellation_reason_search_status", "SEARCHED_NOT_FOUND"), {
      file: "tenders.csv", row: 8, field: "cancellation_reason_search_status", message: /status is AWARDED; it applies to a CANCELLED tender only/,
    });
  });
});

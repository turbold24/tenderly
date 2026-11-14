import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { formatIssue } from "@/lib/import/errors";
import { validateDatasetDir } from "@/lib/import/read";
import { SAMPLE_MARKER } from "@/lib/import/safety";
import { validateDataset } from "@/lib/import/validate";
import {
  SAMPLE_DIR,
  appendRow,
  expectOnlyIssue,
  issuesOf,
  removeRows,
  sampleRaw,
  setCell,
} from "./helpers";

// Sample row numbers referenced below (header = row 1):
//   projects:      P001 row 2, P002 row 3, P003 row 4
//   tenders:       T001 row 2 (COMPLETE, 3 bids), T002 row 3 (REJECTED), T003 row 4 (PARTIAL, 4 reported)
//   bids:          T001 rows 2–4 (row 2 winner), T003 rows 5–6 (row 5 winner)
//   contracts:     P001/T001 row 2 (handed over), P003/T003 row 3 (extended)

describe("sample data", () => {
  it("validates with no issues", async () => {
    const result = await validateDatasetDir(SAMPLE_DIR);
    expect(issuesOf(result)).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it("marks every name as fictional", async () => {
    const result = await validateDatasetDir(SAMPLE_DIR);
    if (!result.ok) throw new Error("sample invalid");
    const d = result.dataset;
    const names = [
      ...d.adminUnits.map((x) => x.name),
      ...d.projects.map((x) => x.name),
      ...d.sourceDocuments.flatMap((x) => [x.title, x.publisher]),
      ...d.bids.map((x) => x.supplierName),
      ...d.contracts.map((x) => x.supplierName),
      ...d.tenders.map((x) => x.procuringEntity),
    ];
    for (const name of names) expect(name.startsWith(SAMPLE_MARKER), name).toBe(true);
    for (const doc of d.sourceDocuments) expect(new URL(doc.url).hostname).toBe("example.org");
  });

  it("covers the states the spec asks for", async () => {
    const result = await validateDatasetDir(SAMPLE_DIR);
    if (!result.ok) throw new Error("sample invalid");
    const d = result.dataset;
    // complete chain
    expect(d.tenders.find((t) => t.id === "T001")).toMatchObject({ verificationStatus: "VERIFIED", bidListStatus: "COMPLETE" });
    expect(d.contracts.find((c) => c.projectId === "P001")?.handedOverAt).toBeInstanceOf(Date);
    // missing tender: P002's only candidate is rejected
    expect(d.tenders.filter((t) => t.projectId === "P002").map((t) => t.verificationStatus)).toEqual(["REJECTED"]);
    // incomplete bid list
    expect(d.tenders.find((t) => t.id === "T003")).toMatchObject({ bidListStatus: "PARTIAL", reportedBidderCount: 4 });
    // extended contract
    expect(d.contracts.find((c) => c.projectId === "P003")?.extendedEndDate).toBeInstanceOf(Date);
  });
});

describe("CSV validation errors", () => {
  it("still reports row problems in other files when one file is missing", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "tusviin-mur-"));
    try {
      await cp(SAMPLE_DIR, dir, { recursive: true });
      await rm(path.join(dir, "progress_reports.csv"));
      const bids = path.join(dir, "bids.csv");
      await writeFile(bids, (await readFile(bids, "utf8")).replace("0000002", "УБ12345678"));

      const issues = issuesOf(await validateDatasetDir(dir));
      expect(issues.map((i) => `${i.file}:${i.row}:${i.field}`)).toEqual([
        "progress_reports.csv:null:null",
        "bids.csv:3:supplier_register",
      ]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("reports file, spreadsheet row, column and reason", async () => {
    const raw = setCell(await sampleRaw(), "budget_lines", 5, "decided_at", "20/04/2026");
    expectOnlyIssue(raw, {
      file: "budget_lines.csv",
      row: 5,
      field: "decided_at",
      message: /YYYY-MM-DD.*got "20\/04\/2026"/,
    });
  });

  it("formats issues for the terminal", () => {
    expect(formatIssue({ file: "bids.csv", row: 4, field: "price", message: "is required" })).toBe(
      "bids.csv row 4, price: is required",
    );
    expect(formatIssue({ file: "bids.csv", row: null, field: null, message: "is missing" })).toBe(
      "bids.csv: is missing",
    );
  });

  it("reports every problem across files in one run", async () => {
    const raw = await sampleRaw();
    setCell(raw, "projects", 2, "fiscal_year", "26");
    setCell(raw, "tenders", 2, "method", "open tender");
    setCell(raw, "progress_reports", 3, "percent", "120");
    setCell(raw, "source_documents", 2, "url", "budget-2026.pdf");
    const issues = issuesOf(validateDataset(raw));
    expect(issues.map((i) => `${i.file}:${i.row}:${i.field}`).sort()).toEqual([
      "progress_reports.csv:3:percent",
      "projects.csv:2:fiscal_year",
      "source_documents.csv:2:url",
      "tenders.csv:2:method",
    ]);
  });

  it("rejects impossible dates", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 2, "signed_at", "2026-02-30");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 2, field: "signed_at", message: /YYYY-MM-DD/ });
  });

  it("requires required cells", async () => {
    const raw = setCell(await sampleRaw(), "bids", 3, "supplier_name", "");
    expectOnlyIssue(raw, { file: "bids.csv", row: 3, field: "supplier_name", message: /required/ });
  });

  it("accepts enum values in any case and rejects unknown ones", async () => {
    const ok = setCell(await sampleRaw(), "budget_lines", 2, "kind", "approved");
    expect(issuesOf(validateDataset(ok))).toEqual([]);

    const bad = setCell(await sampleRaw(), "budget_lines", 2, "kind", "BATALSAN");
    expectOnlyIssue(bad, {
      file: "budget_lines.csv",
      row: 2,
      field: "kind",
      message: /must be one of: APPROVED, AMENDED \(got "BATALSAN"\)/,
    });
  });

  it("reports amount format errors on the amount column", async () => {
    const raw = setCell(await sampleRaw(), "budget_lines", 6, "amount", "158,5");
    expectOnlyIssue(raw, { file: "budget_lines.csv", row: 6, field: "amount", message: /use a dot for decimals/ });
  });

  it("requires an amount and its unit together", async () => {
    const raw = setCell(await sampleRaw(), "bids", 2, "price_unit", "");
    expectOnlyIssue(raw, { file: "bids.csv", row: 2, field: "price_unit", message: /required when price is filled in/ });

    const raw2 = setCell(await sampleRaw(), "tenders", 2, "budget_amount", "");
    expectOnlyIssue(raw2, { file: "tenders.csv", row: 2, field: "budget_amount", message: /fill in both or neither/ });
  });

  it("rejects IDs with spaces", async () => {
    const raw = setCell(await sampleRaw(), "progress_reports", 2, "source_document_id", "D 007");
    expectOnlyIssue(raw, { file: "progress_reports.csv", row: 2, field: "source_document_id", message: /no spaces/ });
  });

  it("rejects slugs that are not URL-safe", async () => {
    const raw = setCell(await sampleRaw(), "projects", 3, "slug", "Гудамжны гэрэлтүүлэг");
    expectOnlyIssue(raw, { file: "projects.csv", row: 3, field: "slug", message: /lowercase Latin/ });
  });

  it("requires lat and lng together, inside Ulaanbaatar, with a location note", async () => {
    expectOnlyIssue(setCell(await sampleRaw(), "projects", 2, "lng", ""), {
      file: "projects.csv", row: 2, field: "lng", message: /together/,
    });

    const swapped = await sampleRaw();
    setCell(swapped, "projects", 2, "lat", "106.9581");
    setCell(swapped, "projects", 2, "lng", "47.9172");
    expectOnlyIssue(swapped, { file: "projects.csv", row: 2, field: "lat", message: /swapped/ });

    expectOnlyIssue(setCell(await sampleRaw(), "projects", 2, "location_note", ""), {
      file: "projects.csv", row: 2, field: "location_note", message: /required when lat\/lng/,
    });
  });

  it("rejects a document retrieved before it was published", async () => {
    const raw = setCell(await sampleRaw(), "source_documents", 2, "retrieved_at", "2025-12-01");
    expectOnlyIssue(raw, { file: "source_documents.csv", row: 2, field: "retrieved_at", message: /earlier than published_at/ });
  });
});

describe("companies only", () => {
  it("rejects an individual's register number", async () => {
    const raw = setCell(await sampleRaw(), "bids", 3, "supplier_register", "УБ12345678");
    expectOnlyIssue(raw, { file: "bids.csv", row: 3, field: "supplier_register", message: /individual/ });
  });

  it("requires a 7-digit company register number", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 2, "supplier_register", "123456");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 2, field: "supplier_register", message: /7-digit/ });
  });
});

describe("winner / evaluation consistency", () => {
  it("rejects a winner that is not VALID", async () => {
    const raw = setCell(await sampleRaw(), "bids", 2, "evaluation_status", "ELIMINATED");
    expectOnlyIssue(raw, { file: "bids.csv", row: 2, field: "is_winner", message: /must have evaluation_status VALID \(got ELIMINATED\)/ });
  });

  it("rejects a winner whose evaluation is UNKNOWN", async () => {
    const raw = setCell(await sampleRaw(), "bids", 5, "evaluation_status", "UNKNOWN");
    expectOnlyIssue(raw, { file: "bids.csv", row: 5, field: "is_winner", message: /VALID/ });
  });

  it("rejects two winners on one tender", async () => {
    const raw = await sampleRaw();
    setCell(raw, "bids", 3, "evaluation_status", "VALID");
    setCell(raw, "bids", 3, "is_winner", "TRUE");
    expectOnlyIssue(raw, { file: "bids.csv", row: 3, field: "is_winner", message: /already has a winning bid in row 2/ });
  });

  it("treats a blank is_winner as FALSE and rejects other values", async () => {
    expect(issuesOf(validateDataset(setCell(await sampleRaw(), "bids", 3, "is_winner", "")))).toEqual([]);
    expectOnlyIssue(setCell(await sampleRaw(), "bids", 3, "is_winner", "yes"), {
      file: "bids.csv", row: 3, field: "is_winner", message: /TRUE or FALSE/,
    });
  });

  it("rejects the same company bidding twice on one tender", async () => {
    const raw = setCell(await sampleRaw(), "bids", 3, "supplier_register", "0000001");
    expectOnlyIssue(raw, { file: "bids.csv", row: 3, field: "supplier_register", message: /already has a bid .* in row 2/ });
  });
});

describe("incomplete bid lists", () => {
  it("requires reported_bidder_count for a COMPLETE list", async () => {
    const raw = setCell(await sampleRaw(), "tenders", 2, "reported_bidder_count", "");
    expectOnlyIssue(raw, { file: "tenders.csv", row: 2, field: "reported_bidder_count", message: /required when bid_list_status is COMPLETE/ });
  });

  it("rejects COMPLETE when the bid rows don't match the reported count", async () => {
    const raw = removeRows(await sampleRaw(), "bids", (c) => c.supplier_register === "0000003");
    expectOnlyIssue(raw, { file: "tenders.csv", row: 2, field: "bid_list_status", message: /COMPLETE, but bids.csv has 2 bid\(s\).*reported_bidder_count is 3/ });
  });

  it("allows PARTIAL with fewer rows than reported, but not more", async () => {
    expect(issuesOf(validateDataset(await sampleRaw()))).toEqual([]); // T003: 2 of 4

    const raw = setCell(await sampleRaw(), "tenders", 4, "reported_bidder_count", "1");
    expectOnlyIssue(raw, { file: "tenders.csv", row: 4, field: "reported_bidder_count", message: /is 1, but bids.csv has 2 bids/ });
  });

  it("accepts a COMPLETE list with zero bids when a document says so", async () => {
    const raw = await sampleRaw();
    setCell(raw, "tenders", 3, "bid_list_status", "COMPLETE");
    setCell(raw, "tenders", 3, "reported_bidder_count", "0");
    expect(issuesOf(validateDataset(raw))).toEqual([]);
  });
});

describe("tender rules", () => {
  it("requires verified_at for VERIFIED tenders", async () => {
    const raw = setCell(await sampleRaw(), "tenders", 2, "verified_at", "");
    expectOnlyIssue(raw, { file: "tenders.csv", row: 2, field: "verified_at", message: /required when verification_status is VERIFIED/ });
  });

  it("requires link_note for MANUAL matches", async () => {
    const raw = setCell(await sampleRaw(), "tenders", 4, "link_note", "");
    expectOnlyIssue(raw, { file: "tenders.csv", row: 4, field: "link_note", message: /required when match_method is MANUAL/ });
  });
});

describe("references between files (foreign keys)", () => {
  it("reports a missing source document", async () => {
    const raw = setCell(await sampleRaw(), "budget_lines", 2, "source_document_id", "D999");
    expectOnlyIssue(raw, { file: "budget_lines.csv", row: 2, field: "source_document_id", message: /"D999" does not match any id in source_documents.csv/ });
  });

  it("suggests the right ID when only the case differs", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 2, "tender_id", "t001");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 2, field: "tender_id", message: /did you mean "T001"\?/ });
  });

  it("checks every reference column", async () => {
    const raw = await sampleRaw();
    setCell(raw, "admin_units", 3, "parent_code", "NOPE");
    setCell(raw, "projects", 2, "admin_unit_code", "NOPE");
    setCell(raw, "tenders", 2, "source_document_id", "NOPE");
    setCell(raw, "bids", 2, "tender_id", "NOPE");
    setCell(raw, "contracts", 3, "extension_source_document_id", "NOPE");
    setCell(raw, "contracts", 2, "handover_source_document_id", "NOPE");
    setCell(raw, "progress_reports", 2, "project_id", "NOPE");
    const fields = issuesOf(validateDataset(raw))
      .filter((i) => i.message.includes('"NOPE" does not match'))
      .map((i) => `${i.file}:${i.field}`)
      .sort();
    expect(fields).toEqual([
      "admin_units.csv:parent_code",
      "bids.csv:tender_id",
      "contracts.csv:extension_source_document_id",
      "contracts.csv:handover_source_document_id",
      "progress_reports.csv:project_id",
      "projects.csv:admin_unit_code",
      "tenders.csv:source_document_id",
    ]);
  });

  it("does not report a reference twice when the cell already has a format error", async () => {
    const raw = setCell(await sampleRaw(), "bids", 2, "source_document_id", "D 005");
    expect(issuesOf(validateDataset(raw))).toHaveLength(1);
  });

  it("rejects duplicate IDs regardless of case", async () => {
    const raw = await sampleRaw();
    appendRow(raw, "source_documents", {
      id: "d001",
      url: "https://example.org/sample/dup.pdf",
      publisher: "ЖИШЭЭ",
      title: "ЖИШЭЭ",
      doc_type: "OTHER",
      retrieved_at: "2026-01-01",
    });
    expectOnlyIssue(raw, { file: "source_documents.csv", row: 17, field: "id", message: /duplicate id "d001" \(already used in row 2\)/ });
  });

  it("rejects duplicate slugs", async () => {
    const raw = setCell(await sampleRaw(), "projects", 3, "slug", "zhishee-sport-talbai");
    expectOnlyIssue(raw, { file: "projects.csv", row: 4, field: "slug", message: /duplicate slug/ });
  });

  it("rejects a loop in the admin unit hierarchy", async () => {
    const raw = setCell(await sampleRaw(), "admin_units", 2, "parent_code", "SAMPLE-BZD-01");
    const issues = issuesOf(validateDataset(raw));
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.every((i) => i.field === "parent_code" && /loops back/.test(i.message))).toBe(true);
  });

  it("requires every project to have a budget line", async () => {
    const raw = removeRows(await sampleRaw(), "budget_lines", (c) => c.project_id === "P003");
    expectOnlyIssue(raw, { file: "projects.csv", row: 4, field: "id", message: /has no row in budget_lines.csv/ });
  });

  it("rejects a contract linked to another project's tender", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 3, "tender_id", "T001");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 3, field: "tender_id", message: /belongs to project "P001", but this contract is for project "P003"/ });
  });

  it("rejects a contract linked to a REJECTED tender", async () => {
    const raw = await sampleRaw();
    appendRow(raw, "contracts", {
      project_id: "P002",
      tender_id: "T002",
      supplier_register: "0000006",
      supplier_name: "ЖИШЭЭ Гэрэл ХХК",
      amount: "90",
      amount_unit: "MILLION_MNT",
      source_document_id: "D009",
    });
    expectOnlyIssue(raw, { file: "contracts.csv", row: 4, field: "tender_id", message: /REJECTED/ });
  });
});

describe("contract extensions", () => {
  it("requires the document that extended the contract", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 3, "extension_source_document_id", "");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 3, field: "extension_source_document_id", message: /required when extended_end_date/ });
  });

  it("requires the extended date to be after the original end date", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 3, "extended_end_date", "2026-08-31");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 3, field: "extended_end_date", message: /later than end_date/ });
  });

  it("requires the original end date when extended", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 3, "end_date", "");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 3, field: "end_date", message: /required when extended_end_date/ });
  });

  it("rejects an extension document without an extended date", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 3, "extended_end_date", "");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 3, field: "extension_source_document_id", message: /must be blank/ });
  });

  it("rejects an end date before the start date", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 2, "end_date", "2026-06-30");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 2, field: "end_date", message: /earlier than start_date/ });
  });
});

describe("handed-over projects", () => {
  it("requires the document that records the handover", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 2, "handover_source_document_id", "");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 2, field: "handover_source_document_id", message: /required when handed_over_at/ });
  });

  it("rejects a handover document without a handover date", async () => {
    const raw = setCell(await sampleRaw(), "contracts", 2, "handed_over_at", "");
    expectOnlyIssue(raw, { file: "contracts.csv", row: 2, field: "handover_source_document_id", message: /must be blank/ });
  });
});

describe("progress reports", () => {
  it("accepts a trailing % and decimals", async () => {
    const raw = setCell(await sampleRaw(), "progress_reports", 2, "percent", "87.5 %");
    const result = validateDataset(raw);
    expect(issuesOf(result)).toEqual([]);
    if (result.ok) expect(result.dataset.progressReports[0]!.percent).toBe(87.5);
  });

  it("rejects two reports for one project on the same date", async () => {
    const raw = setCell(await sampleRaw(), "progress_reports", 3, "report_date", "2026-08-20");
    expectOnlyIssue(raw, { file: "progress_reports.csv", row: 3, field: "report_date", message: /already has a progress report dated 2026-08-20 in row 2/ });
  });
});

describe("budget lines", () => {
  it("keeps conflicting same-date amendments (resolution happens later, not at import)", async () => {
    const result = validateDataset(await sampleRaw());
    if (!result.ok) throw new Error("sample invalid");
    const p2 = result.dataset.budgetLines.filter((b) => b.projectId === "P002" && b.kind === "AMENDED");
    expect(p2.map((b) => b.amountMnt)).toEqual([165_000_000n, 158_500_000n]);
  });

  it("stores the normalized amount, unit and original text", async () => {
    const result = validateDataset(await sampleRaw());
    if (!result.ok) throw new Error("sample invalid");
    expect(result.dataset.budgetLines[1]).toMatchObject({
      amountMnt: 300_000_000n,
      amountUnit: "THOUSAND_MNT",
      originalAmountText: "300,000",
    });
  });
});

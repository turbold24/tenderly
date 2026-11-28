/**
 * The assistant's tools: six read-only lookups over the queries the pages
 * use (lib/data/queries.ts), so REJECTED rows are never in a result and a new
 * import is in the next answer. No tool writes, and none takes a query
 * language: the model chooses among fixed filters.
 *
 * Server only. Each lookup reports the pages and documents it read through
 * `onSources`; those, not the model's text, become the links under an answer.
 */
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { projectExport } from "@/lib/data/export";
import { type Scope, getCoverageRows, getLatestImportRun, getProjectList, getProjectPage, getSearchRows, getSupplierRows } from "@/lib/data/queries";
import { buildSuppliers } from "@/lib/data/suppliers";
import { getUnit, UNIT_CODES } from "@/lib/districts";
import { formatDate } from "@/lib/format";
import { buildSearchIndex } from "@/lib/search";
import { RULES } from "@/lib/signals/rules";
import { type Answer, MAX_ROWS, overviewAnswer, projectAnswer, projectsAnswer, searchAnswer, supplierAnswer, suppliersAnswer } from "./answers";
import type { ChatSource } from "./protocol";

export type ToolHooks = {
  /** A lookup started; `label` is shown to the reader while it runs. */
  onStatus: (label: string) => void;
  onSources: (sources: ChatSource[]) => void;
};

const districtCode = z
  .enum(UNIT_CODES as [string, ...string[]])
  .optional()
  .describe("Code of a district of Ulaanbaatar or of an aimag to narrow to. Leave out for the whole city (Ulaanbaatar).");

const limit = z
  .number()
  .int()
  .min(0)
  .max(MAX_ROWS)
  .optional()
  .describe(`Rows to return, at most ${MAX_ROWS}. Default 10. Use 0 when the question only needs the count or the totals, which are always returned.`);

const NOT_FOUND = { found: false, note: "No such record. Use the search tool to find the right slug." };

export function chatTools({ onStatus, onSources }: ToolHooks) {
  /** Runs one lookup; a failure is told to the model as data, never thrown at the reader. */
  const lookup = async (label: string, run: () => Promise<Answer | null>): Promise<string> => {
    onStatus(label);
    try {
      const answer = await run();
      if (!answer) return JSON.stringify(NOT_FOUND);
      onSources(answer.sources);
      return JSON.stringify(answer.data);
    } catch (error) {
      console.error("chat tool failed:", error);
      return JSON.stringify({ error: "The lookup failed. Tell the reader the data could not be read just now." });
    }
  };

  /** No code is the whole city, as the tools' descriptions say. */
  const scopeFor = (code?: string): Scope => (code ? `unit:${code}` : "capital");

  /** Suppliers of a scope, each carrying the country-wide signal, as on the supplier pages. */
  const suppliersOf = async (code?: string) => {
    const signalOf = new Map(buildSuppliers(await getSupplierRows("all")).map((s) => [s.identity.key, s.signal]));
    return buildSuppliers(await getSupplierRows(scopeFor(code))).map((s) => ({ ...s, signal: signalOf.get(s.identity.key) ?? s.signal }));
  };

  return [
    betaZodTool({
      name: "search",
      description:
        "Find projects, suppliers and tender codes by name, project ID, register number or tender code. Returns slugs for get_project and get_supplier. Use it whenever the reader names something and you do not have its slug. Matches whole words of the query, so search for the distinctive words only.",
      inputSchema: z.object({ query: z.string().min(2).max(100).describe("Words of the name, or the ID or code, in Mongolian Cyrillic as written on the site.") }),
      run: ({ query }) =>
        lookup("Нэрээр хайж байна", async () => {
          const [rows, supplierRows] = await Promise.all([getSearchRows(), getSupplierRows("all")]);
          const entries = buildSearchIndex({
            projects: rows.projects.map((p) => ({ slug: p.slug, id: p.id, name: p.name, districtName: getUnit(p.districtCode)?.name ?? null, aimag: getUnit(p.districtCode)?.kind === "aimag" })),
            suppliers: buildSuppliers(supplierRows).map((s) => ({ slug: s.identity.slug, names: s.names, register: s.identity.register })),
            tenders: rows.tenders,
          });
          return searchAnswer(entries, query);
        }),
    }),

    betaZodTool({
      name: "list_projects",
      description:
        "Count, total and list projects, filtered and sorted. Always returns how many projects match and their total cost per budget level, so use it for any 'how many' or 'how much' question about projects, and for rankings. Amounts are the total budgeted cost in tögrög.",
      inputSchema: z.object({
        districtCode,
        steps: z
          .array(
            z.object({
              step: z.enum(["budget", "tender", "contract", "funding"]),
              state: z
                .enum(["FOUND", "SEARCHED_NOT_FOUND", "NOT_SEARCHED", "NO_DATA"])
                .describe("FOUND: recorded. SEARCHED_NOT_FOUND: looked for, not found. NOT_SEARCHED: not looked for yet. NO_DATA: anything but FOUND."),
            }),
          )
          .max(4)
          .optional()
          .describe("Keep projects whose money-trail step is in the given state; all given conditions must hold."),
        signalCategory: z.enum(["ATTENTION", "DATA_GAP", "NONE"]).optional().describe("Keep projects with a fired signal of this category; NONE: no fired signal."),
        ruleId: z.enum(RULES.map((r) => r.id) as [string, ...string[]]).optional().describe("Keep projects where this signal rule fired."),
        minAmountMnt: z.number().min(0).optional().describe("Lowest total cost in tögrög, e.g. 1000000000 for one billion."),
        maxAmountMnt: z.number().min(0).optional().describe("Highest total cost in tögrög."),
        nameContains: z.string().max(100).optional().describe("Text the project name or ID must contain."),
        sort: z.enum(["id", "amount-desc", "amount-asc"]).optional(),
        limit,
      }),
      run: ({ districtCode: code, ...args }) =>
        lookup("Төслүүдийг шүүж байна", async () => projectsAnswer(await getProjectList(scopeFor(code)), args, code ? getUnit(code) : undefined)),
    }),

    betaZodTool({
      name: "get_project",
      description:
        "Everything recorded about one project: budget lines, tenders with their bids, contracts, financing reports, signals with their wording, and source documents. Needs the project's slug (its ID in lower case, e.g. bzd-2026-001).",
      inputSchema: z.object({ slug: z.string().min(1).max(80) }),
      run: ({ slug }) =>
        lookup("Төслийн мэдээллийг уншиж байна", async () => {
          const page = await getProjectPage(slug.trim().toLowerCase());
          if (!page) return null;
          const asOf = formatDate((await getLatestImportRun())?.asOfDate);
          return projectAnswer(projectExport(page.project, page.sources, asOf));
        }),
    }),

    betaZodTool({
      name: "list_suppliers",
      description:
        "Count and rank suppliers (companies that hold contracts or placed bids) by the total of their recorded contracts, with each one's share of all recorded contracts and whether the repeat-winner signal fired.",
      inputSchema: z.object({
        districtCode,
        nameContains: z.string().max(100).optional().describe("Text the supplier's name or register number must contain."),
        onlyWithContracts: z.boolean().optional().describe("Leave out suppliers that only placed bids."),
        onlyRepeatWinnerFired: z.boolean().optional(),
        limit,
      }),
      run: ({ districtCode: code, ...args }) =>
        lookup("Нийлүүлэгчдийг шүүж байна", async () => suppliersAnswer(await suppliersOf(code), args, code ? getUnit(code) : undefined)),
    }),

    betaZodTool({
      name: "get_supplier",
      description: "One supplier's contracts and bids across the whole city, with the repeat-winner signal. Needs the supplier's slug from search or list_suppliers.",
      inputSchema: z.object({ slug: z.string().min(1).max(80) }),
      run: ({ slug }) =>
        lookup("Нийлүүлэгчийн мэдээллийг уншиж байна", async () => {
          const suppliers = await suppliersOf();
          const supplier = suppliers.find((s) => s.identity.slug === slug.trim());
          return supplier ? supplierAnswer(supplier, suppliers.reduce((sum, s) => sum + s.contractAmountMnt, 0n)) : null;
        }),
    }),

    betaZodTool({
      name: "get_overview",
      description:
        "The big picture of the city or of one district: number of projects, tenders, contracts and bids, total cost per budget level (and per district when city-wide), how complete the data is, and how many times each signal rule fired.",
      inputSchema: z.object({ districtCode }),
      run: ({ districtCode: code }) =>
        lookup("Нэгдсэн тоог гаргаж байна", async () => {
          const [rows, coverageRows] = await Promise.all([getProjectList(scopeFor(code)), getCoverageRows(scopeFor(code))]);
          return overviewAnswer(rows, coverageRows, code ? getUnit(code) : undefined);
        }),
    }),
  ];
}

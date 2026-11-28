/**
 * End-to-end check: import → signals → pages, on TEST_DATABASE_URL (wiped).
 *
 *   pnpm e2e                build with no reachable database, then check
 *   pnpm e2e --skip-build   reuse the existing .next build
 *
 * For data/sample and then data/sheets it:
 *   1. imports with the real CLI (which also writes the signals);
 *   2. starts the production server (`next start`) on the test database;
 *   3. fetches the home page, every project page and an unknown slug, and
 *      checks them against the database: names, totals, every signal's title,
 *      status, formula and unverified marker, and that nothing cited only by
 *      REJECTED rows is shown;
 *   4. fetches the supplier list and every supplier page, each project's
 *      JSON download, and the methodology, coverage and khoroo map pages, and
 *      checks their counts and links against the database too.
 * data/sample also has hand-written expectations. Exits 1 on any failure.
 */
import "dotenv/config";
import { type ChildProcess, spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { budgetTotals, resolveBudgets } from "@/lib/budget/effective";
import { createPrismaClient } from "@/lib/db";
import { formatIsoDate, parseIsoDate } from "@/lib/dates";
import { DISTRICTS, districtPath, getDistrict } from "@/lib/districts";
import { CITY_PATH, PROVINCES, provinceLabel } from "@/lib/provinces";
import { formatMnt } from "@/lib/format";
import { EXIT, runImportCli } from "@/lib/import/cli";
import { KHOROO_COUNT, khoroosFromName } from "@/lib/khoroo";
import { GAPS, REGISTER_BY_NAME, UNKNOWN_AMOUNT, UNVERIFIED_BASIS, WHATS_NEW } from "@/lib/labels";
import { RULE_TITLES, describeSignal } from "@/lib/signals/messages";
import { INDICATOR_CATALOGUE } from "@/lib/signals/catalogue";
import { FAMILY_NAMES } from "@/lib/signals/config";
import { CORE_INDICATORS, STAGE_NAMES } from "@/lib/signals/core";
import { METHODOLOGY } from "@/lib/signals/methodology";
import { scoreProject } from "@/lib/signals/score";
import { RULES } from "@/lib/signals/rules";
import { REPEAT_WINNER } from "@/lib/signals/supplier-rules";
import { supplierIdentity } from "@/lib/suppliers";
import { STATES } from "@/lib/states";
import type { Json } from "@/lib/signals/types";
import { assertSafeTestDatabase } from "./test-database";

const BZD = getDistrict("BZD")!;

const AS_OF = "2026-11-14";
const NEXT_BIN = path.join("node_modules", "next", "dist", "bin", "next");
const UNREACHABLE_DB = "postgresql://nobody:nothing@127.0.0.1:1/none";
/** A stand-in for the team's Google Form: the pages only build links to it, nothing fetches it. */
const FORM_URL = "https://docs.google.com/forms/d/e/E2E-FORM/viewform";
const FORM_ENV = { SUBMIT_FORM_URL: FORM_URL, SUBMIT_FORM_ENTRY_PROJECT: "111", SUBMIT_FORM_ENTRY_ITEM: "222" };
const NO_FORM_ENV = { SUBMIT_FORM_URL: "", SUBMIT_FORM_ENTRY_PROJECT: "", SUBMIT_FORM_ENTRY_ITEM: "" };

const failures: string[] = [];
let passed = 0;

function check(ok: boolean, what: string): void {
  if (ok) passed += 1;
  else failures.push(what);
}

async function main(): Promise<void> {
  const testUrl = process.env.TEST_DATABASE_URL;
  if (!testUrl) throw new Error("Set TEST_DATABASE_URL (see .env.example); pnpm e2e wipes it.");
  assertSafeTestDatabase(testUrl, process.env.DATABASE_URL);

  console.log("Migrating the test database …");
  await run(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], { DATABASE_URL: testUrl });

  if (!process.argv.includes("--skip-build")) {
    console.log("Building with no reachable database …");
    await run(process.execPath, [NEXT_BIN, "build"], { DATABASE_URL: UNREACHABLE_DB });
    check(true, "build without a database");
  }

  // The one table an import never clears: start the "what's new" list afresh.
  const prisma = createPrismaClient(testUrl);
  await prisma.importChange.deleteMany().finally(() => prisma.$disconnect());

  for (const dir of ["data/sample", "data/sheets"]) {
    console.log(`\n${dir}`);
    const out: string[] = [];
    const code = await runImportCli([dir, `--as-of=${AS_OF}`], { DATABASE_URL: testUrl, NODE_ENV: "test" }, {
      out: (line) => out.push(line),
      err: (line) => out.push(line),
    });
    for (const line of out) console.log(`  ${line}`);
    if (code !== EXIT.ok) {
      failures.push(`${dir}: import exited with ${code}`);
      continue;
    }
    const port = await freePort();
    // The sample run has the submission form configured, the real-data run has not, so both are checked.
    const withForm = dir === "data/sample";
    const server = await startServer(port, testUrl, withForm ? FORM_ENV : NO_FORM_ENV);
    try {
      await checkSite(`http://127.0.0.1:${port}`, testUrl, dir === "data/sample", withForm);
    } finally {
      await stop(server);
    }
  }

  console.log(`\n${passed} checks passed, ${failures.length} failed.`);
  for (const f of failures) console.log(`  ✗ ${f}`);
  process.exitCode = failures.length === 0 ? 0 : 1;
}

// ------------------------------------------------------------------ checks

async function checkSite(base: string, dbUrl: string, isSample: boolean, withForm: boolean): Promise<void> {
  const prisma = createPrismaClient(dbUrl);
  try {
    const run = await prisma.importRun.findFirstOrThrow();
    const projects = await prisma.project.findMany({
      orderBy: { id: "asc" },
      include: {
        sourceDocument: true,
        budgetLines: { include: { sourceDocument: true } },
        tenders: { include: { sourceDocument: true, bids: { include: { sourceDocument: true, registerSourceDocument: true } } } },
        contracts: {
          include: { sourceDocument: true, amendmentSourceDocument: true, handoverSourceDocument: true, registerSourceDocument: true },
        },
        progressReports: { include: { sourceDocument: true } },
        signals: true,
      },
    });

    // Home page.
    const home = await page(`${base}/`);
    check(home.status === 200, "home page returns 200");
    check(home.text.includes(`Өгөгдлийн огноо: ${formatIsoDate(run.asOfDate)}`), "home footer shows the import's as-of date");
    check(home.text.includes(`Төсөл ${projects.length}`), `home shows ${projects.length} projects`);
    const list = await page(`${base}/tusul`);
    check(list.status === 200, "/tusul returns 200");
    check(home.html.includes('href="/tusul"'), "home links to /tusul");
    for (const p of projects) {
      check(list.html.includes(`href="/tusul/${p.slug}"`), `/tusul links to /tusul/${p.slug}`);
    }

    // The national home shows the 21 aimags and the capital; only the capital has data and a page.
    check(home.text.includes(`1 / ${PROVINCES.length} орон нутаг өгөгдөлтэй`), `home counts 1 of ${PROVINCES.length} provinces with data`);
    check(hasLink(home.html, CITY_PATH), `home links to ${CITY_PATH}`);
    check(PROVINCES.every((p) => home.html.includes(`${provinceLabel(p)}: `)), "home's map names every province");
    check((await page(`${base}/aimag/dornod`)).status === 404, "an aimag without data returns 404");

    // The city page lists all nine districts; only those with projects link to their pages.
    const city = await page(`${base}${CITY_PATH}`);
    check(city.status === 200, `${CITY_PATH} returns 200`);
    const withData = new Set(projects.map((p) => p.districtCode));
    check(city.text.includes(`Өгөгдөлтэй дүүрэг ${withData.size} / ${DISTRICTS.length}`), `the city page counts ${withData.size} of ${DISTRICTS.length} districts with data`);
    for (const d of DISTRICTS) {
      check(city.text.includes(`${d.name} дүүрэг`), `the city page names ${d.name} district`);
      check(hasLink(city.html, districtPath(d)) === withData.has(d.code), `the city page links to ${districtPath(d)} only if it has projects`);
      if (!withData.has(d.code)) check((await page(`${base}${districtPath(d)}`)).status === 404, `${districtPath(d)} returns 404 while it has no projects`);
    }
    check((await page(`${base}/duureg/BZD`)).status === 404, "a district slug in upper case returns 404");
    check((await page(`${base}/duureg/does-not-exist`)).status === 404, "an unknown district returns 404");

    // Both datasets are all Баянзүрх, so its pages show every project.
    check(withData.size === 1 && withData.has(BZD.code), "every project is in Баянзүрх");
    const districtHome = districtPath(BZD);
    const home2 = await page(`${base}${districtHome}`);
    check(home2.status === 200, `${districtHome} returns 200`);
    const districtList = await page(`${base}${districtPath(BZD, "/tusul")}`);
    check(districtList.status === 200, `${districtPath(BZD, "/tusul")} returns 200`);
    for (const p of projects) {
      check(districtList.html.includes(`href="/tusul/${p.slug}"`), `${districtPath(BZD, "/tusul")} links to /tusul/${p.slug}`);
    }
    for (const path of ["", "/tusul", "/gazriin-zurag", "/niiluulegch", "/burdel"]) {
      check(home2.html.includes(`href="${districtPath(BZD, path)}"`), `the header inside the district links to ${districtPath(BZD, path)}`);
    }
    for (const path of ["/niiluulegch", "/burdel"]) {
      check((await page(`${base}${districtPath(BZD, path)}`)).status === 200, `${districtPath(BZD, path)} returns 200`);
    }
    const totals = budgetTotals(projects.map((p) => resolveBudgets(p.budgetLines)), "TOTAL_COST");
    for (const t of totals) check(home2.text.includes(formatMnt(t.totalMnt)), `${districtHome} shows the ${t.level} total ${formatMnt(t.totalMnt)}`);
    const attention = projects.filter((p) => p.signals.some((s) => s.category === "ATTENTION" && s.status === "FIRED")).length;
    // The count sits in its own element, so the text has a space before the full stop.
    check(
      new RegExp(`${STATES.ATTENTION.label} дохиотой төсөл: ${attention}(?!\\d)`).test(home2.text),
      `${districtHome} counts ${attention} project(s) with a fired attention signal`,
    );
    const contracts = projects.flatMap((p) => kept(p.contracts));
    if (contracts.length > 0) {
      const contractTotal = formatMnt(contracts.reduce((sum, c) => sum + c.amountMnt, 0n));
      check(home2.text.includes(contractTotal), `${districtHome} shows the recorded contract total ${contractTotal}`);
      check(home2.text.includes(`${contracts.length} гэрээ`), `${districtHome} counts ${contracts.length} contract(s)`);
    }

    // Project pages.
    for (const p of projects) {
      const where = `/tusul/${p.slug}`;
      const res = await page(`${base}${where}`);
      check(res.status === 200, `${where} returns 200`);
      check(res.text.includes(norm(p.name)), `${where} shows the project name`);
      check(res.text.includes("Санхүүжилтийн гүйцэтгэл"), `${where} names the fourth step "Санхүүжилтийн гүйцэтгэл"`);
      check(!/\d%\s*дууссан/.test(res.text), `${where} never says "N% дууссан"`);

      const hasMilestone = res.html.includes('id="physical-milestone"');
      check(hasMilestone === (p.id === "BZD-2026-060"), `${where} scopes the physical milestone to Kindergarten No. 64`);
      if (p.id === "BZD-2026-060") {
        check(/<time\b[^>]*\bdatetime="2025-08-01"[^>]*>2025-08-01<\/time>/i.test(res.html), `${where} dates the kindergarten opening`);
        check(res.html.includes('href="https://isee.mn/n/81137"'), `${where} links to the opening report`);
      }

      for (const s of p.signals) {
        const text = describeSignal({ ruleId: s.ruleId, status: s.status, inputs: s.inputs as Json });
        // Badges lead the card: the status badge comes right before the title.
        check(res.text.includes(`${STATES[s.status].label} ${norm(text.title)}`), `${where}: ${s.ruleId} shows as ${s.status}`);
        for (const line of text.lines) check(res.text.includes(norm(line)), `${where}: ${s.ruleId} shows "${line}"`);
        if (text.reason) check(res.text.includes(norm(text.reason)), `${where}: ${s.ruleId} gives its reason`);
      }
      const flagged = p.signals.filter((s) => s.basedOnUnverified).length;
      check(count(res.text, UNVERIFIED_BASIS) === flagged, `${where} marks ${flagged} signal(s) as based on unverified data`);

      // Nothing cited only by REJECTED rows reaches the page.
      const rows = [
        ...p.budgetLines,
        ...p.tenders.flatMap((t) => [t, ...t.bids.map((b) => ({ ...b, verificationStatus: t.verificationStatus }))]),
        ...p.contracts,
        ...p.progressReports,
      ];
      const shownDocs = new Set([
        p.sourceDocument?.title,
        ...rows.filter((r) => r.verificationStatus !== "REJECTED").flatMap((r) => docsOf(r)),
      ]);
      for (const title of new Set(rows.filter((r) => r.verificationStatus === "REJECTED").flatMap((r) => docsOf(r)))) {
        if (!shownDocs.has(title)) check(!res.text.includes(norm(title)), `${where} does not show "${title}", cited only by REJECTED rows`);
      }
      const shownAmounts = new Set(
        [...p.budgetLines.filter((l) => l.verificationStatus !== "REJECTED").map((l) => l.amountMnt),
          ...p.contracts.filter((c) => c.verificationStatus !== "REJECTED").map((c) => c.amountMnt),
          ...p.tenders.flatMap((t) => [t.budgetAmountMnt, ...t.bids.map((b) => b.priceMnt)])].map((a) => (a === null ? "" : formatMnt(a))),
      );
      for (const l of p.budgetLines.filter((x) => x.verificationStatus === "REJECTED")) {
        const amount = formatMnt(l.amountMnt);
        if (!shownAmounts.has(amount)) check(!res.text.includes(amount), `${where} does not show the REJECTED budget amount ${amount}`);
      }
    }

    const missing = await page(`${base}/tusul/does-not-exist`);
    check(missing.status === 404, "an unknown project returns 404");

    // The header's "Өгөгдлийн тухай" opens /argachlal; /burdel is a tab on it.
    check(hasLink((await page(`${base}/argachlal`)).html, "/burdel"), "/argachlal links to /burdel");
    check(hasLink((await page(`${base}/burdel`)).html, "/argachlal"), "/burdel links to /argachlal");
    for (const href of ["/tusul", "/gazriin-zurag", "/niiluulegch", "/argachlal"]) {
      check(home.html.includes(`href="${href}"`), `the header links to ${href}`);
    }
    await checkSuppliers(base, projects);
    await checkDownloads(base, projects, formatIsoDate(run.asOfDate));
    await checkSearch(base, projects);
    await checkMethodology(base);
    await checkRiskIndex(base, prisma, projects);
    await checkCoverage(base, projects);
    await checkGaps(base, projects, withForm);
    await checkChanges(base, prisma, projects);
    await checkKhorooMap(base, projects);

    if (isSample) await checkSampleExpectations(base);
  } finally {
    await prisma.$disconnect();
  }
}

type ProjectRow = {
  id: string;
  slug: string;
  name: string;
  budgetLines: { verificationStatus: string; amountMnt: bigint | null }[];
  tenders: {
    id: string;
    tenderCode: string | null;
    verificationStatus: string;
    bidListStatus: string;
    bids: { supplierName: string; supplierRegister: string | null; registerSourceDocument: { url: string } | null; priceMnt: bigint | null }[];
  }[];
  contracts: {
    supplierName: string;
    supplierRegister: string | null;
    registerSourceDocument: { url: string } | null;
    amountMnt: bigint;
    signedAt: Date | null;
    handedOverAt: Date | null;
    verificationStatus: string;
  }[];
  progressReports: { verificationStatus: string }[];
  signals: { ruleId: string; status: string; indicatorScore: number | null }[];
};

const kept = <T extends { verificationStatus: string }>(rows: T[]): T[] => rows.filter((r) => r.verificationStatus !== "REJECTED");

/** The supplier list and every supplier page, grouped here from the rows rather than by the page's own code. */
async function checkSuppliers(base: string, projects: ProjectRow[]): Promise<void> {
  type Group = {
    slug: string;
    names: Set<string>;
    contracts: number;
    amountMnt: bigint;
    projectSlugs: Set<string>;
    onProjectPages: Set<string>;
    /** Rows that carry a register number, and how many of them took it from a registry record. */
    registered: number;
    registryUrls: string[];
  };
  const groups = new Map<string, Group>();
  const rejectedOnly = new Map<string, string>();
  const add = (
    row: { supplierName: string; supplierRegister: string | null; registerSourceDocument: { url: string } | null },
    project: ProjectRow,
    contractAmount: bigint | null,
  ) => {
    const identity = supplierIdentity(row);
    let group = groups.get(identity.key);
    if (!group) {
      group = {
        slug: identity.slug,
        names: new Set(),
        contracts: 0,
        amountMnt: 0n,
        projectSlugs: new Set(),
        onProjectPages: new Set(),
        registered: 0,
        registryUrls: [],
      };
      groups.set(identity.key, group);
    }
    if (row.supplierRegister) group.registered += 1;
    if (row.registerSourceDocument) group.registryUrls.push(row.registerSourceDocument.url);
    group.names.add(norm(row.supplierName));
    group.projectSlugs.add(project.slug);
    if (contractAmount !== null) {
      group.contracts += 1;
      group.amountMnt += contractAmount;
    }
  };
  for (const p of projects) {
    for (const c of p.contracts) {
      if (c.verificationStatus === "REJECTED") rejectedOnly.set(supplierIdentity(c).key, supplierIdentity(c).slug);
      else add(c, p, c.amountMnt);
    }
    for (const t of p.tenders) {
      for (const b of t.bids) {
        if (t.verificationStatus === "REJECTED") rejectedOnly.set(supplierIdentity(b).key, supplierIdentity(b).slug);
        else add(b, p, null);
      }
    }
  }

  const list = await page(`${base}/niiluulegch`);
  check(list.status === 200, "/niiluulegch returns 200");
  const withContract = [...groups.values()].filter((g) => g.contracts > 0).length;
  check(
    list.text.includes(`${groups.size} нийлүүлэгч · ${withContract} нь гэрээтэй`),
    `/niiluulegch counts ${groups.size} supplier(s), ${withContract} with a contract`,
  );

  for (const g of groups.values()) {
    const where = `/niiluulegch/${g.slug}`;
    check(hasLink(list.html, where), `/niiluulegch links to ${where}`);
    const res = await page(`${base}${encodeURI(where)}`);
    check(res.status === 200, `${where} returns 200`);
    check([...g.names].some((name) => res.text.includes(name)), `${where} shows the supplier's name`);
    check(res.text.includes(`Гэрээ ${g.contracts} `), `${where} counts ${g.contracts} contract(s)`);
    if (g.contracts > 0) check(res.text.includes(formatMnt(g.amountMnt)), `${where} shows the contract total ${formatMnt(g.amountMnt)}`);
    for (const slug of g.projectSlugs) check(hasLink(res.html, `/tusul/${slug}`), `${where} links to /tusul/${slug}`);
    check(res.text.includes(norm(RULE_TITLES[REPEAT_WINNER.id] ?? "")), `${where} shows the repeat-winner signal`);
    // A register no bid or contract document gives is said to be a match by name, with the registry record it came from.
    const byName = g.registered > 0 && g.registryUrls.length === g.registered;
    check(res.text.includes(REGISTER_BY_NAME) === byName, `${where} ${byName ? "says" : "does not say"} its register was matched by name`);
    for (const url of g.registryUrls) check(res.html.includes(`href="${url}"`), `${where} links to the registry record ${url}`);
    // The project pages link back (checked on the first project only, to keep the page count down).
    const first = [...g.projectSlugs][0]!;
    const project = await page(`${base}/tusul/${first}`);
    check(hasLink(project.html, where), `/tusul/${first} links to ${where}`);
  }

  for (const [key, slug] of rejectedOnly) {
    if (groups.has(key)) continue;
    const res = await page(`${base}${encodeURI(`/niiluulegch/${slug}`)}`);
    check(res.status === 404, `/niiluulegch/${slug}, named only by REJECTED rows, returns 404`);
  }
  const missing = await page(`${base}/niiluulegch/does-not-exist`);
  check(missing.status === 404, "an unknown supplier returns 404");
}

/** The header search's index, compared with the database rows. */
async function checkSearch(base: string, projects: ProjectRow[]): Promise<void> {
  const where = "/khailt.json";
  const res = await fetch(`${base}${where}`);
  check(res.status === 200, `${where} returns 200`);
  check((res.headers.get("content-type") ?? "").startsWith("application/json"), `${where} is served as JSON`);
  let entries: { kind: string; label: string; href: string }[];
  try {
    entries = (await res.json()).entries;
  } catch {
    failures.push(`${where} is not valid JSON`);
    return;
  }
  const has = (kind: string, label: string, href: string) => entries.some((e) => e.kind === kind && e.label === label && e.href === href);
  const ofKind = (kind: string) => entries.filter((e) => e.kind === kind);
  check(ofKind("project").length === projects.length, `${where} lists ${projects.length} projects`);
  for (const p of projects) check(has("project", p.name, `/tusul/${p.slug}`), `${where} finds ${p.id} by name`);

  const codes = new Set<string>();
  const rejectedOnly = new Set<string>();
  for (const p of projects) {
    for (const t of p.tenders) {
      const code = t.tenderCode?.trim();
      if (!code) continue;
      const key = `${code}\n${p.slug}`;
      if (kept([t]).length > 0) {
        codes.add(key);
        check(has("tender", code, `/tusul/${p.slug}#tender`), `${where} finds tender ${code} of ${p.id}`);
      } else rejectedOnly.add(key);
    }
  }
  for (const key of rejectedOnly) {
    if (codes.has(key)) continue;
    const [code, slug] = key.split("\n");
    check(!has("tender", code ?? "", `/tusul/${slug}#tender`), `${where} leaves out tender ${code}, named only by a REJECTED row`);
  }

  const suppliers = ofKind("supplier");
  check(new Set(suppliers.map((e) => e.href)).size === suppliers.length, `${where} lists each supplier once`);
  const list = await page(`${base}/niiluulegch`);
  check(suppliers.every((e) => hasLink(list.html, e.href)), `${where} links only to suppliers listed on /niiluulegch`);
}

/** Each project's JSON download, compared with the database rows. */
async function checkDownloads(base: string, projects: ProjectRow[], asOf: string): Promise<void> {
  for (const p of projects) {
    const where = `/tusul/${p.slug}/data.json`;
    const res = await fetch(`${base}${where}`);
    const body = await res.text();
    check(res.status === 200, `${where} returns 200`);
    check((res.headers.get("content-type") ?? "").startsWith("application/json"), `${where} is served as JSON`);
    check((res.headers.get("content-disposition") ?? "").includes(`tenderly-${p.slug}.json`), `${where} downloads as tenderly-${p.slug}.json`);
    let data: Record<string, any>;
    try {
      data = JSON.parse(body);
    } catch {
      failures.push(`${where} is not valid JSON`);
      continue;
    }
    check(data.format === "tenderly-project/1", `${where} names its format`);
    check(data.dataAsOf === asOf, `${where} carries the as-of date ${asOf}`);
    check(data.project?.id === p.id && data.project?.name === p.name, `${where} is about ${p.id}`);
    const tenders = kept(p.tenders);
    const contracts = kept(p.contracts);
    check(data.budgetLines?.length === kept(p.budgetLines).length, `${where} has ${kept(p.budgetLines).length} budget line(s)`);
    check(data.tenders?.length === tenders.length, `${where} has ${tenders.length} tender(s)`);
    check(
      tenders.every((t) => data.tenders?.find((x: { id: string }) => x.id === t.id)?.bids?.length === t.bids.length),
      `${where} has every tender's bids`,
    );
    check(data.contracts?.length === contracts.length, `${where} has ${contracts.length} contract(s)`);
    check(
      sameList(data.contracts?.map((c: { amountMnt: string }) => c.amountMnt), contracts.map((c) => c.amountMnt.toString())),
      `${where} gives the contract amounts as whole tögrög`,
    );
    check(data.financingReports?.length === kept(p.progressReports).length, `${where} has ${kept(p.progressReports).length} financing report(s)`);
    check(
      sameList(data.signals?.map((s: { ruleId: string; status: string }) => `${s.ruleId}:${s.status}`), p.signals.map((s) => `${s.ruleId}:${s.status}`)),
      `${where} has the project's ${p.signals.length} signal(s)`,
    );
    check(!body.includes('"REJECTED"'), `${where} has no REJECTED row`);
    const cited = new Set<string>();
    JSON.stringify(data, (key, value) => {
      if (/sourceDocumentId$/i.test(key) && typeof value === "string") cited.add(value);
      return value;
    });
    const listed = new Set((data.sources ?? []).map((s: { id: string }) => s.id));
    check([...cited].every((id) => listed.has(id)), `${where} lists every source its rows cite`);
  }
  const first = projects[0];
  if (first) {
    const res = await page(`${base}/tusul/${first.slug}`);
    check(hasLink(res.html, `/tusul/${first.slug}/data.json`), `/tusul/${first.slug} links to its download`);
  }
  const missing = await fetch(`${base}/tusul/does-not-exist/data.json`);
  check(missing.status === 404, "an unknown project's download returns 404");
}

async function checkMethodology(base: string): Promise<void> {
  const res = await page(`${base}/argachlal`);
  check(res.status === 200, "/argachlal returns 200");
  for (const id of [...RULES.map((r) => r.id), REPEAT_WINNER.id]) {
    const entry = METHODOLOGY.find((m) => m.ruleId === id);
    check(entry !== undefined && res.html.includes(`id="${id}"`), `/argachlal has an entry for ${id}`);
    if (!entry) continue;
    check(res.text.includes(norm(RULE_TITLES[id] ?? id)), `/argachlal names ${id}`);
    check(res.text.includes(norm(entry.formula)), `/argachlal gives the formula of ${id}`);
    if (entry.indicator) check(res.html.includes(`href="${entry.indicator.url}"`), `/argachlal links ${id} to ${entry.indicator.code}`);
  }
}

/**
 * /ersdel lists every indicator of the workbook, and a project page shows
 * the index recomputed from that project's own stored signals.
 */
async function checkRiskIndex(base: string, prisma: ReturnType<typeof createPrismaClient>, projects: ProjectRow[]): Promise<void> {
  const res = await page(`${base}/ersdel`);
  check(res.status === 200, "/ersdel returns 200");
  check(hasLink(res.html, "/argachlal"), "/ersdel links to /argachlal");
  for (const entry of INDICATOR_CATALOGUE) {
    check(res.text.includes(norm(entry.code)), `/ersdel names indicator ${entry.code}`);
    check(res.text.includes(norm(entry.title)), `/ersdel gives the title of ${entry.code}`);
    check(res.text.includes(norm(entry.high)), `/ersdel gives the score-1 condition of ${entry.code}`);
    if (entry.state === "live") {
      for (const ruleId of entry.ruleIds) {
        check(res.text.includes(norm(RULE_TITLES[ruleId] ?? ruleId)), `/ersdel names the rule of ${entry.code}`);
      }
    } else {
      check(entry.needs !== null && res.text.includes(norm(entry.needs)), `/ersdel says what ${entry.code} needs`);
    }
  }
  for (const [family, name] of Object.entries(FAMILY_NAMES)) {
    check(res.text.includes(norm(`${family}. ${name}`)), `/ersdel names category ${family}`);
  }
  for (const core of CORE_INDICATORS) {
    check(res.text.includes(norm(core.title)), `/ersdel gives the title of core indicator ${core.code}`);
    check(res.text.includes(norm(core.high)), `/ersdel gives the score-1 condition of ${core.code}`);
    check(res.text.includes(norm(`${core.stage}. ${STAGE_NAMES[core.stage]}`)), `/ersdel names the stage of ${core.code}`);
    if (core.needs !== null) check(res.text.includes(norm(core.needs)), `/ersdel says what ${core.code} needs`);
  }

  // Every project: the page shows the number this project's signals give, or
  // says the coverage is too thin for one.
  const stored = new Map((await prisma.projectRiskIndex.findMany()).map((i) => [i.projectId, i]));
  check(stored.size === projects.length, "the import stored one index per project");
  for (const p of projects) {
    const index = scoreProject(p.signals);
    const kept = stored.get(p.id);
    check(
      kept !== undefined && kept.value === index.value && kept.level === (index.level?.key ?? null) && kept.coveredCount === index.coveredCount,
      `${p.id}: the stored index is the one its signals give`,
    );
    const { text } = await page(`${base}/tusul/${p.slug}`);
    check(text.includes(norm(`${index.coveredCount} / ${index.applicableCount} индикатор`)), `${p.id} shows its coverage`);
    if (index.value === null) {
      check(text.includes(norm("нэгдсэн оноог харуулахгүй")), `${p.id} says why it has no index`);
    } else {
      check(text.includes(norm(String(index.value))), `${p.id} shows its index ${index.value}`);
      check(index.level !== null && text.includes(norm(index.level.label)), `${p.id} shows its level`);
    }
  }
}

/** A sample of the coverage counts, and the whole signal table, recounted from the rows. */
async function checkCoverage(base: string, projects: ProjectRow[]): Promise<void> {
  const res = await page(`${base}/burdel`);
  check(res.status === 200, "/burdel returns 200");
  const tenders = projects.flatMap((p) => kept(p.tenders));
  const contracts = projects.flatMap((p) => kept(p.contracts));
  const bids = tenders.flatMap((t) => t.bids);
  const n = <T>(rows: T[], test: (row: T) => boolean) => rows.filter(test).length;
  const rows: [string, number, number, string][] = [
    ["Тендер холбогдсон", n(projects, (p) => kept(p.tenders).length > 0), projects.length, "төсөл"],
    ["Баталгаажсан тендертэй", n(projects, (p) => p.tenders.some((t) => t.verificationStatus === "VERIFIED")), projects.length, "төсөл"],
    ["Баталгаажсан гэрээтэй", n(projects, (p) => p.contracts.some((c) => c.verificationStatus === "VERIFIED")), projects.length, "төсөл"],
    ["Саналын жагсаалт бүрэн гэж тэмдэглэсэн", n(tenders, (t) => t.bidListStatus === "COMPLETE"), tenders.length, "тендер"],
    ["Байгуулсан огноотой", n(contracts, (c) => c.signedAt !== null), contracts.length, "гэрээ"],
    ["Гүйцэтгэгчийн регистртэй", n(contracts, (c) => !!c.supplierRegister), contracts.length, "гэрээ"],
    ["Үнэтэй", n(bids, (b) => b.priceMnt !== null), bids.length, "санал"],
  ];
  for (const [label, have, of, unit] of rows) {
    check(res.text.includes(`${label} ${have} / ${of} ${unit}`), `/burdel: "${label}" is ${have} / ${of} ${unit}`);
  }
  const signals = projects.flatMap((p) => p.signals);
  for (const rule of RULES) {
    const of = (status: string) => n(signals, (s) => s.ruleId === rule.id && s.status === status);
    const line = `${norm(RULE_TITLES[rule.id] ?? rule.id)} ${of("FIRED")} ${of("NOT_FIRED")} ${of("NOT_COMPUTABLE")}`;
    check(res.text.includes(line), `/burdel: ${rule.id} is ${of("FIRED")} fired, ${of("NOT_FIRED")} not fired, ${of("NOT_COMPUTABLE")} not computable`);
  }
}

/**
 * The gap queue at both scopes: its counts recounted from the rows, a link to
 * every project it should list, and the submission links present exactly when
 * the form is configured.
 */
async function checkGaps(base: string, projects: ProjectRow[], withForm: boolean): Promise<void> {
  const tenders = projects.flatMap((p) => kept(p.tenders));
  const contracts = projects.flatMap((p) => kept(p.contracts));
  const noContract = projects.filter((p) => kept(p.contracts).length === 0);
  const listed = projects.filter(
    (p) =>
      kept(p.tenders).length === 0 ||
      kept(p.contracts).length === 0 ||
      kept(p.progressReports).length === 0 ||
      kept(p.tenders).some((t) => t.bidListStatus !== "COMPLETE") ||
      kept(p.contracts).some((c) => c.handedOverAt === null) ||
      [p.budgetLines, p.tenders, p.contracts, p.progressReports].some((rows) => rows.some((r) => r.verificationStatus === "UNVERIFIED")),
  );
  const tiles: [string, number, number][] = [
    [GAPS.tiles.projects, listed.length, projects.length],
    [GAPS.tiles.contract, noContract.length, projects.length],
    [GAPS.tiles.bidList, tenders.filter((t) => t.bidListStatus !== "COMPLETE").length, tenders.length],
    [GAPS.tiles.handover, contracts.filter((c) => c.handedOverAt === null).length, contracts.length],
  ];
  // Both datasets are all Баянзүрх, so the district's queue is the city's.
  for (const where of ["/dutuu", districtPath(BZD, "/dutuu")]) {
    const res = await page(`${base}${where}`);
    check(res.status === 200, `${where} returns 200`);
    for (const [label, have, of] of tiles) check(res.text.includes(`${label} ${have} / ${of}`), `${where}: "${label}" is ${have} / ${of}`);
    for (const p of projects) {
      check(hasLink(res.html, `/tusul/${p.slug}`) === listed.includes(p), `${where} lists /tusul/${p.slug} only if something is missing`);
    }
    check(res.html.includes(FORM_URL) === withForm, `${where} ${withForm ? "links" : "does not link"} to the submission form`);
    check(res.text.includes(GAPS.submitIntro) === withForm, `${where} ${withForm ? "explains" : "does not mention"} sending a document`);
    if (withForm) {
      for (const p of noContract) {
        const href = `${FORM_URL}?usp=pp_url&amp;entry.111=${encodeURIComponent(p.id)}&amp;entry.222=${encodeURIComponent(GAPS.items.contract)}`;
        check(res.html.includes(href), `${where} prefills the form with ${p.id} and the contract`);
      }
    }
  }
  check(hasLink((await page(`${base}/burdel`)).html, "/dutuu"), "/burdel links to /dutuu");
  check(hasLink((await page(`${base}/dutuu`)).html, "/burdel"), "/dutuu links to /burdel");
  check(hasLink((await page(`${base}${districtPath(BZD, "/burdel")}`)).html, districtPath(BZD, "/dutuu")), "the district's /burdel links to its /dutuu");

  // A project page offers the same link on a step without data, and only there.
  const empty = noContract[0];
  if (empty) {
    const res = await page(`${base}/tusul/${empty.slug}`);
    check(res.html.includes(FORM_URL) === withForm, `/tusul/${empty.slug} ${withForm ? "links" : "does not link"} to the submission form`);
  }
  const full = projects.find((p) => [p.tenders, p.contracts, p.progressReports].every((rows) => kept(rows).length > 0));
  if (full) check(!(await page(`${base}/tusul/${full.slug}`)).html.includes(FORM_URL), `/tusul/${full.slug} has every step and no submission link`);
}

/**
 * The "what's new" page: every entry the imports recorded is on it under its
 * kind's wording, a project is linked only while it has a page, and the data
 * date in the notice bar leads there.
 */
async function checkChanges(base: string, prisma: ReturnType<typeof createPrismaClient>, projects: ProjectRow[]): Promise<void> {
  const changes = await prisma.importChange.findMany({ orderBy: { id: "asc" } });
  const res = await page(`${base}/shinechlel`);
  check(res.status === 200, "/shinechlel returns 200");
  check(changes.length > 0 ? !res.text.includes(WHATS_NEW.empty) : res.text.includes(WHATS_NEW.empty), "/shinechlel says it is empty only when it is");
  const current = new Set(projects.map((p) => p.id));
  for (const kind of new Set(changes.map((c) => c.kind))) {
    check(res.text.includes(WHATS_NEW.kinds[kind]), `/shinechlel words ${kind} as "${WHATS_NEW.kinds[kind]}"`);
  }
  for (const id of new Set(changes.map((c) => c.projectId))) {
    check(res.text.includes(id), `/shinechlel lists ${id}`);
    check(hasLink(res.html, `/tusul/${id.toLowerCase()}`) === current.has(id), `/shinechlel links ${id} only while it has a page`);
  }
  const latest = changes.at(-1)?.importedAt.getTime();
  const count = changes.filter((c) => c.importedAt.getTime() === latest).length;
  if (count > 0) check(res.text.includes(WHATS_NEW.count(count)), `/shinechlel: the latest import has ${count} entries`);
  check(hasLink((await page(`${base}/dutuu`)).html, "/shinechlel"), "/dutuu links to /shinechlel");
  check((await page(`${base}${districtPath(BZD, "/shinechlel")}`)).status === 200, "the district's /shinechlel returns 200");
}

async function checkKhorooMap(base: string, projects: ProjectRow[]): Promise<void> {
  const city = await page(`${base}/gazriin-zurag`);
  check(city.status === 200, "/gazriin-zurag returns 200");
  const where = districtPath(BZD, "/gazriin-zurag");
  check(hasLink(city.html, where), `/gazriin-zurag links to ${where}`);
  const res = await page(`${base}${where}`);
  check(res.status === 200, `${where} returns 200`);
  const perKhoroo = new Map<number, number>();
  let placed = 0;
  for (const p of projects) {
    const numbers = khoroosFromName(p.name);
    if (numbers.length > 0) placed += 1;
    for (const k of numbers) perKhoroo.set(k, (perKhoroo.get(k) ?? 0) + 1);
  }
  check(res.text.includes(`(${placed} / ${projects.length} төсөл)`), `${where} places ${placed} of ${projects.length} projects`);
  for (let k = 1; k <= KHOROO_COUNT; k++) {
    const count = perKhoroo.get(k) ?? 0;
    check(res.html.includes(`id="khoroo-${k}"`), `${where} lists khoroo ${k}`);
    check(new RegExp(`(?<!\\d)${k}-р хороо ${count} төсөл`).test(res.text), `${where}: khoroo ${k} has ${count} project(s)`);
  }
  for (const p of projects) check(hasLink(res.html, `/tusul/${p.slug}`), `${where} links to /tusul/${p.slug}`);
}

/** True when the HTML has a link to exactly this path, written plainly or percent-encoded. */
function hasLink(html: string, pathname: string): boolean {
  return html.includes(`href="${pathname}"`) || html.includes(`href="${encodeURI(pathname)}"`);
}

function sameList(a: unknown, b: string[]): boolean {
  return Array.isArray(a) && a.length === b.length && [...a].map(String).sort().join("\n") === [...b].sort().join("\n");
}

/** Hand-written expectations for data/sample, independent of the code above. */
async function checkSampleExpectations(base: string): Promise<void> {
  const home = await page(`${base}${districtPath(BZD)}`);
  check(home.text.includes("720,000,000 ₮"), "sample: total cost 300 M + 420 M");
  check(home.text.includes("дүн нь тодорхойгүй 1 төсөл ороогүй"), "sample: P002's unresolved budget is left out and counted");

  const p1 = await page(`${base}/tusul/sample-p001`);
  check(p1.text.includes("298,000,000 ₮ / 300,000,000 ₮ = 99.3% ≥ 98% (хүчинтэй санал: 1)"), "sample P001: weak-competition formula");
  check(p1.text.includes("Хүлээлгэн өгсөн акт"), "sample P001: handover act with its source");

  const p2 = await page(`${base}/tusul/sample-p002`);
  check(p2.text.includes(UNKNOWN_AMOUNT), `sample P002: conflicting same-date amendments shown as "${UNKNOWN_AMOUNT}"`);
  check(p2.text.includes(STATES.SEARCHED_NOT_FOUND.label), "sample P002: tender search status shown instead of a tender");

  const p3 = await page(`${base}/tusul/sample-p003`);
  check(p3.text.includes("Сунгасан дуусах огноо 2026-10-15"), "sample P003: extended end date");
  check(!p3.text.includes("520,000,000 ₮"), "sample P003: REJECTED amendment not shown");
  check(!p3.text.includes("85%"), "sample P003: REJECTED progress report not shown");
  check(p3.text.includes(UNVERIFIED_BASIS), "sample P003: unverified marker on progress-stale");
}

function docsOf(row: object): string[] {
  return Object.values(row)
    .filter((v): v is { title: string; url: string } => typeof v === "object" && v !== null && "title" in v && "url" in v)
    .map((d) => d.title);
}

// ---------------------------------------------------------------- helpers

/** Fetches a page and returns its visible text with whitespace collapsed. */
async function page(url: string): Promise<{ status: number; html: string; text: string }> {
  const res = await fetch(url);
  const html = await res.text();
  const text = norm(
    html
      .replace(/<script[\s\S]*?<\/script>/g, " ")
      .replace(/<!-- -->/g, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&quot;/g, '"')
      .replace(/&#x27;|&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&"),
  );
  return { status: res.status, html, text };
}

function norm(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

function count(text: string, needle: string): number {
  return text.split(needle).length - 1;
}

function run(cmd: string, args: string[], env: Record<string, string>): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`${path.basename(args[0] ?? cmd)} ${args[1] ?? ""} failed:\n${output.slice(-3000)}`)),
    );
  });
}

async function startServer(port: number, dbUrl: string, env: Record<string, string> = {}): Promise<ChildProcess> {
  const child = spawn(process.execPath, [NEXT_BIN, "start", "-p", String(port), "-H", "127.0.0.1"], {
    env: { ...process.env, ...env, DATABASE_URL: dbUrl, NODE_ENV: "production" },
    stdio: "ignore",
  });
  for (let i = 0; i < 120; i++) {
    try {
      await fetch(`http://127.0.0.1:${port}/tusul/does-not-exist`);
      return child;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  await stop(child);
  throw new Error("next start did not answer within 30 s (did the build run?)");
}

function stop(child: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    if (child.exitCode !== null) return resolve();
    child.once("exit", () => resolve());
    child.kill("SIGTERM");
  });
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => (typeof address === "object" && address ? resolve(address.port) : reject(new Error("no port"))));
    });
  });
}

// parseIsoDate keeps AS_OF honest: a typo here should fail loudly.
if (!parseIsoDate(AS_OF)) throw new Error(`bad AS_OF ${AS_OF}`);

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

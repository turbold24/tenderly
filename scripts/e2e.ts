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
 *      REJECTED rows is shown.
 * data/sample also has hand-written expectations. Exits 1 on any failure.
 */
import "dotenv/config";
import { type ChildProcess, spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { budgetTotals, resolveBudgets } from "@/lib/budget/effective";
import { createPrismaClient } from "@/lib/db";
import { formatIsoDate, parseIsoDate } from "@/lib/dates";
import { formatMnt } from "@/lib/format";
import { EXIT, runImportCli } from "@/lib/import/cli";
import { UNKNOWN_AMOUNT, UNVERIFIED_BASIS } from "@/lib/labels";
import { describeSignal } from "@/lib/signals/messages";
import { STATES } from "@/lib/states";
import type { Json } from "@/lib/signals/types";
import { assertSafeTestDatabase } from "./test-database";

const AS_OF = "2026-11-14";
const NEXT_BIN = path.join("node_modules", "next", "dist", "bin", "next");
const UNREACHABLE_DB = "postgresql://nobody:nothing@127.0.0.1:1/none";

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
    const server = await startServer(port, testUrl);
    try {
      await checkSite(`http://127.0.0.1:${port}`, testUrl, dir === "data/sample");
    } finally {
      await stop(server);
    }
  }

  console.log(`\n${passed} checks passed, ${failures.length} failed.`);
  for (const f of failures) console.log(`  ✗ ${f}`);
  process.exitCode = failures.length === 0 ? 0 : 1;
}

// ------------------------------------------------------------------ checks

async function checkSite(base: string, dbUrl: string, isSample: boolean): Promise<void> {
  const prisma = createPrismaClient(dbUrl);
  try {
    const run = await prisma.importRun.findFirstOrThrow();
    const projects = await prisma.project.findMany({
      orderBy: { id: "asc" },
      include: {
        sourceDocument: true,
        budgetLines: { include: { sourceDocument: true } },
        tenders: { include: { sourceDocument: true, bids: { include: { sourceDocument: true } } } },
        contracts: { include: { sourceDocument: true, amendmentSourceDocument: true, handoverSourceDocument: true } },
        progressReports: { include: { sourceDocument: true } },
        signals: true,
      },
    });

    // Home page.
    const home = await page(`${base}/`);
    check(home.status === 200, "home page returns 200");
    check(home.text.includes(`Өгөгдлийн огноо: ${formatIsoDate(run.asOfDate)}`), "home footer shows the import's as-of date");
    check(home.text.includes(`Төсөл ${projects.length}`), `home shows ${projects.length} projects`);
    for (const p of projects) {
      check(home.html.includes(`href="/tusul/${p.slug}"`), `home links to /tusul/${p.slug}`);
    }
    const totals = budgetTotals(projects.map((p) => resolveBudgets(p.budgetLines)), "TOTAL_COST");
    for (const t of totals) check(home.text.includes(formatMnt(t.totalMnt)), `home shows the ${t.level} total ${formatMnt(t.totalMnt)}`);
    const attention = projects.filter((p) => p.signals.some((s) => s.category === "ATTENTION" && s.status === "FIRED")).length;
    check(home.text.includes(`${STATES.ATTENTION.label} дохиотой төсөл ${attention}`), `home counts ${attention} project(s) with a fired attention signal`);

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

    if (isSample) await checkSampleExpectations(base);
  } finally {
    await prisma.$disconnect();
  }
}

/** Hand-written expectations for data/sample, independent of the code above. */
async function checkSampleExpectations(base: string): Promise<void> {
  const home = await page(`${base}/`);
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

async function startServer(port: number, dbUrl: string): Promise<ChildProcess> {
  const child = spawn(process.execPath, [NEXT_BIN, "start", "-p", String(port), "-H", "127.0.0.1"], {
    env: { ...process.env, DATABASE_URL: dbUrl, NODE_ENV: "production" },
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

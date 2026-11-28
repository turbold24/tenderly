import path from "node:path";
import { parseArgs } from "node:util";
import { createPrismaClient } from "@/lib/db";
import { formatIsoDate, parseIsoDate, todayInUlaanbaatar } from "@/lib/dates";
import { computeSignals } from "@/lib/signals/engine";
import { summarizeSignals, writeRiskIndexes, writeSignals } from "@/lib/signals/store";
import { formatIssue, sortIssues } from "./errors";
import { loadDataset } from "./load";
import { validateDatasetDir } from "./read";
import { checkDatasetSafety, checkRunSafety } from "./safety";
import { FILE_ORDER } from "./validate";

export const EXIT = { ok: 0, invalidData: 1, usage: 2, refused: 3 } as const;

export const USAGE = `Usage: pnpm run import <dir> [--as-of=YYYY-MM-DD] [--allow-production] [--allow-demo] [--allow-empty]

Validates every CSV in <dir>, then replaces all data in the database in a
single transaction. Nothing is changed if any file has an error. What the
new data changes is added to the site's "what's new" list.

  --as-of=YYYY-MM-DD   "Today" for this import and its signals
                       (default: today in Ulaanbaatar)
  --allow-production   required when NODE_ENV=production
  --allow-demo         also required there for a dataset written by
                       "pnpm run demo" (invented rows; staging database only)
  --allow-empty        allow an import with no projects (it empties the site)

Note: run it as "pnpm run import", not "pnpm import" (a built-in pnpm command).`;

/** The environment variables the import reads (process.env fits). */
export type CliEnv = { readonly NODE_ENV?: string; readonly DATABASE_URL?: string };

export type CliIo = { out: (line: string) => void; err: (line: string) => void };

export async function runImportCli(
  argv: string[],
  env: CliEnv,
  io: CliIo,
): Promise<number> {
  let args: ReturnType<typeof parse>;
  try {
    args = parse(argv);
  } catch (error) {
    io.err(error instanceof Error ? error.message : String(error));
    io.err(USAGE);
    return EXIT.usage;
  }
  if (args.values.help) {
    io.out(USAGE);
    return EXIT.ok;
  }
  if (args.positionals.length !== 1) {
    io.err(USAGE);
    return EXIT.usage;
  }

  const dir = args.positionals[0]!;
  const asOfText = args.values["as-of"];
  const asOfDate = asOfText === undefined ? todayInUlaanbaatar() : parseIsoDate(asOfText);
  if (!asOfDate) {
    io.err(`--as-of must be a date written as YYYY-MM-DD (got "${asOfText}")`);
    return EXIT.usage;
  }

  const refusal = checkRunSafety({
    nodeEnv: env.NODE_ENV,
    dir,
    allowProduction: args.values["allow-production"] === true,
    allowDemo: args.values["allow-demo"] === true,
  });
  if (refusal) {
    io.err(refusal);
    return EXIT.refused;
  }

  const result = await validateDatasetDir(dir);
  if (!result.ok) {
    for (const issue of sortIssues(result.issues, FILE_ORDER)) io.err(formatIssue(issue));
    io.err("");
    io.err(`${result.issues.length} problem(s) found. Nothing was imported; the database is unchanged.`);
    return EXIT.invalidData;
  }

  const contentRefusal = checkDatasetSafety(env.NODE_ENV, result.dataset);
  if (contentRefusal) {
    io.err(contentRefusal);
    return EXIT.refused;
  }

  if (result.dataset.projects.length === 0 && args.values["allow-empty"] !== true) {
    io.err(
      `No projects to import (${result.skippedExampleRows} ЖИШЭЭ example row(s) were skipped). ` +
        "Importing would empty the site; pass --allow-empty if that is intended.",
    );
    return EXIT.refused;
  }

  const sourceDir = path.relative(process.cwd(), path.resolve(dir)) || ".";
  const prisma = createPrismaClient(env.DATABASE_URL);
  try {
    // Signals use the same asOfDate as the import and are written in the
    // same transaction: a failure leaves the previous data and signals intact.
    const signals = computeSignals(result.dataset, asOfDate);
    const summary = await loadDataset(prisma, result.dataset, {
      asOfDate,
      sourceDir,
      afterLoad: async (tx, run) => {
        await writeSignals(tx, signals, run.ranAt);
        await writeRiskIndexes(tx, signals, run.ranAt, run.asOfDate);
      },
    });
    io.out(`Imported ${sourceDir} (as of ${formatIsoDate(asOfDate)}):`);
    for (const [table, count] of Object.entries(summary.counts)) {
      io.out(`  ${table.padEnd(16)} ${count}`);
    }
    io.out(`  (skipped ${result.skippedExampleRows} ЖИШЭЭ example row(s))`);
    const s = summarizeSignals(signals);
    io.out(
      `  signals          ${signals.length} (FIRED ${s.FIRED}, NOT_FIRED ${s.NOT_FIRED}, ` +
        `NOT_COMPUTABLE ${s.NOT_COMPUTABLE}; based on UNVERIFIED rows ${s.basedOnUnverified})`,
    );
    io.out(
      summary.changes === null
        ? "  what's new       nothing to compare with (first import)"
        : `  what's new       ${summary.changes} change(s) since the previous import`,
    );
    return EXIT.ok;
  } catch (error) {
    io.err(`Import failed; the previous data is unchanged.`);
    io.err(error instanceof Error ? error.message : String(error));
    return EXIT.invalidData;
  } finally {
    await prisma.$disconnect();
  }
}

function parse(argv: string[]) {
  return parseArgs({
    args: argv,
    allowPositionals: true,
    strict: true,
    options: {
      "as-of": { type: "string" },
      "allow-production": { type: "boolean", default: false },
      "allow-demo": { type: "boolean", default: false },
      "allow-empty": { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });
}

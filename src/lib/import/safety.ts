import { statSync } from "node:fs";
import path from "node:path";
import { EXAMPLE_PREFIX } from "./tables";
import type { Dataset } from "./validate";

type RunCheck = { nodeEnv: string | undefined; dir: string; allowProduction: boolean; allowDemo?: boolean };

/** `pnpm run demo` leaves this file in its output: the directory holds invented rows. */
export const DEMO_MARKER_FILE = ".demo-dataset";

/** True for a directory written by `pnpm run demo`, or simply named "demo". */
export function isDemoDir(dir: string): boolean {
  const resolved = path.resolve(dir);
  if (path.basename(resolved) === "demo") return true;
  return statSync(path.join(resolved, DEMO_MARKER_FILE), { throwIfNoEntry: false })?.isFile() ?? false;
}

/**
 * Returns a reason to refuse the import, or null if it may proceed.
 * In production a directory named "sample" is always refused, a demo
 * dataset needs --allow-demo (the staging database only), and anything
 * needs an explicit --allow-production.
 */
export function checkRunSafety({ nodeEnv, dir, allowProduction, allowDemo = false }: RunCheck): string | null {
  if (nodeEnv !== "production") return null;
  if (path.basename(path.resolve(dir)) === "sample") {
    return "Refusing to import a directory named 'sample' when NODE_ENV=production.";
  }
  if (isDemoDir(dir) && !allowDemo) {
    return (
      "Refusing to import a demo dataset (invented rows) when NODE_ENV=production. " +
      "It belongs in the staging database only: pass --allow-demo there, never for the production database."
    );
  }
  if (!allowProduction) {
    return "NODE_ENV=production: pass --allow-production to replace the data in this database.";
  }
  return null;
}

/**
 * In production, also refuse data whose names carry the ЖИШЭЭ marker, wherever
 * it came from. (The sheet's own ЖИШЭЭ example rows were already skipped by
 * their IDs, so any marked name left here is sample or test data.)
 */
export function checkDatasetSafety(nodeEnv: string | undefined, dataset: Dataset): string | null {
  if (nodeEnv !== "production") return null;
  const marked = [
    ...dataset.projects.map((p) => p.name),
    ...dataset.adminUnits.map((u) => u.name),
    ...dataset.bids.map((b) => b.supplierName),
    ...dataset.contracts.map((c) => c.supplierName),
  ].find((name) => name.startsWith(EXAMPLE_PREFIX));
  return marked
    ? `Refusing to import sample data when NODE_ENV=production (found "${marked}").`
    : null;
}

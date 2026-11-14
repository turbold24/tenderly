import path from "node:path";
import type { Dataset } from "./validate";

/** Prefix that marks every name in the fictional development dataset. */
export const SAMPLE_MARKER = "ЖИШЭЭ";

type RunCheck = { nodeEnv: string | undefined; dir: string; allowProduction: boolean };

/**
 * Returns a reason to refuse the import, or null if it may proceed.
 * In production a directory named "sample" is always refused, and anything
 * else needs an explicit --allow-production.
 */
export function checkRunSafety({ nodeEnv, dir, allowProduction }: RunCheck): string | null {
  if (nodeEnv !== "production") return null;
  if (path.basename(path.resolve(dir)) === "sample") {
    return "Refusing to import a directory named 'sample' when NODE_ENV=production.";
  }
  if (!allowProduction) {
    return "NODE_ENV=production: pass --allow-production to replace the data in this database.";
  }
  return null;
}

/** In production, also refuse data that carries the sample marker, wherever it came from. */
export function checkDatasetSafety(nodeEnv: string | undefined, dataset: Dataset): string | null {
  if (nodeEnv !== "production") return null;
  const marked = [
    ...dataset.projects.map((p) => p.name),
    ...dataset.adminUnits.map((u) => u.name),
    ...dataset.bids.map((b) => b.supplierName),
    ...dataset.contracts.map((c) => c.supplierName),
  ].find((name) => name.startsWith(SAMPLE_MARKER));
  return marked
    ? `Refusing to import sample data when NODE_ENV=production (found "${marked}").`
    : null;
}

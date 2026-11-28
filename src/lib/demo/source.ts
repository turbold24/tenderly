/**
 * Whether the data in the database came from a demo dataset: the import
 * records the directory it read (ImportRun.sourceDir), and `pnpm run demo`
 * output is imported from a directory named "demo" (sync.yml).
 */
export function isDemoSourceDir(sourceDir: string): boolean {
  return sourceDir.split(/[\\/]/).filter(Boolean).at(-1) === "demo";
}

/** "SBD-2026-D001": a project the demo generator invented (generate.ts). */
export function isDemoProjectId(id: string): boolean {
  return /-D\d{3}$/.test(id);
}

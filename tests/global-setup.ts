import { execFileSync } from "node:child_process";
import { assertSafeTestDatabase } from "../scripts/test-database";

/**
 * Migrates TEST_DATABASE_URL before the database tests run. Refuses to run
 * against anything that is not clearly a separate test database, because the
 * tests wipe it.
 */
export default function setup(): void {
  const testUrl = process.env.TEST_DATABASE_URL;
  if (!testUrl) return;
  assertSafeTestDatabase(testUrl, process.env.DATABASE_URL);
  execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: testUrl },
    stdio: "pipe",
  });
}

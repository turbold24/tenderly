import { execFileSync } from "node:child_process";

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

export function assertSafeTestDatabase(testUrl: string, mainUrl: string | undefined): void {
  const name = new URL(testUrl).pathname.replace(/^\//, "");
  if (mainUrl && new URL(mainUrl).toString() === new URL(testUrl).toString()) {
    throw new Error("TEST_DATABASE_URL must not be the same as DATABASE_URL: the tests wipe it.");
  }
  if (!/test/i.test(name)) {
    throw new Error(`TEST_DATABASE_URL database name must contain "test" (got "${name}").`);
  }
}

/**
 * Guards anything that wipes TEST_DATABASE_URL (the database tests and
 * `pnpm e2e`): it must be a separate database whose name says "test".
 */
export function assertSafeTestDatabase(testUrl: string, mainUrl: string | undefined): void {
  const name = new URL(testUrl).pathname.replace(/^\//, "");
  if (mainUrl && new URL(mainUrl).toString() === new URL(testUrl).toString()) {
    throw new Error("TEST_DATABASE_URL must not be the same as DATABASE_URL: it gets wiped.");
  }
  if (!/test/i.test(name)) {
    throw new Error(`TEST_DATABASE_URL database name must contain "test" (got "${name}").`);
  }
}

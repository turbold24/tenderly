/**
 * pnpm run sync [--check] [--out=<dir>] [--as-of=YYYY-MM-DD] [--allow-production]
 *
 * Google Sheet → validate → error tab → import. See src/lib/sync/cli.ts.
 */
import "dotenv/config";
import { runSyncCli } from "../src/lib/sync/cli";

const code = await runSyncCli(process.argv.slice(2), process.env, {
  out: (line) => console.log(line),
  err: (line) => console.error(line),
});
process.exitCode = code;

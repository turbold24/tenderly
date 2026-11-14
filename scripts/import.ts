/**
 * pnpm run import <dir> [--as-of=YYYY-MM-DD] [--allow-production]
 *
 * See src/lib/import/cli.ts. Run it with "pnpm run import": "pnpm import" is
 * a built-in pnpm command and would not reach this script.
 */
import "dotenv/config";
import { runImportCli } from "../src/lib/import/cli";

const code = await runImportCli(process.argv.slice(2), process.env, {
  out: (line) => console.log(line),
  err: (line) => console.error(line),
});
process.exitCode = code;

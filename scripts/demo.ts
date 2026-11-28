/**
 * pnpm run demo --base=<dir> --out=<dir>
 *
 * See src/lib/demo/cli.ts and "Demo data" in README.md.
 */
import { runDemoCli } from "../src/lib/demo/cli";

process.exitCode = await runDemoCli(process.argv.slice(2), {
  out: (line) => console.log(line),
  err: (line) => console.error(line),
});

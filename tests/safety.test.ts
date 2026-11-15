import { describe, expect, it } from "vitest";
import { EXIT, runImportCli } from "@/lib/import/cli";
import { checkDatasetSafety, checkRunSafety } from "@/lib/import/safety";
import { validateDataset } from "@/lib/import/validate";
import { assertSafeTestDatabase } from "../scripts/test-database";
import { TEMPLATE_DIR, sampleRaw } from "./helpers";

describe("checkRunSafety", () => {
  it("allows anything outside production", () => {
    expect(checkRunSafety({ nodeEnv: "development", dir: "data/sample", allowProduction: false })).toBeNull();
    expect(checkRunSafety({ nodeEnv: undefined, dir: "data/sheets", allowProduction: false })).toBeNull();
  });

  it("requires --allow-production in production", () => {
    expect(checkRunSafety({ nodeEnv: "production", dir: "data/sheets", allowProduction: false })).toMatch(/--allow-production/);
    expect(checkRunSafety({ nodeEnv: "production", dir: "data/sheets", allowProduction: true })).toBeNull();
  });

  it("always refuses a directory named sample in production", () => {
    for (const dir of ["data/sample", "data/sample/", "./sample", "/abs/path/sample"]) {
      expect(checkRunSafety({ nodeEnv: "production", dir, allowProduction: true })).toMatch(/sample/);
    }
  });
});

describe("checkDatasetSafety", () => {
  it("refuses sample-marked data in production only", async () => {
    const result = validateDataset(await sampleRaw());
    if (!result.ok) throw new Error("sample invalid");
    expect(checkDatasetSafety("production", result.dataset)).toMatch(/ЖИШЭЭ/);
    expect(checkDatasetSafety("development", result.dataset)).toBeNull();
  });
});

describe("runImportCli without a database", () => {
  const io = () => {
    const out: string[] = [];
    const err: string[] = [];
    return { out, err, io: { out: (l: string) => out.push(l), err: (l: string) => err.push(l) } };
  };
  // Points nowhere: these runs must stop before connecting.
  const env = { DATABASE_URL: "postgresql://nobody@127.0.0.1:1/none" };

  it("prints usage without a directory", async () => {
    const t = io();
    expect(await runImportCli([], env, t.io)).toBe(EXIT.usage);
    expect(t.err.join("\n")).toMatch(/Usage: pnpm run import/);
  });

  it("rejects unknown flags and a bad --as-of", async () => {
    expect(await runImportCli(["data/sample", "--force"], env, io().io)).toBe(EXIT.usage);
    const t = io();
    expect(await runImportCli(["data/sample", "--as-of=14.11.2026"], env, t.io)).toBe(EXIT.usage);
    expect(t.err[0]).toMatch(/YYYY-MM-DD/);
  });

  it("refuses production without --allow-production", async () => {
    const t = io();
    expect(await runImportCli(["data/sheets"], { ...env, NODE_ENV: "production" }, t.io)).toBe(EXIT.refused);
    expect(t.err[0]).toMatch(/--allow-production/);
  });

  it("refuses data/sample in production even with --allow-production", async () => {
    const t = io();
    const code = await runImportCli(["data/sample", "--allow-production"], { ...env, NODE_ENV: "production" }, t.io);
    expect(code).toBe(EXIT.refused);
  });

  it("refuses an import with no projects (e.g. the untouched template) unless --allow-empty", async () => {
    const t = io();
    expect(await runImportCli([TEMPLATE_DIR], env, t.io)).toBe(EXIT.refused);
    expect(t.err[0]).toMatch(/No projects to import \(12 ЖИШЭЭ example row\(s\) were skipped\).*--allow-empty/);
  });

  it("reports a missing directory as invalid data", async () => {
    const t = io();
    expect(await runImportCli(["data/does-not-exist"], env, t.io)).toBe(EXIT.invalidData);
    expect(t.err.join("\n")).toMatch(/is not a directory/);
    expect(t.err.join("\n")).toMatch(/database is unchanged/);
  });
});

describe("assertSafeTestDatabase", () => {
  it("refuses the main database and databases not named for tests", () => {
    const main = "postgresql://u@localhost:5432/tusviin_mur";
    expect(() => assertSafeTestDatabase(main, main)).toThrow(/must not be the same/);
    expect(() => assertSafeTestDatabase("postgresql://u@localhost:5432/prod", main)).toThrow(/contain "test"/);
    expect(() => assertSafeTestDatabase("postgresql://u@localhost:5432/tusviin_mur_test", main)).not.toThrow();
  });
});

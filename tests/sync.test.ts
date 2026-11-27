import { generateKeyPairSync, createVerify } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parse } from "csv-parse/sync";
import { afterEach, describe, expect, it } from "vitest";
import { EXIT } from "@/lib/import/cli";
import { fileNameOf, OPTIONAL_TABLES, SHEET_TAB, TABLE_NAMES, type TableName } from "@/lib/import/tables";
import { SYNC_EXIT, type SyncDeps, runSyncCli, toCsv } from "@/lib/sync/cli";
import { type FetchLike, parseServiceAccount, signJwt, tabRange } from "@/lib/sync/google";
import { DEFAULT_ERRORS_TAB, buildReportRows, formatUlaanbaatarTime } from "@/lib/sync/report";
import { SAMPLE_DIR } from "./helpers";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const ACCOUNT = {
  client_email: "sync@example.iam.gserviceaccount.com",
  private_key: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
};
const NOW = new Date("2026-11-27T06:05:00Z"); // 14:05 in Ulaanbaatar

/**
 * Each data tab as Google returns it: displayed values, trailing blank cells
 * dropped. A directory with no file for an optional tab stands for a sheet
 * that does not have that tab yet, which is the real sheet today.
 */
async function tabsFrom(dir: string): Promise<Record<string, string[][]>> {
  const tabs: Record<string, string[][]> = {};
  for (const table of TABLE_NAMES) {
    const text = await readFile(path.join(dir, fileNameOf(table)), "utf8").catch(() => null);
    if (text === null) {
      if (!OPTIONAL_TABLES.has(table)) throw new Error(`${dir} has no ${fileNameOf(table)}`);
      continue;
    }
    const records: string[][] = parse(text, {
      bom: true,
      relax_column_count: true,
    });
    tabs[SHEET_TAB[table]] = records.map((row) => {
      const last = row.findLastIndex((cell) => cell !== "");
      return row.slice(0, last + 1);
    });
  }
  return tabs;
}

/** An in-memory stand-in for the Google token and Sheets endpoints. */
function fakeGoogle(tabs: Record<string, string[][]>, options: { denyWrites?: boolean } = {}) {
  const written: Record<string, (string | number)[][]> = {};
  const calls: string[] = [];
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const titles = () => [...new Set([...Object.keys(tabs), ...Object.keys(written)])];

  const fetch: FetchLike = async (url, init = {}) => {
    const u = new URL(url);
    const method = init.method ?? "GET";
    calls.push(`${method} ${decodeURIComponent(u.pathname)}`);
    if (u.hostname === "oauth2.googleapis.com") return json({ access_token: "token-1" });
    if ((init.headers as Record<string, string>).authorization !== "Bearer token-1") return json({}, 401);

    if (method === "GET" && u.pathname.endsWith("/values:batchGet")) {
      const ranges = u.searchParams.getAll("ranges");
      return json({ valueRanges: ranges.map((r) => ({ values: tabs[r.slice(1, -1)] })) });
    }
    if (method === "GET") {
      return json({ sheets: titles().map((title, i) => ({ properties: { title, sheetId: 100 + i } })) });
    }
    if (options.denyWrites) return json({ error: { message: "The caller does not have permission" } }, 403);
    if (u.pathname.endsWith(":batchUpdate")) {
      const title = JSON.parse(String(init.body)).requests[0].addSheet.properties.title as string;
      written[title] = [];
      return json({ replies: [{ addSheet: { properties: { title, sheetId: 999 } } }] });
    }
    if (u.pathname.endsWith(":clear")) return json({});
    if (method === "PUT") {
      expect(u.searchParams.get("valueInputOption")).toBe("USER_ENTERED");
      written[DEFAULT_ERRORS_TAB] = JSON.parse(String(init.body)).values;
      return json({});
    }
    return json({ error: { message: `unexpected ${method} ${u.pathname}` } }, 400);
  };
  return { fetch, written, calls };
}

function io() {
  const out: string[] = [];
  const err: string[] = [];
  return { out, err, io: { out: (l: string) => out.push(l), err: (l: string) => err.push(l) } };
}

const ENV = { GOOGLE_SHEET_ID: "sheet-1", GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify(ACCOUNT) };
const dirs: string[] = [];
async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tenderly-sync-"));
  dirs.push(dir);
  return dir;
}
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

function deps(google: ReturnType<typeof fakeGoogle>, runImport?: SyncDeps["runImport"]): SyncDeps {
  return {
    fetch: google.fetch,
    now: () => NOW,
    runImport:
      runImport ??
      (async () => {
        throw new Error("the import must not run");
      }),
  };
}

describe("service account", () => {
  it("reads the key as JSON or base64 and rejects anything else", () => {
    expect(parseServiceAccount(JSON.stringify(ACCOUNT)).client_email).toBe(ACCOUNT.client_email);
    const encoded = Buffer.from(JSON.stringify(ACCOUNT)).toString("base64");
    expect(parseServiceAccount(encoded).private_key).toBe(ACCOUNT.private_key);
    expect(() => parseServiceAccount("not a key")).toThrow(/GOOGLE_SERVICE_ACCOUNT_JSON/);
    expect(() => parseServiceAccount('{"client_email":"x"}')).toThrow(/private_key/);
  });

  it("signs a JWT Google can verify, scoped to spreadsheets", () => {
    const [header, claims, signature] = signJwt(ACCOUNT, NOW).split(".") as [string, string, string];
    const ok = createVerify("RSA-SHA256").update(`${header}.${claims}`).verify(publicKey, signature, "base64url");
    expect(ok).toBe(true);
    const payload = JSON.parse(Buffer.from(claims, "base64url").toString());
    expect(payload).toMatchObject({
      iss: ACCOUNT.client_email,
      scope: "https://www.googleapis.com/auth/spreadsheets",
      aud: "https://oauth2.googleapis.com/token",
    });
    expect(payload.exp - payload.iat).toBe(600);
  });
});

describe("helpers", () => {
  it("quotes tab names and CSV cells", () => {
    expect(tabRange("Owner's tab", "A1")).toBe("'Owner''s tab'!A1");
    expect(toCsv([["a", 'say "hi"', "x,y"], [], ["line\nbreak"]])).toBe('a,"say ""hi""","x,y"\r\n\r\n"line\nbreak"\r\n');
  });

  it("shows Ulaanbaatar time", () => {
    expect(formatUlaanbaatarTime(NOW)).toBe("2026-11-27 14:05");
  });
});

describe("pnpm run sync", () => {
  it("needs the sheet id and the key", async () => {
    const t = io();
    expect(await runSyncCli([], {}, t.io, deps(fakeGoogle({})))).toBe(SYNC_EXIT.usage);
    expect(t.err.join("\n")).toMatch(/GOOGLE_SHEET_ID is not set/);
    expect(t.err.join("\n")).toMatch(/GOOGLE_SERVICE_ACCOUNT_JSON is not set/);
  });

  it("pulls every tab as the CSV download would be, then imports from that directory", async () => {
    const google = fakeGoogle(await tabsFrom(SAMPLE_DIR));
    const out = await tempDir();
    const imports: string[][] = [];
    const t = io();
    const code = await runSyncCli([`--out=${out}`, "--as-of=2026-11-14", "--allow-production"], ENV, t.io, {
      ...deps(google),
      runImport: async (argv) => {
        imports.push(argv);
        return EXIT.ok;
      },
    });
    expect(t.err).toEqual([]);
    expect(code).toBe(SYNC_EXIT.ok);
    expect(imports).toEqual([[out, "--as-of=2026-11-14", "--allow-production"]]);

    // Same cells, on the same rows, as the files downloaded by hand.
    for (const table of TABLE_NAMES) {
      const read = async (dir: string): Promise<string[][]> =>
        parse(await readFile(path.join(dir, fileNameOf(table)), "utf8"), { bom: true, relax_column_count: true });
      const trim = (rows: string[][]) => rows.map((r) => r.slice(0, r.findLastIndex((c) => c !== "") + 1));
      expect(trim(await read(out)), table).toEqual(trim(await read(SAMPLE_DIR)));
    }

    const rows = google.written[DEFAULT_ERRORS_TAB]!;
    expect(rows[1]![0]).toBe("'Алдаа алга. Сайт шинэчлэгдсэн: 2026-11-27 14:05 (Улаанбаатар).");
    expect(rows).toHaveLength(3);
    expect(google.calls.some((c) => c.endsWith(":batchUpdate"))).toBe(true); // the tab was created
  });

  it("accepts the real sheet snapshot in data/sheets", async () => {
    const google = fakeGoogle(await tabsFrom("data/sheets"));
    const t = io();
    const code = await runSyncCli(["--check", `--out=${await tempDir()}`], ENV, t.io, deps(google));
    expect(t.err).toEqual([]);
    expect(code).toBe(SYNC_EXIT.ok);
    expect(String(google.written[DEFAULT_ERRORS_TAB]![1]![0])).toMatch(/Зөвхөн шалгасан/);
  });

  it("writes every problem to the error tab with a link to the cell, and does not import", async () => {
    const tabs = await tabsFrom(SAMPLE_DIR);
    const bids = tabs.Bids!;
    const header = bids[4]!;
    bids[8]![header.indexOf("supplier_name")] = ""; // sheet row 9
    tabs.Tenders![7]![tabs.Tenders![4]!.indexOf("status")] = "WON"; // sheet row 8
    const google = fakeGoogle({ ...tabs, [DEFAULT_ERRORS_TAB]: [["old"]] });

    const t = io();
    const code = await runSyncCli([`--out=${await tempDir()}`], ENV, t.io, deps(google));
    expect(code).toBe(SYNC_EXIT.invalidData);
    expect(t.err.join("\n")).toMatch(/bids\.csv row 9, supplier_name: .*required/);
    expect(google.calls.some((c) => c.endsWith(":batchUpdate"))).toBe(false); // the tab already existed
    expect(google.calls.some((c) => c.endsWith(":clear"))).toBe(true);

    const rows = google.written[DEFAULT_ERRORS_TAB]!;
    expect(rows[1]![0]).toMatch(/^'2 алдаа олдлоо\. Сайт шинэчлэгдээгүй/);
    expect(rows[4]).toEqual(["'Tab", "'Мөр", "'Багана", "'Нүд", "'Алдаа"]);
    const statusColumn = String.fromCharCode(65 + tabs.Tenders![4]!.indexOf("status"));
    const nameColumn = String.fromCharCode(65 + header.indexOf("supplier_name"));
    const sheetIdOf = (tab: string) => 100 + Object.keys(tabs).indexOf(tab);
    expect(rows[5]!.slice(0, 4)).toEqual([
      "'Tenders",
      8,
      "'status",
      `=HYPERLINK("#gid=${sheetIdOf("Tenders")}&range=${statusColumn}8", "Tenders!${statusColumn}8")`,
    ]);
    expect(rows[6]!.slice(0, 4)).toEqual([
      "'Bids",
      9,
      "'supplier_name",
      `=HYPERLINK("#gid=${sheetIdOf("Bids")}&range=${nameColumn}9", "Bids!${nameColumn}9")`,
    ]);
    expect(String(rows[6]![4])).toMatch(/^'.*required/);
  });

  it("reports a failed import in the sheet and keeps its exit code", async () => {
    const google = fakeGoogle(await tabsFrom(SAMPLE_DIR));
    const t = io();
    const code = await runSyncCli([`--out=${await tempDir()}`], ENV, t.io, {
      ...deps(google),
      runImport: async (_argv, _env, importIo) => {
        importIo.err("Import failed; the previous data is unchanged.");
        importIo.err("connection refused");
        return EXIT.invalidData;
      },
    });
    expect(code).toBe(EXIT.invalidData);
    const rows = google.written[DEFAULT_ERRORS_TAB]!;
    expect(rows[1]![0]).toMatch(/сайт шинэчлэгдсэнгүй/);
    expect(rows[3]).toEqual(["'Import failed; the previous data is unchanged. connection refused"]);
  });

  it("stops before importing when a tab was renamed", async () => {
    const tabs = await tabsFrom(SAMPLE_DIR);
    delete tabs.Budgets;
    const t = io();
    expect(await runSyncCli([`--out=${await tempDir()}`], ENV, t.io, deps(fakeGoogle(tabs)))).toBe(SYNC_EXIT.pullFailed);
    expect(t.err.join("\n")).toMatch(/no tab named: Budgets/);
  });

  it("still gives the result when the sheet cannot be written to", async () => {
    const google = fakeGoogle(await tabsFrom(SAMPLE_DIR), { denyWrites: true });
    const t = io();
    expect(await runSyncCli(["--check", `--out=${await tempDir()}`], ENV, t.io, deps(google))).toBe(SYNC_EXIT.ok);
    expect(t.err.join("\n")).toMatch(/Could not write the result .* as Editor/);
  });

  it("--no-report leaves the sheet alone", async () => {
    const google = fakeGoogle(await tabsFrom(SAMPLE_DIR));
    await runSyncCli(["--check", "--no-report", `--out=${await tempDir()}`], ENV, io().io, deps(google));
    expect(google.written).toEqual({});
    expect(google.calls.filter((c) => !c.startsWith("GET") && !c.includes("/token"))).toEqual([]);
  });
});

describe("error tab rows", () => {
  it("falls back to plain text when the tab or column is unknown", () => {
    const rows = buildReportRows(
      {
        kind: "invalid",
        issues: [
          { file: "projects.csv", row: null, field: null, message: "is missing" },
          { file: "bids.csv", row: 12, field: "price", message: "=1+1 is not a number" },
        ],
      },
      { now: NOW, tabValues: {}, sheetIds: {} satisfies Partial<Record<TableName, number>> },
    );
    expect(rows[5]).toEqual(["'Projects", "", "'", "", "'is missing"]);
    expect(rows[6]).toEqual(["'Bids", 12, "'price", "'Bids!A12", "'=1+1 is not a number"]);
  });
});

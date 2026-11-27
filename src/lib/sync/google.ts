/**
 * A minimal Google Sheets client for the sync: a service-account token
 * (signed with node:crypto, so no Google SDK is needed) and the four REST
 * calls the sync makes. `fetch` is injected so tests never reach the network.
 */
import { createSign } from "node:crypto";

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export type ServiceAccount = {
  client_email: string;
  private_key: string;
  token_uri?: string;
};

const DEFAULT_TOKEN_URI = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const API = "https://sheets.googleapis.com/v4/spreadsheets";

/**
 * Reads the service-account key from an environment value: the key file's
 * JSON as is, or that JSON base64-encoded (easier to paste into a secret).
 */
export function parseServiceAccount(value: string): ServiceAccount {
  const text = value.trim().startsWith("{") ? value : Buffer.from(value, "base64").toString("utf8");
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is not the service account's JSON key (or its base64)");
  }
  const key = parsed as Partial<ServiceAccount>;
  if (typeof key.client_email !== "string" || typeof key.private_key !== "string") {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON must contain client_email and private_key");
  }
  return { client_email: key.client_email, private_key: key.private_key, token_uri: key.token_uri };
}

const base64url = (input: string | Buffer) => Buffer.from(input).toString("base64url");

/** The signed JWT a service account exchanges for an access token. */
export function signJwt(account: ServiceAccount, now: Date): string {
  const iat = Math.floor(now.getTime() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(
    JSON.stringify({
      iss: account.client_email,
      scope: SCOPE,
      aud: account.token_uri ?? DEFAULT_TOKEN_URI,
      iat,
      exp: iat + 600,
    }),
  );
  const signature = createSign("RSA-SHA256").update(`${header}.${claims}`).sign(account.private_key);
  return `${header}.${claims}.${base64url(signature)}`;
}

export async function fetchAccessToken(account: ServiceAccount, fetchFn: FetchLike, now = new Date()): Promise<string> {
  const response = await fetchFn(account.token_uri ?? DEFAULT_TOKEN_URI, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: signJwt(account, now),
    }).toString(),
  });
  const body = (await response.json().catch(() => ({}))) as { access_token?: string; error_description?: string };
  if (!response.ok || !body.access_token) {
    throw new Error(
      `Google refused the service account (${response.status}): ${body.error_description ?? "no access token returned"}`,
    );
  }
  return body.access_token;
}

export type TabInfo = { title: string; sheetId: number };

export type SheetsClient = {
  listTabs(): Promise<TabInfo[]>;
  /** Displayed values of each whole tab, in the order asked. Trailing blanks are dropped by Google. */
  readTabs(titles: readonly string[]): Promise<string[][][]>;
  addTab(title: string): Promise<TabInfo>;
  /** Replaces everything in the tab with `rows` (parsed as if typed in). */
  replaceTab(title: string, rows: (string | number)[][]): Promise<void>;
};

/** A1 reference to a whole tab; the name is always quoted. */
export function tabRange(title: string, cells?: string): string {
  const quoted = `'${title.replaceAll("'", "''")}'`;
  return cells ? `${quoted}!${cells}` : quoted;
}

export function createSheetsClient(spreadsheetId: string, token: string, fetchFn: FetchLike): SheetsClient {
  const base = `${API}/${encodeURIComponent(spreadsheetId)}`;

  async function call<T>(url: string, init: RequestInit = {}): Promise<T> {
    const response = await fetchFn(url, {
      ...init,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...init.headers },
    });
    const body = (await response.json().catch(() => ({}))) as T & { error?: { message?: string } };
    if (!response.ok) {
      const reason = body.error?.message ?? response.statusText;
      const hint =
        response.status === 403 || response.status === 404
          ? " Share the sheet with the service account's email as Editor, and check GOOGLE_SHEET_ID."
          : "";
      throw new Error(`Google Sheets returned ${response.status}: ${reason}.${hint}`);
    }
    return body;
  }

  return {
    async listTabs() {
      const body = await call<{ sheets?: { properties: TabInfo }[] }>(
        `${base}?fields=${encodeURIComponent("sheets.properties(sheetId,title)")}`,
      );
      return (body.sheets ?? []).map((s) => s.properties);
    },

    async readTabs(titles) {
      if (titles.length === 0) return [];
      const query = new URLSearchParams({ valueRenderOption: "FORMATTED_VALUE", majorDimension: "ROWS" });
      for (const title of titles) query.append("ranges", tabRange(title));
      const body = await call<{ valueRanges?: { values?: unknown[][] }[] }>(`${base}/values:batchGet?${query}`);
      return titles.map((_, i) =>
        (body.valueRanges?.[i]?.values ?? []).map((row) => row.map((cell) => (cell == null ? "" : String(cell)))),
      );
    },

    async addTab(title) {
      const body = await call<{ replies?: { addSheet?: { properties: TabInfo } }[] }>(`${base}:batchUpdate`, {
        method: "POST",
        body: JSON.stringify({ requests: [{ addSheet: { properties: { title } } }] }),
      });
      const created = body.replies?.[0]?.addSheet?.properties;
      if (!created) throw new Error(`Google Sheets did not confirm the new "${title}" tab`);
      return created;
    },

    async replaceTab(title, rows) {
      await call(`${base}/values/${encodeURIComponent(tabRange(title))}:clear`, { method: "POST", body: "{}" });
      await call(`${base}/values/${encodeURIComponent(tabRange(title, "A1"))}?valueInputOption=USER_ENTERED`, {
        method: "PUT",
        body: JSON.stringify({ majorDimension: "ROWS", values: rows }),
      });
    },
  };
}

import { afterEach, describe, expect, it, vi } from "vitest";
import { submitEnabled, submitFormHref } from "@/lib/submit";

const FORM = "https://docs.google.com/forms/d/e/FORM-ID/viewform";
const target = { projectId: "BZD-2026-001", item: "Гэрээ" };

function env(values: Record<string, string | undefined>) {
  for (const key of ["SUBMIT_FORM_URL", "SUBMIT_FORM_ENTRY_PROJECT", "SUBMIT_FORM_ENTRY_ITEM"]) vi.stubEnv(key, values[key] ?? "");
}

afterEach(() => vi.unstubAllEnvs());

describe("submitFormHref", () => {
  it("is off without a form address", () => {
    env({});
    expect(submitEnabled()).toBe(false);
    expect(submitFormHref(target)).toBeNull();
    env({ SUBMIT_FORM_URL: "   ", SUBMIT_FORM_ENTRY_PROJECT: "1" });
    expect(submitFormHref(target)).toBeNull();
  });

  it("refuses an address that is not https", () => {
    for (const url of ["http://docs.google.com/forms/d/e/x/viewform", "javascript:alert(1)", "not a url"]) {
      env({ SUBMIT_FORM_URL: url });
      expect(submitFormHref(target)).toBeNull();
    }
  });

  it("prefills the project and the missing item", () => {
    env({ SUBMIT_FORM_URL: FORM, SUBMIT_FORM_ENTRY_PROJECT: "111", SUBMIT_FORM_ENTRY_ITEM: "entry.222" });
    expect(submitEnabled()).toBe(true);
    const url = new URL(submitFormHref(target)!);
    expect(url.origin + url.pathname).toBe(FORM);
    expect([...url.searchParams.entries()]).toEqual([
      ["usp", "pp_url"],
      ["entry.111", "BZD-2026-001"],
      ["entry.222", "Гэрээ"],
    ]);
  });

  it("encodes Cyrillic, spaces and punctuation so the value survives the round trip", () => {
    env({ SUBMIT_FORM_URL: FORM, SUBMIT_FORM_ENTRY_ITEM: "222" });
    const item = "Тендерт ирсэн бүх саналын жагсаалт (БЗД/2026/01, A&B=1)";
    const href = submitFormHref({ projectId: "P", item })!;
    expect(href).not.toMatch(/[А-Яа-яӨөҮү ]/);
    expect(new URL(href).searchParams.get("entry.222")).toBe(item);
  });

  it("opens the form without a prefill for a field whose entry ID is missing or malformed", () => {
    env({ SUBMIT_FORM_URL: FORM, SUBMIT_FORM_ENTRY_PROJECT: "abc", SUBMIT_FORM_ENTRY_ITEM: "" });
    expect(submitFormHref(target)).toBe(`${FORM}?usp=pp_url`);
  });

  it("drops whatever query the configured address carried", () => {
    env({ SUBMIT_FORM_URL: `${FORM}?usp=sf_link&entry.9=old#x`, SUBMIT_FORM_ENTRY_PROJECT: "111" });
    expect(submitFormHref(target)).toBe(`${FORM}?usp=pp_url&entry.111=BZD-2026-001`);
  });
});

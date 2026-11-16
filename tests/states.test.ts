import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STATES, type StateKey } from "@/lib/states";

/** design/tenderly/states.json is the source of truth for the eleven states. */
type JsonState = {
  enum: string;
  group: string;
  token: string;
  label: string;
  icon: string;
  borderStyle: string;
  tailwind: { bg: string; border: string; text: string };
};
const json: { states: JsonState[] } = JSON.parse(readFileSync("design/tenderly/states.json", "utf8"));

describe("lib/states.ts", () => {
  it("has exactly the eleven states of states.json", () => {
    expect(Object.keys(STATES).sort()).toEqual(json.states.map((s) => s.enum).sort());
  });

  for (const s of json.states) {
    it(`${s.enum}: label, icon, token, border and classes match`, () => {
      const def = STATES[s.enum as StateKey];
      expect(def).toMatchObject({ group: s.group, token: s.token, label: s.label, icon: s.icon, borderStyle: s.borderStyle });
      const classes = def.className.split(" ");
      expect(classes).toEqual(expect.arrayContaining([s.tailwind.bg, s.tailwind.border, s.tailwind.text, `border-${s.borderStyle}`]));
    });
  }

  it("never draws ATTENTION as an alarm", () => {
    expect(STATES.ATTENTION.icon).toBe("info");
    expect(STATES.ATTENTION.className).not.toMatch(/red|orange|amber|rejected/);
  });
});

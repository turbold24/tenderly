import { describe, expect, it } from "vitest";
import { SIGNAL_CONFIG } from "@/lib/signals/config";
import { RULE_TITLES } from "@/lib/signals/messages";
import { METHODOLOGY } from "@/lib/signals/methodology";
import { RULES } from "@/lib/signals/rules";
import { REPEAT_WINNER } from "@/lib/signals/supplier-rules";

const entry = (ruleId: string) => METHODOLOGY.find((m) => m.ruleId === ruleId)!;

describe("methodology", () => {
  it("describes every rule exactly once, each with a title", () => {
    const ruleIds = [...RULES.map((r) => r.id), REPEAT_WINNER.id];
    expect(METHODOLOGY.map((m) => m.ruleId).sort()).toEqual([...ruleIds].sort());
    for (const id of ruleIds) expect(RULE_TITLES[id], id).toBeDefined();
  });

  it("states the thresholds the rules actually use", () => {
    expect(entry("progress-stale").formula).toContain(`${SIGNAL_CONFIG.progressStaleDays} хоног`);
    expect(entry("weak-competition-near-budget").formula).toContain(`≥ ${SIGNAL_CONFIG.nearBudgetPercent}%`);
    for (const [method, days] of Object.entries(SIGNAL_CONFIG.minBiddingWorkingDays)) {
      expect(entry("short-bidding-window").formula).toContain(`«${method}» ${days}`);
    }
    expect(entry("repeat-winner").formula).toContain(`${SIGNAL_CONFIG.repeatWinnerSharePercent}%`);
    expect(entry("repeat-winner").notComputable).toContain(`${SIGNAL_CONFIG.repeatWinnerMinContracts}`);
  });

  it("maps a rule to an indicator with a note, or says why there is none", () => {
    for (const m of METHODOLOGY) {
      if (m.indicator) {
        expect(m.indicator.code, m.ruleId).toMatch(/^R\d{3}$/);
        expect(m.indicator.url, m.ruleId).toContain(`/R/${m.indicator.code.slice(1)}.html`);
        expect(m.indicator.note.length, m.ruleId).toBeGreaterThan(0);
      } else {
        expect(m.noIndicator, m.ruleId).toBeTruthy();
      }
    }
    expect(METHODOLOGY.filter((m) => m.indicator).map((m) => `${m.ruleId}:${m.indicator!.code}`)).toEqual([
      "weak-competition-near-budget:R018",
      "short-bidding-window:R003",
      "winner-not-lowest-bid:R036",
      "single-bidder:R018",
    ]);
  });
});

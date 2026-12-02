import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clampAnomalyThresholdPct,
  DEFAULT_MONEY_2036_PREFS,
  MONEY_2036_PREFS_KEY,
  readMoney2036Prefs,
  writeMoney2036Prefs,
} from "@/lib/money-2036-prefs";

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(k: string) {
      return map.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      map.set(k, v);
    },
  };
}

describe("money-2036-prefs", () => {
  it("returns defaults when storage is empty or malformed", () => {
    const storage = createMemoryStorage();
    assert.deepEqual(readMoney2036Prefs(storage), DEFAULT_MONEY_2036_PREFS);

    storage.setItem(MONEY_2036_PREFS_KEY, "{bad json");
    assert.deepEqual(readMoney2036Prefs(storage), DEFAULT_MONEY_2036_PREFS);
  });

  it("clamps anomalyAlertThresholdPct between 5 and 100", () => {
    assert.equal(clampAnomalyThresholdPct(-10), 5);
    assert.equal(clampAnomalyThresholdPct(3), 5);
    assert.equal(clampAnomalyThresholdPct(42.7), 43);
    assert.equal(clampAnomalyThresholdPct(250), 100);
    assert.equal(clampAnomalyThresholdPct(Number.NaN), 25);
  });

  it("round-trips prefs through storage with clamping", () => {
    const storage = createMemoryStorage();
    const saved = writeMoney2036Prefs(
      {
        autoSweepSurplus: true,
        roundUpToDebt: true,
        anomalyAlertThresholdPct: 150,
      },
      storage,
    );
    assert.equal(saved.anomalyAlertThresholdPct, 100);
    assert.deepEqual(readMoney2036Prefs(storage), {
      autoSweepSurplus: true,
      roundUpToDebt: true,
      anomalyAlertThresholdPct: 100,
    });
  });
});

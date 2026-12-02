export const MONEY_2036_PREFS_KEY = "money_2036_prefs";

export type Money2036Prefs = {
  autoSweepSurplus: boolean;
  roundUpToDebt: boolean;
  anomalyAlertThresholdPct: number;
};

export const DEFAULT_MONEY_2036_PREFS: Money2036Prefs = {
  autoSweepSurplus: false,
  roundUpToDebt: false,
  anomalyAlertThresholdPct: 25,
};

export function clampAnomalyThresholdPct(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_MONEY_2036_PREFS.anomalyAlertThresholdPct;
  }
  return Math.max(5, Math.min(100, Math.round(value)));
}

export function readMoney2036Prefs(
  storage?: Pick<Storage, "getItem">,
): Money2036Prefs {
  const target =
    storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!target) return DEFAULT_MONEY_2036_PREFS;
  try {
    const raw = target.getItem(MONEY_2036_PREFS_KEY);
    if (!raw) return DEFAULT_MONEY_2036_PREFS;
    const parsed = JSON.parse(raw) as Partial<Money2036Prefs>;
    return {
      autoSweepSurplus: Boolean(parsed.autoSweepSurplus),
      roundUpToDebt: Boolean(parsed.roundUpToDebt),
      anomalyAlertThresholdPct: clampAnomalyThresholdPct(
        typeof parsed.anomalyAlertThresholdPct === "number"
          ? parsed.anomalyAlertThresholdPct
          : DEFAULT_MONEY_2036_PREFS.anomalyAlertThresholdPct,
      ),
    };
  } catch {
    return DEFAULT_MONEY_2036_PREFS;
  }
}

export function writeMoney2036Prefs(
  prefs: Money2036Prefs,
  storage?: Pick<Storage, "setItem">,
): Money2036Prefs {
  const normalized: Money2036Prefs = {
    autoSweepSurplus: Boolean(prefs.autoSweepSurplus),
    roundUpToDebt: Boolean(prefs.roundUpToDebt),
    anomalyAlertThresholdPct: clampAnomalyThresholdPct(
      prefs.anomalyAlertThresholdPct,
    ),
  };
  const target =
    storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  if (target) {
    try {
      target.setItem(MONEY_2036_PREFS_KEY, JSON.stringify(normalized));
    } catch {
      /* ignore storage errors */
    }
  }
  return normalized;
}

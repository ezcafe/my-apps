export type HorizonPeriod = "30d" | "1y" | "debt_free";

export type HorizonInputPoint = {
  label: string;
  incomeMinor: number;
  expenseMinor: number;
};

export type HorizonSeriesPoint = {
  index: number;
  label: string;
  valueMinor: number;
  isProjected: boolean;
};

export type HorizonInsights = {
  cashFlowGuardrailPct: number;
  guardrailStatus: "healthy" | "warn" | "over";
  debtVelocityLabel: string;
  portfolioDriftPct: number;
  projectedBalanceMinor: number;
};

export function buildHorizonSeries({
  currentNetMinor,
  column,
  period,
  debtMinor = 0,
}: {
  currentNetMinor: number;
  column: readonly HorizonInputPoint[];
  period: HorizonPeriod;
  debtMinor?: number;
}): HorizonSeriesPoint[] {
  const actuals: HorizonSeriesPoint[] = [];
  if (column.length === 0) {
    actuals.push({
      index: 0,
      label: "Now",
      valueMinor: currentNetMinor,
      isProjected: false,
    });
  } else {
    // Reconstruct historical trajectory ending at currentNetMinor
    const nets = column.map((c) => c.incomeMinor - c.expenseMinor);
    const totalWindowNet = nets.reduce((acc, v) => acc + v, 0);
    let running = currentNetMinor - totalWindowNet;
    column.forEach((c, idx) => {
      running += nets[idx] ?? 0;
      actuals.push({
        index: idx,
        label: c.label,
        valueMinor: running,
        isProjected: false,
      });
    });
  }

  const avgMonthlyNet =
    column.length > 0
      ? Math.round(
          column.reduce((acc, c) => acc + (c.incomeMinor - c.expenseMinor), 0) /
            column.length,
        )
      : 0;

  const lastValue = actuals[actuals.length - 1]?.valueMinor ?? currentNetMinor;
  const projected: HorizonSeriesPoint[] = [];

  if (period === "30d") {
    const stepDelta = Math.round(avgMonthlyNet / 6);
    for (let i = 1; i <= 6; i += 1) {
      projected.push({
        index: actuals.length + i - 1,
        label: `+${i * 5}d`,
        valueMinor: lastValue + stepDelta * i,
        isProjected: true,
      });
    }
  } else if (period === "1y") {
    for (let i = 1; i <= 12; i += 1) {
      projected.push({
        index: actuals.length + i - 1,
        label: `+${i}M`,
        valueMinor: lastValue + avgMonthlyNet * i,
        isProjected: true,
      });
    }
  } else {
    const monthlyPaydown = Math.max(avgMonthlyNet, 0);
    const targetDebt = Math.max(debtMinor, 0);
    const steps =
      targetDebt > 0 && monthlyPaydown > 0
        ? Math.min(24, Math.max(1, Math.ceil(targetDebt / monthlyPaydown)))
        : 6;
    for (let i = 1; i <= steps; i += 1) {
      projected.push({
        index: actuals.length + i - 1,
        label: `M+${i}`,
        valueMinor: lastValue + avgMonthlyNet * i,
        isProjected: true,
      });
    }
  }

  return [...actuals, ...projected];
}

export function computeHorizonInsights({
  incomeMinor,
  expenseMinor,
  netMinor,
  projectedEndMinor,
}: {
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
  projectedEndMinor: number;
}): HorizonInsights {
  const cashFlowGuardrailPct =
    incomeMinor > 0
      ? Math.round((expenseMinor / incomeMinor) * 100)
      : expenseMinor > 0
        ? 100
        : 0;

  const guardrailStatus: HorizonInsights["guardrailStatus"] =
    cashFlowGuardrailPct >= 100
      ? "over"
      : cashFlowGuardrailPct >= 80
        ? "warn"
        : "healthy";

  const debtVelocityLabel =
    netMinor > 0
      ? "Accelerating"
      : netMinor < 0
        ? "Drawing down"
        : "Steady";

  const portfolioDriftPct =
    incomeMinor > 0
      ? Math.round(((netMinor / incomeMinor) * 100 - 20) * 10) / 10
      : 0;

  return {
    cashFlowGuardrailPct,
    guardrailStatus,
    debtVelocityLabel,
    portfolioDriftPct,
    projectedBalanceMinor: projectedEndMinor,
  };
}

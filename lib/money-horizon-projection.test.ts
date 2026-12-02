import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildHorizonSeries,
  computeHorizonInsights,
} from "@/lib/money-horizon-projection";

describe("money-horizon-projection", () => {
  const sampleColumn = [
    { label: "Sep", incomeMinor: 500_000, expenseMinor: 350_000 },
    { label: "Oct", incomeMinor: 520_000, expenseMinor: 320_000 },
    { label: "Nov", incomeMinor: 510_000, expenseMinor: 310_000 },
  ];

  it("builds 30D historical + dashed projection points", () => {
    const series = buildHorizonSeries({
      currentNetMinor: 550_000,
      column: sampleColumn,
      period: "30d",
    });
    const actuals = series.filter((p) => !p.isProjected);
    const projected = series.filter((p) => p.isProjected);
    assert.equal(actuals.length, 3);
    assert.equal(projected.length, 6);
    assert.ok((projected.at(-1)?.valueMinor ?? 0) > (actuals.at(-1)?.valueMinor ?? 0));
  });

  it("builds 1Y and Debt-Free Horizon series", () => {
    const oneYear = buildHorizonSeries({
      currentNetMinor: 550_000,
      column: sampleColumn,
      period: "1y",
    });
    assert.equal(oneYear.filter((p) => p.isProjected).length, 12);

    const debtFree = buildHorizonSeries({
      currentNetMinor: 550_000,
      column: sampleColumn,
      period: "debt_free",
      debtMinor: 600_000,
    });
    assert.ok(debtFree.filter((p) => p.isProjected).length >= 1);
  });

  it("handles empty column data safely", () => {
    const empty = buildHorizonSeries({
      currentNetMinor: 0,
      column: [],
      period: "30d",
    });
    assert.ok(empty.length >= 2);
    assert.equal(empty[0]?.valueMinor, 0);
  });

  it("computes Cash-Flow Guardrail, Debt Velocity, and Portfolio Drift", () => {
    const healthy = computeHorizonInsights({
      incomeMinor: 100_000,
      expenseMinor: 60_000,
      netMinor: 40_000,
      projectedEndMinor: 140_000,
    });
    assert.equal(healthy.cashFlowGuardrailPct, 60);
    assert.equal(healthy.guardrailStatus, "healthy");
    assert.equal(healthy.debtVelocityLabel, "Accelerating");

    const over = computeHorizonInsights({
      incomeMinor: 100_000,
      expenseMinor: 120_000,
      netMinor: -20_000,
      projectedEndMinor: -50_000,
    });
    assert.equal(over.cashFlowGuardrailPct, 120);
    assert.equal(over.guardrailStatus, "over");
    assert.equal(over.debtVelocityLabel, "Drawing down");
  });
});

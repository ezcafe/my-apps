"use client";

import { useMemo, useState } from "react";
import { PredictiveHorizonChart } from "@/components/analytics-chart-cards/predictive-horizon-chart";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatCompactMinor } from "@/lib/format-money";
import {
  buildHorizonSeries,
  computeHorizonInsights,
  type HorizonInputPoint,
  type HorizonPeriod,
} from "@/lib/money-horizon-projection";
import { moneyQuickPickChipCls } from "@/lib/money-quick-pick-chip-cls";
import type { MoneyAnalyticsSummaryPayload } from "@/lib/money-services/analytics";

const PERIODS: ReadonlyArray<{ id: HorizonPeriod; label: string }> = [
  { id: "30d", label: "30D" },
  { id: "1y", label: "1Y" },
  { id: "debt_free", label: "Debt-Free Horizon" },
];

export function Analytics2036Horizon({
  summary,
  column,
  currency,
  breakdownsExpanded,
  onToggleBreakdowns,
  children,
}: {
  summary: MoneyAnalyticsSummaryPayload | null;
  column: ReadonlyArray<{ month?: string; label?: string; incomeMinor: number; expenseMinor: number }>;
  currency: string;
  breakdownsExpanded: boolean;
  onToggleBreakdowns?: () => void;
  children: React.ReactNode;
}) {
  const [period, setPeriod] = useState<HorizonPeriod>("30d");

  const stats = summary?.stats;
  const incomeMinor = stats?.incomeMinor ?? 0;
  const expenseMinor = stats?.expenseMinor ?? 0;
  const netMinor = stats?.netMinor ?? incomeMinor - expenseMinor;

  const series = useMemo(() => {
    const input: HorizonInputPoint[] = column.map((c) => ({
      label: c.label ?? c.month ?? "",
      incomeMinor: c.incomeMinor,
      expenseMinor: c.expenseMinor,
    }));
    return buildHorizonSeries({
      currentNetMinor: netMinor,
      column: input,
      period,
    });
  }, [column, netMinor, period]);

  const projectedEndMinor = series[series.length - 1]?.valueMinor ?? netMinor;
  const insights = useMemo(
    () =>
      computeHorizonInsights({
        incomeMinor,
        expenseMinor,
        netMinor,
        projectedEndMinor,
      }),
    [incomeMinor, expenseMinor, netMinor, projectedEndMinor],
  );

  return (
    <div className="space-y-4">
      <section
        aria-label="Predictive horizon"
        className="space-y-4 rounded-[var(--radius-md)] border border-border bg-surface p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-medium uppercase tracking-wider text-muted">
              Projected Horizon
            </p>
            <p className="font-display text-3xl font-semibold tracking-tight tabular-nums text-foreground">
              {formatCompactMinor(projectedEndMinor, currency)}
            </p>
            <p className="text-sm text-muted tabular-nums">
              Current net {netMinor >= 0 ? "+" : ""}
              {formatCompactMinor(netMinor, currency)}
            </p>
          </div>
          <div
            role="radiogroup"
            aria-label="Horizon period"
            className="flex flex-wrap items-center gap-1.5"
          >
            {PERIODS.map((p) => {
              const active = period === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPeriod(p.id)}
                  className={moneyQuickPickChipCls(active)}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <PredictiveHorizonChart series={series} currency={currency} />
      </section>

      <section
        aria-label="Horizon insights"
        className="grid gap-3"
        style={{
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
        }}
      >
        <div className="rounded-[var(--radius-md)] border border-border bg-surface p-4">
          <p className="text-sm font-medium text-muted">Cash-Flow Guardrail</p>
          <p
            className={cn(
              "mt-1 font-display text-2xl font-semibold tabular-nums",
              insights.guardrailStatus === "over"
                ? "text-signal-debt"
                : insights.guardrailStatus === "warn"
                  ? "text-signal-warn"
                  : "text-signal-surplus",
            )}
          >
            {insights.cashFlowGuardrailPct}%
          </p>
          <p className="mt-1 text-sm text-muted">
            {insights.guardrailStatus === "over"
              ? "Outflow exceeds inflow this period."
              : insights.guardrailStatus === "warn"
                ? "Approaching monthly outflow ceiling."
                : "Within safe spending runway."}
          </p>
        </div>

        <div className="rounded-[var(--radius-md)] border border-border bg-surface p-4">
          <p className="text-sm font-medium text-muted">Debt Velocity</p>
          <p className="mt-1 font-display text-2xl font-semibold text-foreground">
            {insights.debtVelocityLabel}
          </p>
          <p className="mt-1 text-sm text-muted tabular-nums">
            Net pace {netMinor >= 0 ? "+" : ""}
            {formatCompactMinor(netMinor, currency)} / period
          </p>
        </div>

        <div className="rounded-[var(--radius-md)] border border-border bg-surface p-4">
          <p className="text-sm font-medium text-muted">Portfolio Drift</p>
          <p
            className={cn(
              "mt-1 font-display text-2xl font-semibold tabular-nums",
              insights.portfolioDriftPct >= 0
                ? "text-signal-surplus"
                : "text-signal-warn",
            )}
          >
            {insights.portfolioDriftPct >= 0 ? "+" : ""}
            {insights.portfolioDriftPct}%
          </p>
          <p className="mt-1 text-sm text-muted">
            Savings rate vs 20% baseline target.
          </p>
        </div>
      </section>

      {onToggleBreakdowns ? (
        <div className="flex items-center justify-center pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onToggleBreakdowns}
            aria-expanded={breakdownsExpanded}
          >
            {breakdownsExpanded ? "Hide breakdowns" : "More breakdowns"}
          </Button>
        </div>
      ) : null}

      {breakdownsExpanded ? children : null}
    </div>
  );
}

"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PredictiveHorizonChart } from "@/components/analytics-chart-cards/predictive-horizon-chart";
import {
  AnalyticsFiltersBar,
  defaultAnalyticsFilters,
} from "@/components/analytics-filters";
import type { MoneyStreamFiltersProps } from "@/components/money-transaction-stream";
import { useTheme } from "@/components/theme-provider";
import { Skeleton } from "@/components/ui/skeleton";
import { buildQuery } from "@/lib/analytics-build-query";
import { budgetRowsForChart } from "@/lib/analytics-budget-label";
import { cn } from "@/lib/cn";
import { formatCompactMinor } from "@/lib/format-money";
import type { MoneyCategoryRow } from "@/lib/money-category-ui";
import {
  buildHorizonSeries,
  computeHorizonInsights,
  type HorizonInputPoint,
  type HorizonPeriod,
} from "@/lib/money-horizon-projection";
import {
  moneyAnalyticsBudgetsQueryOptions,
  moneyAnalyticsDistributionQueryOptions,
  moneyAnalyticsOverviewQueryOptions,
  moneyAnalyticsSankeyQueryOptions,
  moneyAnalyticsSummaryQueryOptions,
  type MoneyAccountLookup,
} from "@/lib/money-query-options";
import type {
  MoneyAnalyticsBudgetPayload,
  MoneyAnalyticsDistributionPayload,
  MoneyAnalyticsOverviewPayload,
  MoneyAnalyticsSankeyPayload,
  MoneyAnalyticsSummaryPayload,
} from "@/lib/money-services/analytics";

const HORIZON_PERIODS: ReadonlyArray<{ id: HorizonPeriod; label: string }> = [
  { id: "30d", label: "30D" },
  { id: "1y", label: "1Y" },
  { id: "debt_free", label: "Debt-Free Horizon" },
];

function ReportChartSkeleton() {
  return (
    <div className="flex h-[28rem] flex-col overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface">
      <div className="border-b border-border px-4 py-2">
        <Skeleton className="h-5 w-44 rounded-[var(--radius-sm)]" />
      </div>
      <div className="flex-1 p-4">
        <Skeleton className="h-full w-full rounded-[var(--radius-sm)]" />
      </div>
    </div>
  );
}

const SpendByCategoryCard = dynamic(
  () =>
    import("@/components/analytics-chart-cards/spend-by-category-card").then(
      (m) => ({ default: m.SpendByCategoryCard }),
    ),
  { ssr: false, loading: ReportChartSkeleton },
);

const MoneyFlowSankeyCard = dynamic(
  () =>
    import("@/components/analytics-chart-cards/money-flow-sankey-card").then(
      (m) => ({ default: m.MoneyFlowSankeyCard }),
    ),
  { ssr: false, loading: ReportChartSkeleton },
);

const MonthlyColumnsCard = dynamic(
  () =>
    import("@/components/analytics-chart-cards/monthly-columns-card").then(
      (m) => ({ default: m.MonthlyColumnsCard }),
    ),
  { ssr: false, loading: ReportChartSkeleton },
);

const BudgetVsActualCard = dynamic(
  () =>
    import("@/components/analytics-chart-cards/budget-vs-actual-card").then(
      (m) => ({ default: m.BudgetVsActualCard }),
    ),
  { ssr: false, loading: ReportChartSkeleton },
);

export function MoneyCommandReportsWidget({
  workspaceId,
  currency,
  accounts,
  categories,
  tags,
  enabled,
  filterQuery: externalFilterQuery,
  filters,
}: {
  workspaceId: string;
  currency: string;
  accounts: MoneyAccountLookup[];
  categories: MoneyCategoryRow[];
  tags: { id: string; name: string }[];
  enabled: boolean;
  filterQuery?: string;
  filters?: MoneyStreamFiltersProps;
}) {
  const { resolved, style } = useTheme();
  const theme = useMemo(() => ({ resolved, style }), [resolved, style]);
  const [period, setPeriod] = useState<HorizonPeriod>("30d");
  const [actionsOpen, setActionsOpen] = useState(false);

  const sankeyRef = useRef<HTMLDivElement | null>(null);
  const monthlyColumnsRef = useRef<HTMLDivElement | null>(null);
  const budgetRef = useRef<HTMLDivElement | null>(null);

  const defaultFilterQuery = useMemo(
    () => buildQuery(defaultAnalyticsFilters()),
    [],
  );
  const filterQuery = externalFilterQuery ?? defaultFilterQuery;

  const summaryQuery = useQuery({
    ...moneyAnalyticsSummaryQueryOptions(workspaceId, filterQuery),
    enabled: enabled && Boolean(workspaceId),
  });

  const overviewQuery = useQuery({
    ...moneyAnalyticsOverviewQueryOptions(workspaceId, filterQuery),
    enabled: enabled && Boolean(workspaceId),
  });

  const distributionQuery = useQuery({
    ...moneyAnalyticsDistributionQueryOptions(workspaceId, filterQuery),
    enabled: enabled && Boolean(workspaceId),
  });

  const budgetsQuery = useQuery({
    ...moneyAnalyticsBudgetsQueryOptions(workspaceId, filterQuery),
    enabled: enabled && Boolean(workspaceId),
  });

  const sankeyQuery = useQuery({
    ...moneyAnalyticsSankeyQueryOptions(workspaceId, filterQuery),
    enabled: enabled && Boolean(workspaceId),
  });

  const summary = (summaryQuery.data?.moneyAnalyticsSummary ??
    null) as MoneyAnalyticsSummaryPayload | null;
  const overview = (overviewQuery.data ??
    null) as MoneyAnalyticsOverviewPayload | null;
  const distribution = (distributionQuery.data?.moneyAnalyticsDistribution ??
    null) as MoneyAnalyticsDistributionPayload | null;
  const budgets = (budgetsQuery.data?.moneyAnalyticsBudgets ??
    null) as MoneyAnalyticsBudgetPayload | null;
  const sankeyPayload = (sankeyQuery.data?.moneyAnalyticsSankey ??
    null) as MoneyAnalyticsSankeyPayload | null;

  const overviewColumn = useMemo(
    () => overview?.column ?? [],
    [overview?.column],
  );
  const columnExpenseTotal = useMemo(
    () => overviewColumn.reduce((s, r) => s + r.expenseMinor, 0),
    [overviewColumn],
  );
  const columnIncomeTotal = useMemo(
    () => overviewColumn.reduce((s, r) => s + r.incomeMinor, 0),
    [overviewColumn],
  );
  const columnHasFlow = columnExpenseTotal > 0 || columnIncomeTotal > 0;

  const pieSpendTotal = useMemo(
    () =>
      (distribution?.pieSpend ?? []).reduce((s, r) => s + r.valueMinor, 0),
    [distribution?.pieSpend],
  );
  const pieSpendHasData = pieSpendTotal > 0;

  const sankeyHasData = useMemo(
    () => (sankeyPayload?.sankey.links.length ?? 0) > 0,
    [sankeyPayload?.sankey.links.length],
  );

  const budgetChartRows = useMemo(
    () =>
      budgets
        ? budgetRowsForChart(budgets.budgets, categories, accounts, tags)
        : [],
    [budgets, categories, accounts, tags],
  );
  const budgetChartHasData = useMemo(
    () =>
      budgetChartRows.some(
        (b) => b.valueMinor > 0 || (b.limitMinor ?? 0) > 0,
      ),
    [budgetChartRows],
  );

  const formatChartValue = useCallback(
    (minor: number) => formatCompactMinor(minor, currency),
    [currency],
  );

  const incomeMinor = summary?.stats.incomeMinor ?? 0;
  const expenseMinor = summary?.stats.expenseMinor ?? 0;
  const netMinor = summary?.stats.netMinor ?? incomeMinor - expenseMinor;

  const horizonSeries = useMemo(() => {
    const input: HorizonInputPoint[] = overviewColumn.map((c) => ({
      label: c.month ?? "",
      incomeMinor: c.incomeMinor,
      expenseMinor: c.expenseMinor,
    }));
    return buildHorizonSeries({
      currentNetMinor: netMinor,
      column: input,
      period,
    });
  }, [overviewColumn, netMinor, period]);

  const projectedEndMinor =
    horizonSeries[horizonSeries.length - 1]?.valueMinor ?? netMinor;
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
    <section aria-label="Reports" className="flex flex-col gap-6 fx-fade-in">
      {filters ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-expanded={actionsOpen}
              onClick={() => setActionsOpen((o) => !o)}
              className="fx-press inline-flex min-h-9 items-center gap-2 rounded-[var(--radius-sm)] border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-muted-surface focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Filters &amp; actions</span>
              {filters.activeCount > 0 ? (
                <span className="rounded-[var(--radius-sm)] bg-accent/15 px-1.5 py-0.5 text-sm font-medium text-accent tabular-nums">
                  {filters.activeCount}
                </span>
              ) : null}
            </button>
          </div>

          {actionsOpen ? (
            <div className="rounded-[var(--radius-md)] border border-border bg-surface p-4">
              <AnalyticsFiltersBar
                viewFilter={filters.viewFilter}
                value={filters.value}
                onChange={filters.onChange}
                onApply={filters.onApply}
                onReset={filters.onReset}
                applying={filters.applying}
                dirty={filters.dirty}
                accounts={accounts}
                categories={categories}
                merchants={filters.merchants}
                tags={tags}
                recurrenceTemplates={filters.recurrenceTemplates}
                workspaces={filters.workspaces}
                activeWorkspaceId={workspaceId}
                onWorkspaceChange={filters.onWorkspaceChange}
                switchingWorkspace={filters.switchingWorkspace}
                userSub={filters.userSub}
                onAdvancedFiltersNeeded={filters.onAdvancedFiltersNeeded}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Projected Horizon — Transaction-widget hairline sheet parity */}
      <section
        aria-label="Projected Horizon"
        className="flex flex-col overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface"
      >
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/95 px-4 py-2 text-sm font-medium backdrop-blur-sm">
          <span className="text-muted">Projected Horizon</span>
          <span className="tabular-nums text-foreground">
            {formatCompactMinor(projectedEndMinor, currency)}
          </span>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <p className="text-sm text-muted tabular-nums">
            Current net{" "}
            <span className="font-semibold text-foreground">
              {netMinor >= 0 ? "+" : ""}
              {formatCompactMinor(netMinor, currency)}
            </span>
          </p>
          <div
            role="radiogroup"
            aria-label="Horizon range"
            className="flex flex-wrap items-center gap-1.5"
          >
            {HORIZON_PERIODS.map((p) => {
              const active = period === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPeriod(p.id)}
                  className={cn(
                    "fx-press inline-flex min-h-9 items-center justify-center rounded-[var(--radius-sm)] border px-3 py-1.5 text-sm font-medium transition-[border-color,background-color,color] duration-150 focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-accent bg-[color-mix(in_oklab,var(--accent)_16%,var(--surface))] text-foreground"
                      : "border-border bg-surface text-muted hover:border-foreground/30 hover:text-foreground",
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="h-[22rem] w-full min-w-0 p-4">
          <PredictiveHorizonChart series={horizonSeries} currency={currency} />
        </div>

        <div className="grid min-w-0 grid-cols-1 divide-y divide-border border-t border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="min-w-0 px-4 py-3">
            <p className="truncate text-sm font-medium text-muted">
              Cash-Flow Guardrail
            </p>
            <p
              className={cn(
                "mt-1 truncate text-xl font-semibold tracking-tight tabular-nums",
                insights.guardrailStatus === "over"
                  ? "text-signal-debt"
                  : insights.guardrailStatus === "warn"
                    ? "text-signal-warn"
                    : "text-signal-surplus",
              )}
            >
              {insights.cashFlowGuardrailPct}%
            </p>
          </div>
          <div className="min-w-0 px-4 py-3">
            <p className="truncate text-sm font-medium text-muted">
              Debt Velocity
            </p>
            <p className="mt-1 truncate text-xl font-semibold tracking-tight tabular-nums text-foreground">
              {insights.debtVelocityLabel}
            </p>
          </div>
          <div className="min-w-0 px-4 py-3">
            <p className="truncate text-sm font-medium text-muted">
              Portfolio Drift
            </p>
            <p
              className={cn(
                "mt-1 truncate text-xl font-semibold tracking-tight tabular-nums",
                insights.portfolioDriftPct >= 0
                  ? "text-signal-surplus"
                  : "text-signal-warn",
              )}
            >
              {insights.portfolioDriftPct >= 0 ? "+" : ""}
              {insights.portfolioDriftPct}%
            </p>
          </div>
        </div>
      </section>

      {/* Full-width single-column breakdown charts with bottom legends */}
      <SpendByCategoryCard
        cardRef={undefined}
        inView={distribution != null}
        distribution={distribution}
        pieSpendHasData={pieSpendHasData}
        pieSpendTotal={pieSpendTotal}
        formatChartValue={formatChartValue}
        theme={theme}
        defaultCurrency={currency}
        variant="stream"
        legendPosition="bottom"
        heightClass="h-[28rem]"
      />

      <MoneyFlowSankeyCard
        cardRef={sankeyRef}
        inView={sankeyPayload != null}
        sankeyPayload={sankeyPayload}
        sankeyHasData={sankeyHasData}
        defaultCurrency={currency}
        variant="stream"
        heightClass="h-[28rem]"
      />

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
        <MonthlyColumnsCard
          cardRef={monthlyColumnsRef}
          inView={overviewQuery.isSuccess}
          overviewReady={overviewQuery.isSuccess}
          overviewColumn={overviewColumn}
          columnHasFlow={columnHasFlow}
          columnExpenseTotal={columnExpenseTotal}
          columnIncomeTotal={columnIncomeTotal}
          formatChartValue={formatChartValue}
          theme={theme}
          defaultCurrency={currency}
          variant="stream"
          legendPosition="bottom"
          heightClass="h-[28rem]"
        />

        <BudgetVsActualCard
          cardRef={budgetRef}
          inView={budgets != null}
          lookupsReady={Boolean(workspaceId)}
          budgets={budgets}
          budgetChartRows={budgetChartRows}
          budgetChartHasData={budgetChartHasData}
          formatChartValue={formatChartValue}
          variant="stream"
          heightClass="h-[28rem]"
        />
      </div>
    </section>
  );
}

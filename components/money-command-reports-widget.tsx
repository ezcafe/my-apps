"use client";

import { MoneyWidgetFiltersButton } from "@/components/money-widget-filters-button";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnalyticsPeriodChip } from "@/components/analytics-period-chip";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PredictiveHorizonChart } from "@/components/analytics-chart-cards/predictive-horizon-chart";
import {
  AnalyticsFiltersBar,
  defaultAnalyticsFilters,
} from "@/components/analytics-filters";
import type { MoneyStreamFiltersProps } from "@/components/money-transaction-stream";
import { useTheme } from "@/components/theme-provider";
import {
  MONEY_REPORT_ACTUALS_CELL,
  MONEY_REPORT_ACTUALS_GRID,
  MoneyReportActualsSkeleton,
  MoneyWidgetReportChartSkeleton,
} from "@/components/money-analytics-skeleton";
import { moneySummaryAmountColors } from "@/components/money-ledger-summary-stats";
import { resolveQueryFilterLabels } from "@/lib/money-active-filter-summary";
import { buildQuery } from "@/lib/analytics-build-query";
import { budgetRowsForChart } from "@/lib/analytics-budget-label";
import { cn } from "@/lib/cn";
import { formatCompactMinor, formatMinor } from "@/lib/format-money";
import type { MoneyCategoryRow } from "@/lib/money-category-ui";
import {
  buildHorizonSeries,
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

type EstimatePeriod = Exclude<HorizonPeriod, "debt_free">;

const HORIZON_PERIODS: ReadonlyArray<{ id: EstimatePeriod; label: string }> = [
  { id: "30d", label: "30 days" },
  { id: "1y", label: "1 year" },
];

const SpendByCategoryCard = dynamic(
  () =>
    import("@/components/analytics-chart-cards/spend-by-category-card").then(
      (m) => ({ default: m.SpendByCategoryCard }),
    ),
  { ssr: false, loading: MoneyWidgetReportChartSkeleton },
);

const MoneyFlowSankeyCard = dynamic(
  () =>
    import("@/components/analytics-chart-cards/money-flow-sankey-card").then(
      (m) => ({ default: m.MoneyFlowSankeyCard }),
    ),
  { ssr: false, loading: MoneyWidgetReportChartSkeleton },
);

const MonthlyColumnsCard = dynamic(
  () =>
    import("@/components/analytics-chart-cards/monthly-columns-card").then(
      (m) => ({ default: m.MonthlyColumnsCard }),
    ),
  { ssr: false, loading: MoneyWidgetReportChartSkeleton },
);

const BudgetVsActualCard = dynamic(
  () =>
    import("@/components/analytics-chart-cards/budget-vs-actual-card").then(
      (m) => ({ default: m.BudgetVsActualCard }),
    ),
  { ssr: false, loading: MoneyWidgetReportChartSkeleton },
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
  const [period, setPeriod] = useState<EstimatePeriod>("30d");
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

  const horizonSeries = useMemo(() => {
    if (!summary || !overviewColumn.length) return [];
    const input: HorizonInputPoint[] = overviewColumn.map((c) => ({
      label: c.month ?? "",
      incomeMinor: c.incomeMinor,
      expenseMinor: c.expenseMinor,
    }));
    return buildHorizonSeries({
      currentNetMinor: summary.stats.netMinor,
      column: input,
      period,
    });
  }, [overviewColumn, summary, period]);

  const projectedEnd = horizonSeries.at(-1);
  const amountColors = moneySummaryAmountColors(summary?.stats.netMinor ?? 0);
  const scopeLabels = resolveQueryFilterLabels(new URLSearchParams(filterQuery), {
    accounts,
    categories,
    tags,
    merchants: filters?.merchants,
    recurrenceTemplates: filters?.recurrenceTemplates,
  });

  return (
    <section aria-label="Reports" className="flex flex-col gap-6 fx-fade-in">
      {filters ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <MoneyWidgetFiltersButton
              expanded={actionsOpen}
              onToggle={() => setActionsOpen((open) => !open)}
              count={filters.activeCount}
            />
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

      <section aria-label="Actual cash flow" className="grid gap-3">
        {summary ? (
          <>
            <AnalyticsPeriodChip fromDate={summary.range.from} toDate={summary.range.to} activeFilters={scopeLabels} dirty={filters?.dirty} />
            <dl className={MONEY_REPORT_ACTUALS_GRID}>
              {([
                ["Income", summary.stats.incomeMinor, amountColors.income],
                ["Expenses", summary.stats.expenseMinor, amountColors.expense],
                ["Net cash flow", summary.stats.netMinor, amountColors.net],
              ] as const).map(([label, amount, amountColor]) => (
                <div key={label} className={MONEY_REPORT_ACTUALS_CELL}>
                  <dt className="text-sm font-medium text-muted">{label}</dt>
                  <dd className={cn("mt-1 break-words text-xl font-semibold", amountColor)}>
                    {formatMinor(amount, currency)}
                  </dd>
                </div>
              ))}
            </dl>
          </>
        ) : summaryQuery.isError ? (
          <div className="grid gap-3 justify-items-start">
            <Alert variant="error" title="Actual cash flow unavailable" />
            <Button type="button" variant="secondary" onClick={() => void summaryQuery.refetch()}>Retry actuals</Button>
          </div>
        ) : (
          <MoneyReportActualsSkeleton />
        )}
      </section>

      <section
        aria-labelledby="money-cash-flow-estimate"
        className="flex flex-col overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface"
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted-surface px-4 py-3">
          <div>
            <h2 id="money-cash-flow-estimate" className="text-sm font-semibold text-foreground">Cash flow estimate</h2>
            <p className="mt-1 text-sm text-muted">Averages income minus expenses from matching transactions by month. This includes partial months.</p>
          </div>
          <div role="group" aria-label="Estimate range" className="flex flex-wrap gap-1.5">
            {HORIZON_PERIODS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={period === option.id}
                onClick={() => setPeriod(option.id)}
                className={cn(
                  "fx-press inline-flex min-h-9 [@media(pointer:coarse)]:min-h-11 items-center rounded-[var(--radius-sm)] border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring",
                  period === option.id ? "border-accent bg-muted-surface text-foreground" : "border-border bg-surface text-muted",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </header>

        {projectedEnd && summary ? (
          <>
            <div className="h-[22rem] w-full min-w-0 p-4">
              <PredictiveHorizonChart series={horizonSeries} currency={currency} />
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-border px-4 py-3 text-sm text-muted">
              <p>Actual (solid) <strong className="text-foreground">{formatMinor(summary.stats.netMinor, currency)}</strong></p>
              <p>Estimate (dashed) <strong className="text-foreground">{formatMinor(projectedEnd.valueMinor, currency)}</strong></p>
            </div>
          </>
        ) : overviewQuery.isError || summaryQuery.isError ? (
          <div className="grid min-h-32 content-center justify-items-start gap-3 p-4">
            <Alert variant="error" title="Cash flow estimate unavailable" />
            {overviewQuery.isError ? <Button type="button" variant="secondary" onClick={() => void overviewQuery.refetch()}>Retry estimate</Button> : null}
          </div>
        ) : !overviewQuery.isSuccess || !summary ? (
          <div role="status" aria-label="Loading cash flow estimate" className="h-[22rem] p-4">
            <Skeleton className="h-full w-full rounded-[var(--radius-sm)]" />
          </div>
        ) : (
          <p className="grid min-h-32 content-center p-4 text-sm text-muted">No monthly history for this period.</p>
        )}
      </section>

      {/* Full-width single-column breakdown charts with bottom legends */}
      {distributionQuery.isError && !distributionQuery.data ? (
        <ReportChartError
          title="Spending by category"
          retrying={distributionQuery.isFetching}
          onRetry={() => void distributionQuery.refetch()}
        />
      ) : (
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
      )}

      {sankeyQuery.isError && !sankeyQuery.data ? (
        <ReportChartError
          title="Money flow"
          retrying={sankeyQuery.isFetching}
          onRetry={() => void sankeyQuery.refetch()}
        />
      ) : (
        <MoneyFlowSankeyCard
          cardRef={sankeyRef}
          inView={sankeyPayload != null}
          sankeyPayload={sankeyPayload}
          sankeyHasData={sankeyHasData}
          defaultCurrency={currency}
          variant="stream"
          heightClass="h-[28rem]"
        />
      )}

      <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,24rem),1fr))] gap-6">
        {overviewQuery.isError && !overviewQuery.data ? (
          <ReportChartError
            title="Monthly income and expenses"
            retrying={overviewQuery.isFetching}
            onRetry={() => void overviewQuery.refetch()}
          />
        ) : (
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
        )}

        {budgetsQuery.isError && !budgetsQuery.data ? (
          <ReportChartError
            title="Budget vs actual"
            retrying={budgetsQuery.isFetching}
            onRetry={() => void budgetsQuery.refetch()}
          />
        ) : (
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
        )}
      </div>
    </section>
  );
}

function ReportChartError({ title, retrying, onRetry }: {
  title: string;
  retrying: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="grid min-h-32 content-center justify-items-start gap-3 rounded-[var(--radius-md)] border border-border bg-surface p-4">
      <Alert variant="error" title={`${title} unavailable`} />
      <Button
        type="button"
        variant="secondary"
        aria-label={`Retry ${title}`}
        disabled={retrying}
        onClick={onRetry}
      >
        {retrying ? "Retrying…" : "Retry"}
      </Button>
    </div>
  );
}

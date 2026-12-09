"use client";

import { FeatureStatementSummarySkeleton } from "@/components/feature-statement-summary";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useMemo, useState, useTransition } from "react";
import { useQuery } from "@tanstack/react-query";
import { AboutDisclosure } from "@/components/ui/about-disclosure";
import { AnimatedNumber } from "@/components/ui/animated-number";
import {
  AnalyticsChartContainer,
  AnalyticsEmptyState,
  DeferredChartLoading,
} from "@/components/analytics-chart-card-shared";
import {
  ANALYTICS_HERO_ROW_GRID,
  ANALYTICS_HERO_SIDE_CLASS,
  ANALYTICS_HERO_SPEND_CLASS,
  CHART_CARD_HEIGHT_FILL,
  CHART_CARD_HEIGHT_TALL,
  CHART_CARD_LAYOUT,
  CHART_SLOT_CLASS,
} from "@/components/analytics-chart-layout";
import {
  ANALYTICS_GRID_CLASS,
  FeatureInsightsPageSkeleton,
  MoneyAnalyticsChartsSkeleton,
  MoneyAnalyticsFiltersBarSkeleton,
} from "@/components/money-analytics-skeleton";
import { AnalyticsPeriodChip } from "@/components/analytics-period-chip";
import { useSetAppHeader } from "@/components/app-header-override";
import { LoansInsightsStats } from "@/components/loans-insights-stats";
import {
  LoansInsightsUrgencyStrip,
  LoansInsightsUrgencyStripSkeleton,
} from "@/components/loans-insights-urgency-strip";
import { LoansRemainingByLoanCard } from "@/components/loan-chart-cards/remaining-by-loan-card";
import { LoansPaidPrincipalInterestCard } from "@/components/loan-chart-cards/paid-principal-interest-card";
import { LoansChartDrilldownModal } from "@/components/loans-chart-drilldown-modal";
import { useLoansWorkspace } from "@/components/loans-workspace-provider";
import { ChartLegendList } from "@/components/charts/chart-legend-list";
import {
  loanProgressSeriesColors,
  type LoanProgressSeriesKey,
} from "@/components/charts/loan-progress-colors";
import { useTheme } from "@/components/theme-provider";
import { toggleSetKey } from "@/lib/chart-legend-toggle";
import {
  loansDrilldownForPaidInRange,
  type LoansChartDrilldownPayload,
} from "@/lib/loans-chart-drilldown";
import { SHELL_DASHBOARD_STACK, SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { cn } from "@/lib/cn";
import { formatMinor, formatCompactMinor } from "@/lib/format-money";
import { loansInsightsDefaultRange } from "@/lib/money-first-load-filters";
import {
  loansInsightsAtfQueryOptions,
  loansInsightsMoreQueryOptions,
  loansListQueryOptions,
  type LoansInsightsMore,
} from "@/lib/loans-query-options";
import { countLoansDueUrgency } from "@/lib/loans-due";
import { getLoansTodayIso } from "@/lib/loans-today";
import { useInViewOnce } from "@/lib/use-in-view-once";
import { MoneyQueryErrorAlert } from "@/components/money-feedback";

const LoanProgressChart = dynamic(
  () =>
    import("@/components/charts/loan-progress-chart").then((m) => ({
      default: m.LoanProgressChart,
    })),
  { ssr: false },
);

const InsightsDateRangeFiltersBar = dynamic(
  () =>
    import("@/components/analytics-filters").then((m) => ({
      default: m.InsightsDateRangeFiltersBar,
    })),
  {
    loading: () => <MoneyAnalyticsFiltersBarSkeleton triggerCount={1} />,
  },
);

export function LoansInsightsDashboard() {
  const { workspaceReady, defaultCurrency } = useLoansWorkspace();
  const currency = defaultCurrency ?? "USD";
  const pageDefault = useMemo(() => loansInsightsDefaultRange(), []);
  const [draft, setDraft] = useState(pageDefault);
  const [applied, setApplied] = useState(pageDefault);
  const [isFilterPending, startFilterTransition] = useTransition();
  const [moreInsights, setMoreInsights] = useState(false);
  const [chartDrilldown, setChartDrilldown] =
    useState<LoansChartDrilldownPayload | null>(null);

  const dirty = draft.from !== applied.from || draft.to !== applied.to;
  const handleApply = useCallback(() => {
    startFilterTransition(() => {
      setApplied(draft);
    });
  }, [draft]);
  const handleReset = useCallback(() => {
    const fresh = loansInsightsDefaultRange();
    setDraft(fresh);
    setApplied(fresh);
  }, []);

  const atfQuery = useQuery({
    ...loansInsightsAtfQueryOptions(applied.from, applied.to),
    enabled: workspaceReady,
  });
  const listQuery = useQuery({
    ...loansListQueryOptions(),
    enabled: workspaceReady,
  });
  const moreQuery = useQuery({
    ...loansInsightsMoreQueryOptions(applied.from, applied.to),
    enabled: moreInsights && workspaceReady,
  });

  const formatY = (minor: number) => formatCompactMinor(minor, currency);
  const atf = atfQuery.data;
  const empty = atf != null && atf.summary.loanCount === 0;
  const todayIso = getLoansTodayIso();
  const urgency = useMemo(
    () => countLoansDueUrgency(listQuery.data ?? [], todayIso),
    [listQuery.data, todayIso],
  );
  const urgencyReady = listQuery.isSuccess || listQuery.isError;

  useSetAppHeader({
    meta: "Payoff progress, balance trends, and loan metrics for the selected range.",
  });

  if (!workspaceReady && !atfQuery.data && !atfQuery.error) {
    return <FeatureInsightsPageSkeleton showUrgencyStrip />;
  }

  return (
    <div className={cn(SHELL_FULL_SPAN, SHELL_DASHBOARD_STACK)}>
      <InsightsDateRangeFiltersBar
        value={{ fromDate: draft.from, toDate: draft.to }}
        onChange={(next) => setDraft({ from: next.fromDate, to: next.toDate })}
        onApply={handleApply}
        onReset={handleReset}
        applying={isFilterPending}
        dirty={dirty}
      />

      <AnalyticsPeriodChip
        fromDate={applied.from}
        toDate={applied.to}
        dirty={dirty}
      />

      {urgencyReady ? (
        <LoansInsightsUrgencyStrip
          overdue={urgency.overdue}
          dueSoon={urgency.dueSoon}
        />
      ) : workspaceReady ? (
        <LoansInsightsUrgencyStripSkeleton />
      ) : null}

      {atfQuery.isError ? (
        <MoneyQueryErrorAlert
          title="Couldn’t load insights"
          error={atfQuery.error}
          onRetry={() => void atfQuery.refetch()}
        />
      ) : null}

      {atfQuery.isLoading && !atf ? (
        <FeatureStatementSummarySkeleton showCaption />
      ) : null}
      {atf && !empty ? (
        <section aria-label="Summary metrics">
          <LoansInsightsStats
            atf={atf}
            currency={currency}
            showPeriodCaption={false}
            variant="page"
          />
        </section>
      ) : null}

      {atfQuery.isLoading && !atf ? (
        <MoneyAnalyticsChartsSkeleton heroVariant="duo" />
      ) : null}

      {empty ? (
        <AnalyticsEmptyState
          icon="loan"
          accentChartIndex={6}
          title="No active loans yet"
          description="Create a loan to track payments, due dates, and payoff progress in one place."
          primaryAction={{ href: "/loans/new", label: "Create your first loan" }}
        />
      ) : null}

      {atf && !empty ? (
        <section aria-label="Insights dashboard" className={ANALYTICS_GRID_CLASS}>
          <div className={ANALYTICS_HERO_ROW_GRID}>
            <LoansRemainingByLoanCard
              ready
              slices={atf.remainingByLoan}
              currency={currency}
              onDrilldown={setChartDrilldown}
              className={ANALYTICS_HERO_SPEND_CLASS}
              heightClass={cn(CHART_CARD_HEIGHT_TALL, CHART_CARD_HEIGHT_FILL)}
            />
            <LoansPaidPrincipalInterestCard
              ready
              principalMinor={atf.paidPrincipalMinor}
              interestMinor={atf.paidInterestMinor}
              formatValue={formatY}
              periodFrom={atf.range.from}
              periodTo={atf.range.to}
              onDrilldown={setChartDrilldown}
              className={cn(ANALYTICS_HERO_SIDE_CLASS, "lg:row-start-1")}
            />
          </div>

          {!moreInsights ? (
            <div className="col-span-2 grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-3 md:col-span-6 lg:col-span-12">
              {(
                [
                  {
                    title: "Combined payoff progress",
                    hint: "Scheduled, paid, and projected principal across all loans",
                  },
                  {
                    title: "Collateral LTV",
                    hint: "Loan-to-value on loans with collateral",
                  },
                  {
                    title: "Per-loan payoff",
                    hint: "Progress bars for each active loan",
                  },
                ] as const
              ).map(({ title, hint }) => (
                <button
                  key={title}
                  type="button"
                  onClick={() => setMoreInsights(true)}
                  className="rounded-[var(--radius-md)] border border-border bg-surface px-4 py-3 text-left transition-colors duration-200 hover:bg-muted-surface fx-press"
                >
                  <span className="block text-sm font-medium text-foreground">
                    {title}
                  </span>
                  <span className="mt-1 block text-sm text-muted">{hint}</span>
                </button>
              ))}
            </div>
          ) : (
            <LoansMoreInsights
              more={moreQuery.data}
              moreReady={moreQuery.isSuccess}
              moreError={moreQuery.error}
              onRetryMore={() => void moreQuery.refetch()}
              currency={currency}
              rangeFrom={applied.from}
              rangeTo={applied.to}
              onDrilldown={setChartDrilldown}
            />
          )}
        </section>
      ) : null}

      <LoansChartDrilldownModal
        open={Boolean(chartDrilldown)}
        onClose={() => setChartDrilldown(null)}
        drill={chartDrilldown}
      />
    </div>
  );
}

function LoansMoreInsights({
  more,
  moreReady,
  moreError,
  onRetryMore,
  currency,
  rangeFrom,
  rangeTo,
  onDrilldown,
}: {
  more: LoansInsightsMore | undefined;
  moreReady: boolean;
  moreError: Error | null;
  onRetryMore: () => void;
  currency: string;
  rangeFrom: string;
  rangeTo: string;
  onDrilldown: (payload: LoansChartDrilldownPayload) => void;
}) {
  const { ref: chartRef, isInView: chartInView } = useInViewOnce();
  const { resolved, style } = useTheme();
  const formatY = (minor: number) => formatCompactMinor(minor, currency);
  const [hiddenSeries, setHiddenSeries] = useState(
    () => new Set<LoanProgressSeriesKey>(),
  );
  const colors = loanProgressSeriesColors(resolved, style);
  const lastPoint = more?.combinedChart[more.combinedChart.length - 1];
  const legendItems = useMemo(
    () =>
      (
        [
          { key: "actual" as const, label: "Paid" },
          { key: "scheduled" as const, label: "Scheduled" },
          { key: "projected" as const, label: "Projected" },
        ] as const
      ).map(({ key, label }) => ({
        key,
        label,
        color: colors[key],
        valueText: formatCompactMinor(
          lastPoint
            ? key === "actual"
              ? lastPoint.actualCumulativeMinor
              : key === "scheduled"
                ? lastPoint.scheduledCumulativeMinor
                : lastPoint.projectedCumulativeMinor
            : 0,
          currency,
        ),
      })),
    [colors, lastPoint, currency],
  );

  return (
    <>
      {moreError ? (
        <div className="col-span-2 md:col-span-6 lg:col-span-12">
          <MoneyQueryErrorAlert
            title="Couldn’t load extra insights"
            error={moreError}
            onRetry={onRetryMore}
          />
        </div>
      ) : null}

      <section
        ref={chartRef}
        className={`col-span-2 w-full min-w-0 rounded-[var(--radius-md)] border border-border bg-surface p-4 md:col-span-6 lg:col-span-12 ${CHART_CARD_LAYOUT} ${CHART_CARD_HEIGHT_TALL}`}
      >
        <h2 className="mb-2 font-display text-lg font-medium">
          Combined payoff progress
        </h2>
        <p className="mb-2 text-xs text-muted">
          Scheduled, paid, and projected principal across all loans.
        </p>
        <AnalyticsChartContainer
          legendLayout="compact"
          legend={
            moreReady && more && more.combinedChart.length > 0 ? (
              <ChartLegendList
                items={legendItems}
                hiddenKeys={hiddenSeries}
                onToggle={(key) =>
                  setHiddenSeries((s) =>
                    toggleSetKey(s, key as LoanProgressSeriesKey),
                  )
                }
                showValues={false}
              />
            ) : undefined
          }
        >
          {!chartInView || !moreReady || !more ? (
            <DeferredChartLoading ariaLabel="Loading combined payoff chart" />
          ) : more.combinedChart.length > 0 ? (
            <LoanProgressChart
              data={more.combinedChart}
              formatY={formatY}
              hiddenSeries={hiddenSeries}
              onItemClick={() => {
                onDrilldown(
                  loansDrilldownForPaidInRange({
                    from: rangeFrom,
                    to: rangeTo,
                    title: "Paid installments in range",
                  }),
                );
              }}
            />
          ) : (
            <AnalyticsEmptyState
              title="No schedule to chart"
              description="Loans with an amortization schedule will appear here."
              minHeightClass="min-h-0"
              className={CHART_SLOT_CLASS}
              icon="loan"
              accentChartIndex={6}
            />
          )}
        </AnalyticsChartContainer>
      </section>

      <div className="col-span-2 grid divide-y divide-border/70 overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface md:col-span-6 md:grid-cols-2 md:divide-x md:divide-y-0 lg:col-span-12">
        <div className="px-4 py-3.5">
          <p className="text-sm font-medium text-muted">Interest still scheduled</p>
          <p
            title={more ? formatMinor(more.remainingInterestMinor, currency) : undefined}
            className="mt-1.5 font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl"
          >
            {more ? (
              <AnimatedNumber
                value={more.remainingInterestMinor}
                format={(n) => formatCompactMinor(Math.round(n), currency)}
              />
            ) : (
              "—"
            )}
          </p>
        </div>
        {more?.ltvPct != null ? (
          <div className="px-4 py-3.5">
            <p className="flex items-center gap-1 text-sm font-medium text-muted">
              Collateral LTV
              <AboutDisclosure label="About LTV">
                Remaining balances divided by collateral on loans that have a
                collateral value.
              </AboutDisclosure>
            </p>
            <p className="mt-1.5 font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
              {more.ltvPct.toFixed(1)}%
            </p>
          </div>
        ) : (
          <div className="px-4 py-3.5">
            <p className="text-sm font-medium text-muted">Collateral LTV</p>
            <p className="mt-1.5 text-sm text-muted">
              Add collateral on a loan to see loan-to-value.
            </p>
          </div>
        )}
      </div>

      <section className="col-span-2 min-w-0 space-y-3 md:col-span-6 lg:col-span-12">
        <h2 className="font-display text-lg font-medium">Payoff progress</h2>
        {!moreReady ? (
          <DeferredChartLoading ariaLabel="Loading loan progress" />
        ) : more && more.progress.length > 0 ? (
          <ul className="space-y-3">
            {more.progress.map((loan) => (
              <li key={loan.id}>
                <Link href={`/loans/${loan.id}`} className="fx-press block">
                  <div className="mb-1 flex justify-between gap-2 text-sm">
                    <span className="font-medium">{loan.name}</span>
                    <span className="tabular-nums text-muted">
                      {loan.percentComplete.toFixed(1)}% ·{" "}
                      {formatCompactMinor(loan.remainingMinor, currency)}
                    </span>
                  </div>
                  <div
                    className="h-2 overflow-hidden rounded-[var(--radius-sm)] bg-[color-mix(in_oklab,var(--foreground)_10%,transparent)]"
                    role="progressbar"
                    aria-valuenow={loan.percentComplete}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${loan.name} payoff progress`}
                  >
                    <div
                      className="h-full rounded-[var(--radius-sm)] bg-accent transition-[width] duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(0, loan.percentComplete))}%`,
                      }}
                    />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No active loans to show.</p>
        )}
      </section>
    </>
  );
}

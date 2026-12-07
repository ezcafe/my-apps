import { MONEY_FILTER_TRIGGER_LAYOUT } from "@/components/money-widget-filters-button";
import { MONEY_RECORD_HEADER, MONEY_RECORD_ROW, MONEY_RECORD_SURFACE } from "@/lib/money-record-styles";
import {
  CHART_CARD_HEIGHT_HALF,
  CHART_CARD_HEIGHT_TALL,
  CHART_CARD_HEIGHT_FILL,
  CHART_CARD_LAYOUT,
  ANALYTICS_HERO_ROW_GRID,
  ANALYTICS_HERO_SPEND_CLASS,
  ANALYTICS_HERO_SPEND_FULL_CLASS,
  ANALYTICS_HERO_SPEND_ONLY_GRID,
  ANALYTICS_HERO_SIDE_CLASS,
  ANALYTICS_MORE_FLOW_ROW_GRID,
  ANALYTICS_MORE_FLOW_PRIMARY_CLASS,
  ANALYTICS_MORE_FLOW_SIDE_CLASS,
} from "@/components/analytics-chart-layout";
import { MoneyFilterToolbar } from "@/components/money-page-header";
import { SHELL_DASHBOARD_STACK, SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/cn";

/** Desktop filter triggers: Ledger · Direction · Accounts · Categories · More. */
const FILTER_TRIGGER_COUNT = 5;
/** Investments / Loans Insights: Date · Apply · Reset. */
const FEATURE_INSIGHTS_FILTER_TRIGGER_COUNT = 1;
export { FILTER_TRIGGER_COUNT, FEATURE_INSIGHTS_FILTER_TRIGGER_COUNT };

export function AnalyticsPeriodChipSkeleton({
  dirty = false,
}: {
  dirty?: boolean;
} = {}) {
  return (
    <div className="space-y-1" aria-hidden>
      <Skeleton className="h-5 w-40 max-w-full rounded-[var(--radius-sm)]" />
      {dirty ? (
        <Skeleton className="h-5 w-28 rounded-[var(--radius-sm)]" />
      ) : null}
    </div>
  );
}

export function StatusStripSkeleton({ className }: { className?: string } = {}) {
  return (
    <Skeleton
      className={cn("h-4 w-56 max-w-full rounded-[var(--radius-sm)]", className)}
      aria-hidden
    />
  );
}
const TABLE_LOADING_ROWS = 6;
const MOBILE_CARD_COUNT = 4;

const LEGEND_GRID_SKELETON =
  "grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto] gap-2 md:grid-rows-1 md:[grid-template-columns:minmax(0,20%)_minmax(0,80%)] md:gap-3";

export function MoneyAnalyticsFiltersBarSkeleton({
  triggerCount = FILTER_TRIGGER_COUNT,
}: {
  triggerCount?: number;
} = {}) {
  return (
    <section className="@container" aria-hidden>
      <div className="flex flex-wrap items-center gap-2 @md:hidden">
        <Skeleton className="h-9 w-36 rounded-[var(--radius-sm)]" />
      </div>

      <MoneyFilterToolbar className="hidden @md:flex">
        {Array.from({ length: triggerCount }, (_, index) => (
          <Skeleton
            key={`analytics-filter-trigger-${index}`}
            className="h-8 w-24 shrink-0 rounded-[var(--radius-sm)]"
          />
        ))}
        <div className="flex shrink-0 items-center gap-2">
          <Skeleton className="h-9 w-16 rounded-[var(--radius-sm)]" />
          <Skeleton className="h-9 w-16 rounded-[var(--radius-sm)]" />
          <Skeleton className="h-9 w-16 rounded-[var(--radius-sm)]" />
        </div>
      </MoneyFilterToolbar>
    </section>
  );
}

const ANALYTICS_INNER_GRID =
  "grid grid-cols-2 gap-2 md:grid-cols-6 md:gap-3 lg:grid-cols-12 lg:gap-3";

/** Chart grid inside a Money dashboard stack (parent already full-span). */
export const ANALYTICS_GRID_CLASS = ANALYTICS_INNER_GRID;

export function AnalyticsStatsSkeleton({
  showPeriodLine = true,
  cardCount = 4,
  showSavings = true,
}: {
  /** When false, period is shown via AnalyticsPeriodChipSkeleton elsewhere. */
  showPeriodLine?: boolean;
  /** KPI card placeholders (details-off money surfaces use 3 = no savings). */
  cardCount?: number;
  /** When false, omit the savings slot (same as cardCount 3 on money defaults). */
  showSavings?: boolean;
} = {}) {
  const slots = showSavings ? cardCount : Math.min(cardCount, 3);
  return (
    <div
      className="col-span-2 grid gap-3 md:col-span-6 lg:col-span-12 fx-fade-in"
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading summary totals"
    >
      {showPeriodLine ? (
        <Skeleton className="h-4 w-52 max-w-full rounded-[var(--radius-sm)]" />
      ) : null}
      <div
        className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] divide-y divide-border/70 overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface sm:divide-x sm:divide-y-0"
        aria-hidden
      >
        {Array.from({ length: slots }, (_, index) => (
          <div key={`analytics-stat-${index}`} className="px-4 py-3.5">
            <Skeleton className="h-4 w-20 rounded-[var(--radius-sm)]" />
            <Skeleton className="mt-1.5 h-8 w-32 max-w-full rounded-[var(--radius-sm)] sm:h-9" />
          </div>
        ))}
      </div>
    </div>
  );
}

function AnalyticsChartCardSkeleton({
  className,
  heightClass,
  titleWidthClass,
  descriptionWidthClass,
  showLegend = false,
}: {
  className?: string;
  heightClass: string;
  titleWidthClass: string;
  descriptionWidthClass: string;
  showLegend?: boolean;
}) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-[var(--radius-md)] border border-border bg-surface p-4",
        CHART_CARD_LAYOUT,
        heightClass,
        className,
      )}
    >
      <Skeleton className={cn("mb-2 h-6 rounded-[var(--radius-sm)]", titleWidthClass)} />
      <Skeleton
        className={cn("mb-2 h-5 rounded-[var(--radius-sm)]", descriptionWidthClass)}
      />
      <div className={showLegend ? LEGEND_GRID_SKELETON : "min-h-0 flex-1"}>
        {showLegend ? (
          <Skeleton className="order-2 h-12 w-full rounded-[var(--radius-sm)] md:order-1 md:h-full md:min-h-0" />
        ) : null}
        <Skeleton
          className={cn(
            "h-full min-h-0 w-full rounded-[var(--radius-sm)]",
            showLegend && "order-1 md:order-2",
          )}
        />
      </div>
    </div>
  );
}

/** Teaser cards that expand into deeper insights charts. */
function AnalyticsMoreInsightsTeasersSkeleton() {
  return (
    <div className="col-span-2 grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-3 md:col-span-6 lg:col-span-12">
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={`insights-teaser-${index}`}
          className="rounded-[var(--radius-md)] border border-border bg-surface px-4 py-3"
          aria-hidden
        >
          <Skeleton className="h-4 w-32 max-w-full rounded-[var(--radius-sm)]" />
          <Skeleton className="mt-1 h-4 w-full max-w-[14rem] rounded-[var(--radius-sm)]" />
        </div>
      ))}
    </div>
  );
}

export type AnalyticsHeroVariant = "triad" | "duo" | "spend-only";

/** Default Insights body: primary chart row + teaser cards. */
function AnalyticsCollapsedGridContent({
  heroVariant = "triad",
}: {
  heroVariant?: AnalyticsHeroVariant;
} = {}) {
  if (heroVariant === "spend-only") {
    return (
      <>
        <div className={ANALYTICS_HERO_SPEND_ONLY_GRID}>
          <AnalyticsChartCardSkeleton
            className={ANALYTICS_HERO_SPEND_FULL_CLASS}
            heightClass={CHART_CARD_HEIGHT_FILL}
            titleWidthClass="w-40"
            descriptionWidthClass="w-56 max-w-full"
            showLegend
          />
        </div>
        <AnalyticsMoreInsightsTeasersSkeleton />
      </>
    );
  }

  return (
    <>
      <div className={ANALYTICS_HERO_ROW_GRID}>
        <AnalyticsChartCardSkeleton
          className={ANALYTICS_HERO_SPEND_CLASS}
          heightClass={cn(CHART_CARD_HEIGHT_TALL, CHART_CARD_HEIGHT_FILL)}
          titleWidthClass="w-40"
          descriptionWidthClass="w-56 max-w-full"
          showLegend
        />
        <AnalyticsChartCardSkeleton
          className={cn(ANALYTICS_HERO_SIDE_CLASS, "lg:row-start-1")}
          heightClass={CHART_CARD_HEIGHT_HALF}
          titleWidthClass="w-40"
          descriptionWidthClass="w-44"
        />
        {heroVariant === "triad" ? (
          <AnalyticsChartCardSkeleton
            className={cn(ANALYTICS_HERO_SIDE_CLASS, "lg:row-start-2")}
            heightClass={CHART_CARD_HEIGHT_HALF}
            titleWidthClass="w-48"
            descriptionWidthClass="w-72 max-w-full"
            showLegend
          />
        ) : null}
      </div>

      <AnalyticsMoreInsightsTeasersSkeleton />
    </>
  );
}

/** Expanded Insights charts (after “More insights”). */
function AnalyticsExpandedGridContent() {
  return (
    <>
      <div className={ANALYTICS_MORE_FLOW_ROW_GRID}>
        <AnalyticsChartCardSkeleton
          className={ANALYTICS_MORE_FLOW_PRIMARY_CLASS}
          heightClass={cn(CHART_CARD_HEIGHT_TALL, CHART_CARD_HEIGHT_FILL)}
          titleWidthClass="w-full max-w-[28rem]"
          descriptionWidthClass="w-full max-w-[36rem]"
        />
        <AnalyticsChartCardSkeleton
          className={ANALYTICS_MORE_FLOW_SIDE_CLASS}
          heightClass={cn(CHART_CARD_HEIGHT_TALL, CHART_CARD_HEIGHT_FILL)}
          titleWidthClass="w-36"
          descriptionWidthClass="w-56 max-w-full"
        />
      </div>

      <div className="col-span-2 grid min-w-0 grid-cols-1 gap-2 md:col-span-6 md:gap-3 lg:col-span-12 lg:grid-cols-3 lg:gap-3">
        <AnalyticsChartCardSkeleton
          heightClass={CHART_CARD_HEIGHT_HALF}
          titleWidthClass="w-36"
          descriptionWidthClass="w-40"
          showLegend
        />
        <AnalyticsChartCardSkeleton
          heightClass={CHART_CARD_HEIGHT_HALF}
          titleWidthClass="w-36"
          descriptionWidthClass="w-44"
          showLegend
        />
        <AnalyticsChartCardSkeleton
          heightClass={CHART_CARD_HEIGHT_HALF}
          titleWidthClass="w-44"
          descriptionWidthClass="w-52 max-w-full"
          showLegend
        />
        <AnalyticsChartCardSkeleton
          heightClass={CHART_CARD_HEIGHT_HALF}
          titleWidthClass="w-40"
          descriptionWidthClass="w-44"
          showLegend
        />
        <AnalyticsChartCardSkeleton
          heightClass={CHART_CARD_HEIGHT_HALF}
          titleWidthClass="w-28"
          descriptionWidthClass="w-36"
          showLegend
        />
        <AnalyticsChartCardSkeleton
          heightClass={CHART_CARD_HEIGHT_HALF}
          titleWidthClass="w-36"
          descriptionWidthClass="w-52 max-w-full"
        />
      </div>
    </>
  );
}

export function MoneyLedgerMobileCardsSkeleton({
  selectable = false,
  count = MOBILE_CARD_COUNT,
}: {
  selectable?: boolean;
  count?: number;
}) {
  return (
    <div className="space-y-2">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={`ledger-mobile-card-${index}`}
          className="flex min-h-12 items-start gap-3 rounded-[var(--radius-sm)] border border-border bg-surface px-4 py-3"
        >
          {selectable ? (
            <Skeleton className="mt-0.5 size-4 shrink-0 rounded-[var(--radius-sm)]" />
          ) : null}
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <Skeleton className="h-5 w-24 rounded-[var(--radius-sm)]" />
                <Skeleton className="mt-1 h-4 w-32 max-w-full rounded-[var(--radius-sm)]" />
              </div>
              <Skeleton className="h-4 w-16 shrink-0 rounded-[var(--radius-sm)]" />
            </div>
            <Skeleton className="mt-2 h-4 w-28 rounded-[var(--radius-sm)]" />
            <Skeleton className="mt-1 h-4 w-40 max-w-full rounded-[var(--radius-sm)]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MoneyAnalyticsTransactionsTableSkeleton({
  selectable = false,
}: {
  /** Standalone ledger tables include a leading checkbox column + actions. */
  selectable?: boolean;
}) {
  const colCount = selectable ? 7 : 5;

  return (
    <section
      className="@container w-full min-w-0"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading transactions"
    >
      <Skeleton className="mb-3 h-6 w-32 rounded-[var(--radius-sm)]" />
      <Skeleton className="mb-3 h-4 w-80 max-w-full rounded-[var(--radius-sm)]" />
      <div className="hidden @md:block">
        <Table>
          <TableHeader>
            <TableRow>
              {Array.from({ length: colCount }, (_, index) => (
                <TableHead key={`analytics-table-head-${index}`}>
                  <Skeleton className="h-4 w-full rounded-[var(--radius-sm)]" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: TABLE_LOADING_ROWS }, (_, rowIndex) => (
              <TableRow key={`analytics-table-row-${rowIndex}`}>
                {Array.from({ length: colCount }, (_, colIndex) => (
                  <TableCell
                    key={`analytics-table-row-${rowIndex}-col-${colIndex}`}
                  >
                    <Skeleton className="h-4 w-full rounded-[var(--radius-sm)]" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="@md:hidden">
        <MoneyLedgerMobileCardsSkeleton selectable={selectable} />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <Skeleton className="h-4 w-44 rounded-[var(--radius-sm)]" />
        <div className="flex gap-2">
          <Skeleton className="h-12 w-24 rounded-[var(--radius-md)]" />
          <Skeleton className="h-12 w-16 rounded-[var(--radius-md)]" />
        </div>
      </div>
    </section>
  );
}

export function MoneyAnalyticsPageSkeleton({
  showFilters = false,
}: {
  /** Details-off default: no filter bar (matches live `/money/insights`). */
  showFilters?: boolean;
} = {}) {
  return (
    <div
      className={cn(SHELL_FULL_SPAN, SHELL_DASHBOARD_STACK)}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading analytics page"
    >
      <AnalyticsPeriodChipSkeleton />
      {showFilters ? <MoneyAnalyticsFiltersBarSkeleton /> : null}
      <div className="space-y-4">
        <div className="space-y-4 rounded-[var(--radius-md)] border border-border bg-surface p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-28 rounded-[var(--radius-sm)]" />
              <Skeleton className="h-9 w-36 rounded-[var(--radius-sm)]" />
              <Skeleton className="h-3.5 w-24 rounded-[var(--radius-sm)]" />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Skeleton className="h-8 w-14 rounded-[var(--radius-sm)]" />
              <Skeleton className="h-8 w-14 rounded-[var(--radius-sm)]" />
              <Skeleton className="h-8 w-32 rounded-[var(--radius-sm)]" />
            </div>
          </div>
          <Skeleton className="h-56 w-full rounded-[var(--radius-sm)]" />
        </div>
        <div
          className="grid gap-3"
          style={{
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
          }}
        >
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="space-y-2 rounded-[var(--radius-md)] border border-border bg-surface p-4"
            >
              <Skeleton className="h-3.5 w-28 rounded-[var(--radius-sm)]" />
              <Skeleton className="h-7 w-20 rounded-[var(--radius-sm)]" />
              <Skeleton className="h-3.5 w-40 rounded-[var(--radius-sm)]" />
            </div>
          ))}
        </div>
        <div className="flex justify-center pt-1">
          <Skeleton className="h-8 w-36 rounded-[var(--radius-sm)]" />
        </div>
      </div>
    </div>
  );
}

/** Insights with date-range filter chrome (investments / loans). */
export function FeatureInsightsPageSkeleton({
  showUrgencyStrip = false,
  heroVariant = "duo",
}: {
  /** Loans Insights: reserve space for overdue / due-this-week strip before KPIs. */
  showUrgencyStrip?: boolean;
  /** Adapted duo ATF for feature Insights; money triad stays on MoneyAnalyticsPageSkeleton. */
  heroVariant?: AnalyticsHeroVariant;
} = {}) {
  return (
    <div
      className={cn(SHELL_FULL_SPAN, SHELL_DASHBOARD_STACK)}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading insights"
    >
      <MoneyAnalyticsFiltersBarSkeleton
        triggerCount={FEATURE_INSIGHTS_FILTER_TRIGGER_COUNT}
      />
      <AnalyticsPeriodChipSkeleton />
      {showUrgencyStrip ? (
        <div
          aria-hidden
          data-testid="loans-insights-urgency-skeleton"
          className="flex flex-wrap items-baseline gap-x-5 gap-y-3 rounded-[var(--radius-md)] border border-border bg-surface px-3.5 py-3"
        >
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-14 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-5 w-10 rounded-[var(--radius-sm)]" />
          </div>
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-20 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-5 w-8 rounded-[var(--radius-sm)]" />
          </div>
          <Skeleton className="ms-auto h-4 w-20 rounded-[var(--radius-sm)]" />
        </div>
      ) : null}
      <section aria-label="Summary metrics">
        <AnalyticsStatsSkeleton showPeriodLine={false} />
      </section>
      <MoneyAnalyticsChartsSkeleton heroVariant={heroVariant} />
    </div>
  );
}

/** Hairline summary strip skeleton matching 2036 ledger summary strip. */
export function MoneyHairlineSummaryStripSkeleton({
  slots = 3,
}: {
  slots?: number;
} = {}) {
  return (
    <div
      className={MONEY_COMPACT_SUMMARY_GRID}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading summary totals"
    >
      {Array.from({ length: slots }, (_, index) => (
        <div key={`summary-strip-${index}`} className={MONEY_COMPACT_SUMMARY_CELL} aria-hidden>
          <Skeleton className="h-5 w-20 rounded-[var(--radius-sm)]" />
          <Skeleton className="mt-1 h-7 w-28 max-w-full rounded-[var(--radius-sm)]" />
        </div>
      ))}
    </div>
  );
}

/** Stream skeleton matching MoneyTransactionStream (2036 hairline stream). */
export function MoneyTransactionStreamSkeleton({
  compact = false,
  showFilters = !compact,
  showScopeCaption = false,
}: {
  compact?: boolean;
  showFilters?: boolean;
  showScopeCaption?: boolean;
} = {}) {
  return (
    <div
      className="grid min-w-0 grid-cols-1 gap-6"
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading transactions"
    >
      {showFilters ? (
        <div className="space-y-3" aria-hidden>
          <div className="flex flex-wrap items-center gap-2">
            <MoneyWidgetFiltersButtonSkeleton />
          </div>
          {showScopeCaption ? <AnalyticsPeriodChipSkeleton /> : null}
        </div>
      ) : null}
      <div
        className="grid min-w-0 grid-cols-1 gap-6"
        aria-hidden
      >
        {[0, 1].map((g) => (
          <div key={g} className={MONEY_RECORD_SURFACE}>
            <div className={cn(MONEY_RECORD_HEADER, "flex items-center justify-between")}>
              <Skeleton className="h-4 w-16 shrink-0 rounded-[var(--radius-sm)]" />
              <Skeleton className="h-4 w-20 rounded-[var(--radius-sm)]" />
            </div>
            {[0, 1, 2].map((r) => (
              <div
                key={r}
                className={cn(MONEY_RECORD_ROW, "flex min-w-0 items-center justify-between gap-3")}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Skeleton className="h-2.5 w-2.5 shrink-0 rounded-full" />
                  <Skeleton className="h-4 w-36 min-w-0 rounded-[var(--radius-sm)]" />
                  <Skeleton className="hidden h-5 w-20 rounded-[var(--radius-sm)] sm:block" />
                </div>
                <Skeleton className="h-4 w-16 shrink-0 rounded-[var(--radius-sm)]" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Filters + optional stats/chart + stream as shell siblings (ledger routes). */
export function MoneyLedgerPageSkeleton({
  showChart = true,
  section = false,
  showSummaryStats = false,
  showFilters = false,
}: {
  showChart?: boolean;
  section?: boolean;
  showSummaryStats?: boolean;
  /** Details-off default: no filter bar (matches live `/money` hide list). */
  showFilters?: boolean;
} = {}) {
  return (
    <div
      className={cn(!section && SHELL_FULL_SPAN, SHELL_DASHBOARD_STACK)}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading ledger page"
    >
      {section ? <AnalyticsPeriodChipSkeleton /> : <MoneyLedgerFilterSkeleton />}
      {showFilters ? <MoneyAnalyticsFiltersBarSkeleton /> : null}
      {showSummaryStats ? <MoneyHairlineSummaryStripSkeleton /> : null}
      {showChart ? <MoneyLedgerTrendSkeleton /> : null}
      <MoneyTransactionStreamSkeleton compact={section} showFilters={false} />
    </div>
  );
}

export function MoneyLedgerTrendSkeleton() {
  return (
    <AnalyticsChartCardSkeleton
      className="w-full"
      heightClass={CHART_CARD_HEIGHT_TALL}
      titleWidthClass="w-44"
      descriptionWidthClass="w-64 max-w-full"
      showLegend
    />
  );
}

/** Insights chart grid while summary/workspace resolve (collapsed default). */
export function MoneyAnalyticsChartsSkeleton({
  expanded = false,
  heroVariant = "triad",
}: {
  expanded?: boolean;
  heroVariant?: AnalyticsHeroVariant;
} = {}) {
  return (
    <div
      className={ANALYTICS_INNER_GRID}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading analytics charts"
    >
      {expanded ? (
        <>
          <AnalyticsCollapsedGridContent heroVariant={heroVariant} />
          <AnalyticsExpandedGridContent />
        </>
      ) : (
        <AnalyticsCollapsedGridContent heroVariant={heroVariant} />
      )}
    </div>
  );
}

/** Centered 2036 command-center skeleton matching `MoneyCommandCenter`. */
export function MoneyCommandCenterSkeleton() {
  return (
    <div
      className={cn(SHELL_FULL_SPAN, SHELL_DASHBOARD_STACK)}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading Money command center"
    >
      <div className="money-foldable-safe mx-auto flex w-full max-w-4xl @container flex-col gap-6">
        <div
          className="rounded-[var(--radius-md)] border border-border bg-surface p-[clamp(0.75rem,2.5cqi,1.25rem)]"
          aria-hidden
        >
          <div className="flex h-12 min-w-0 items-center gap-2 rounded-[var(--radius-md)] border border-border bg-background px-1.5">
            <Skeleton className="ml-2.5 h-5 flex-1 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-6 w-20 shrink-0 rounded-[var(--radius-sm)]" />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Skeleton className="h-9 w-32 rounded-[var(--radius-sm)] [@media(pointer:coarse)]:h-11" />
            <Skeleton className="h-9 w-24 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-9 w-24 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-9 w-28 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-9 w-24 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-9 w-24 rounded-[var(--radius-sm)]" />
          </div>
          <Skeleton className="mt-2 h-5 w-32 rounded-[var(--radius-sm)]" />
        </div>
        <MoneyLedgerFilterSkeleton />
        <MoneyHairlineSummaryStripSkeleton slots={3} />
        <Skeleton className="h-6 w-44 rounded-[var(--radius-sm)]" />
        <MoneyTransactionStreamSkeleton compact />
        <Skeleton className="h-5 w-40 rounded-[var(--radius-sm)]" />
      </div>
    </div>
  );
}

export function MoneyQuickAddSkeleton({
  showInput = false,
  editing = false,
  showDelete = false,
}: {
  showInput?: boolean;
  editing?: boolean;
  showDelete?: boolean;
}) {
  return (
    <div className="grid min-w-0 gap-6" role="status" aria-busy="true" aria-label="Loading transaction">
      <div className="space-y-4 rounded-[var(--radius-md)] border border-border bg-surface p-5">
        {showInput ? <Skeleton className="h-7 w-full rounded-[var(--radius-sm)]" /> : null}
        <div className="flex flex-wrap gap-2">
          {["w-20", "w-24", "w-24", "w-24", "w-24", "w-16"].map((width, index) => (
            <Skeleton key={index} className={cn("h-8 rounded-[var(--radius-sm)]", width)} />
          ))}
        </div>
        <Skeleton className="h-8 w-full rounded-[var(--radius-sm)]" />
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-[3.125rem] w-full rounded-[var(--radius-md)]" />
        </div>
      </div>
      {editing ? (
        <div className="flex flex-wrap items-center gap-3">
          {showDelete ? (
            <Skeleton className="h-[2.375rem] w-[4.5rem] rounded-[var(--radius-md)]" />
          ) : null}
          <Skeleton className="h-[2.375rem] w-20 rounded-[var(--radius-md)]" />
        </div>
      ) : null}
    </div>
  );
}

export function MoneyLedgerFilterSkeleton() {
  return (
    <div className="grid gap-3" aria-hidden>
      <MoneyWidgetFiltersButtonSkeleton />
      <AnalyticsPeriodChipSkeleton />
    </div>
  );
}

export function MoneyWidgetFiltersButtonSkeleton() {
  return (
    <div className={cn("flex items-center gap-2 rounded-[var(--radius-md)] border border-border bg-secondary", MONEY_FILTER_TRIGGER_LAYOUT)}>
      <Skeleton className="h-6 w-[7.75rem] rounded-[var(--radius-sm)]" />
      <Skeleton className="size-4 rounded-[var(--radius-sm)]" />
    </div>
  );
}

export const MONEY_COMPACT_SUMMARY_GRID = "grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-px overflow-hidden rounded-[var(--radius-md)] border border-border bg-border";

export const MONEY_COMPACT_SUMMARY_CELL = "min-w-0 bg-surface px-4 py-3";

export function MoneyReportActualsSkeleton() {
  return (
    <>
      <AnalyticsPeriodChipSkeleton />
      <div className={MONEY_COMPACT_SUMMARY_GRID} role="status" aria-label="Loading actual cash flow">
        {[0, 1, 2].map((i) => (
          <div key={i} className={MONEY_COMPACT_SUMMARY_CELL} aria-hidden>
            <Skeleton className="h-5 w-20 rounded-[var(--radius-sm)]" />
            <Skeleton className="mt-1 h-7 w-28 max-w-full rounded-[var(--radius-sm)]" />
          </div>
        ))}
      </div>
    </>
  );
}

export function MoneyWidgetReportsSkeleton() {
  return (
    <div className="grid gap-6" role="status" aria-busy="true" aria-label="Loading reports">
      <MoneyWidgetFiltersButtonSkeleton />
      <div className="grid gap-3">
        <MoneyReportActualsSkeleton />
      </div>
      <div className="overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted-surface px-4 py-3">
          <div className="space-y-1">
            <Skeleton className="h-5 w-36 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-10 w-[26rem] max-w-full rounded-[var(--radius-sm)]" />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Skeleton className="h-9 w-20 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-9 w-16 rounded-[var(--radius-sm)]" />
          </div>
        </div>
        <div className="h-[22rem] p-4">
          <Skeleton className="h-full w-full rounded-[var(--radius-sm)]" />
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-border px-4 py-3">
          <Skeleton className="h-5 w-28 rounded-[var(--radius-sm)]" />
          <Skeleton className="h-5 w-36 rounded-[var(--radius-sm)]" />
        </div>
      </div>
      <MoneyWidgetReportChartSkeleton />
      <MoneyWidgetReportChartSkeleton />
      <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,24rem),1fr))] gap-6">
        <MoneyWidgetReportChartSkeleton />
        <MoneyWidgetReportChartSkeleton />
      </div>
    </div>
  );
}

export function MoneyWidgetReportChartSkeleton() {
  return (
    <div className="flex h-[28rem] flex-col overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface">
      <div className="border-b border-border bg-muted-surface px-4 py-2">
        <Skeleton className="h-5 w-44 rounded-[var(--radius-sm)]" />
      </div>
      <div className="flex-1 p-4">
        <Skeleton className="h-full w-full rounded-[var(--radius-sm)]" />
      </div>
    </div>
  );
}

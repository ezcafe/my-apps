"use client";

import { useQuery } from "@tanstack/react-query";
import type { AnalyticsStatCardId } from "@/components/analytics-stats";
import { MoneyHairlineSummaryStripSkeleton } from "@/components/money-analytics-skeleton";
import { cn } from "@/lib/cn";
import { formatCompactMinor, formatCompactPercent, formatMinor } from "@/lib/format-money";
import { moneyAnalyticsSummaryQueryOptions } from "@/lib/money-query-options";
import type { MoneyAnalyticsSummaryPayload } from "@/lib/money-services/analytics";

const DEFAULT_STRIP_ORDER: readonly AnalyticsStatCardId[] = [
  "expense",
  "net",
  "income",
];

export function moneySummaryAmountColors(netMinor: number) {
  return {
    income: "text-signal-surplus",
    expense: "text-signal-debt",
    net: netMinor >= 0 ? "text-signal-surplus" : "text-signal-debt",
  };
}

export function MoneyLedgerSummaryStats({
  filterQuery,
  workspaceId,
  currency,
  enabled,
  cardOrder = DEFAULT_STRIP_ORDER,
}: {
  filterQuery: string;
  workspaceId: string;
  currency: string;
  enabled: boolean;
  cardOrder?: readonly AnalyticsStatCardId[];
  showPeriodCaption?: boolean;
}) {
  const summaryQuery = useQuery({
    ...moneyAnalyticsSummaryQueryOptions(workspaceId, filterQuery),
    enabled: enabled && Boolean(workspaceId),
  });

  const summary = summaryQuery.data?.moneyAnalyticsSummary as
    | MoneyAnalyticsSummaryPayload
    | undefined;

  const visibleIds = cardOrder.filter((id) => id !== "savings").slice(0, 3);

  if (!summary) {
    return <MoneyHairlineSummaryStripSkeleton slots={visibleIds.length || 3} />;
  }

  const { stats } = summary;
  const amountColors = moneySummaryAmountColors(stats.netMinor);

  const cells: Record<
    AnalyticsStatCardId,
    { label: string; value: string; title: string; toneClass: string }
  > = {
    income: {
      label: "Income",
      value: formatCompactMinor(stats.incomeMinor, currency),
      title: formatMinor(stats.incomeMinor, currency),
      toneClass: amountColors.income,
    },
    expense: {
      label: "Expenses",
      value: formatCompactMinor(stats.expenseMinor, currency),
      title: formatMinor(stats.expenseMinor, currency),
      toneClass: amountColors.expense,
    },
    net: {
      label: "Net",
      value: formatCompactMinor(stats.netMinor, currency),
      title: formatMinor(stats.netMinor, currency),
      toneClass: amountColors.net,
    },
    savings: {
      label: "Savings rate",
      value:
        stats.savingsRatePct != null
          ? formatCompactPercent(stats.savingsRatePct)
          : "—",
      title:
        stats.savingsRatePct != null
          ? `${stats.savingsRatePct.toFixed(1)}%`
          : "No income in period",
      toneClass: "text-foreground",
    },
  };

  return (
    <div className="grid min-w-0 grid-cols-1 divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface sm:grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] sm:divide-x sm:divide-y-0">
      {visibleIds.map((id) => {
        const cell = cells[id];
        return (
          <div key={id} className="min-w-0 px-4 py-3">
            <p className="truncate text-sm font-medium text-muted">
              {cell.label}
            </p>
            <p
              title={cell.title}
              className={cn(
                "mt-1 truncate text-xl font-semibold tracking-tight tabular-nums",
                cell.toneClass,
              )}
            >
              {cell.value}
            </p>
          </div>
        );
      })}
    </div>
  );
}

"use client";

import { useQuery } from "@tanstack/react-query";
import type { AnalyticsStatCardId } from "@/components/analytics-stats";
import { MONEY_COMPACT_SUMMARY_CELL, MONEY_COMPACT_SUMMARY_GRID, MoneyHairlineSummaryStripSkeleton } from "@/components/money-analytics-skeleton";
import { cn } from "@/lib/cn";
import { moneySummaryAmountColors } from "@/lib/money-record-styles";
import { formatCompactMinor, formatCompactPercent, formatMinor } from "@/lib/format-money";
import { moneyAnalyticsSummaryQueryOptions } from "@/lib/money-query-options";
import type { MoneyAnalyticsSummaryPayload } from "@/lib/money-services/analytics";

const DEFAULT_STRIP_ORDER: readonly AnalyticsStatCardId[] = [
  "expense",
  "net",
  "income",
];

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
    <div className={MONEY_COMPACT_SUMMARY_GRID}>
      {visibleIds.map((id) => {
        const cell = cells[id];
        return (
          <div key={id} className={MONEY_COMPACT_SUMMARY_CELL}>
            <p className="truncate text-sm font-medium text-muted">
              {cell.label}
            </p>
            <p
              title={cell.title}
              className={cn(
                "mt-1 break-words text-3xl leading-9 font-light tracking-tight",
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

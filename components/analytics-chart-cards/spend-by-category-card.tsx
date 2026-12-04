"use client";

import dynamic from "next/dynamic";
import { memo, useMemo, useState, type Ref } from "react";
import { Card } from "@/components/ui/card";
import {
  AnalyticsChartContainer,
  AnalyticsEmptyState,
  CHART_EMPTY_TRANSACTION_ACTIONS,
  ChartViewportFallback,
  DeferredChartLoading,
  type ChartDrilldownHandler,
  type ThemeSlice,
} from "@/components/analytics-chart-card-shared";
import { ChartLegendList } from "@/components/charts/chart-legend-list";
import { colorByIndex } from "@/components/charts/chart-colors";
import { toggleSetKey } from "@/lib/chart-legend-toggle";
import { formatCompactMinor } from "@/lib/format-money";
import { MONEY_COLD_INSIGHTS_SPEND_EMPTY } from "@/lib/money-cold-path-copy";
import type { MoneyAnalyticsDistributionPayload } from "@/lib/money-services/analytics";
import {
  categoryIdForDrilldown,
  mergeDrilldownQuery,
  seriesCategoryKeyForDrilldown,
} from "@/lib/analytics-build-query";
import {
  CHART_CARD_HEIGHT_TALL,
  CHART_CARD_LAYOUT,
  CHART_SLOT_CLASS,
} from "@/components/analytics-chart-layout";
import { cn } from "@/lib/cn";

const PieByCategoryChart = dynamic(
  () =>
    import("@/components/charts/pie-chart").then((m) => ({
      default: m.PieByCategoryChart,
    })),
  { ssr: false },
);

export const SpendByCategoryCard = memo(function SpendByCategoryCard({
  cardRef,
  inView,
  distribution,
  pieSpendHasData,
  pieSpendTotal,
  formatChartValue,
  theme,
  defaultCurrency,
  baseFilterQuery,
  onDrilldown,
  className,
  heightClass,
  variant = "card",
  legendPosition = "side",
}: {
  cardRef?: Ref<HTMLDivElement | null>;
  inView: boolean;
  distribution: MoneyAnalyticsDistributionPayload | null;
  pieSpendHasData: boolean;
  pieSpendTotal: number;
  formatChartValue: (minor: number) => string;
  theme: ThemeSlice;
  defaultCurrency: string;
  baseFilterQuery?: string;
  onDrilldown?: ChartDrilldownHandler;
  className?: string;
  heightClass?: string;
  variant?: "card" | "stream";
  legendPosition?: "side" | "bottom";
}) {
  const { resolved, style } = theme;
  const [hiddenCategories, setHiddenCategories] = useState(() => new Set<string>());
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  const legendItems = useMemo(
    () =>
      (distribution?.pieSpend ?? []).map((p, i) => ({
        key: p.label,
        label: p.label,
        color: colorByIndex(resolved, i, style),
        valueText: formatCompactMinor(p.valueMinor, defaultCurrency),
      })),
    [distribution?.pieSpend, resolved, style, defaultCurrency],
  );

  const handlePieClick = useMemo(() => {
    if (!baseFilterQuery || !onDrilldown) return undefined;
    return (item: { label: string; categoryId: string | null }) => {
      const seriesKey = item.categoryId ?? "uncategorized";
      if (seriesCategoryKeyForDrilldown(seriesKey) == null) return;
      onDrilldown({
        title: `${item.label} · Spend`,
        filterQuery: mergeDrilldownQuery(baseFilterQuery, {
          categoryIds: [categoryIdForDrilldown(item.categoryId)],
          kinds: ["expense"],
        }),
      });
    };
  }, [baseFilterQuery, onDrilldown]);

  const chartContent = (
    <AnalyticsChartContainer
      legendPosition={legendPosition}
      legend={
        inView && pieSpendHasData ? (
          <ChartLegendList
            items={legendItems}
            hiddenKeys={hiddenCategories}
            onToggle={(key) => setHiddenCategories((s) => toggleSetKey(s, key))}
            hoveredKey={hoveredCategory}
            onHover={setHoveredCategory}
            showValues={false}
            orientation={legendPosition === "bottom" ? "horizontal" : "vertical"}
          />
        ) : undefined
      }
    >
      {inView ? (
        !distribution ? (
          <DeferredChartLoading ariaLabel="Loading spend by category chart" />
        ) : pieSpendHasData ? (
          <PieByCategoryChart
            data={distribution.pieSpend}
            hiddenLabels={hiddenCategories}
            hoveredLabel={hoveredCategory}
            animate={inView}
            formatValue={formatChartValue}
            centerTotalMinor={pieSpendTotal}
            centerLabel="Spent"
            onItemClick={handlePieClick}
          />
        ) : (
          <AnalyticsEmptyState
            title={MONEY_COLD_INSIGHTS_SPEND_EMPTY.title}
            description={MONEY_COLD_INSIGHTS_SPEND_EMPTY.description}
            minHeightClass="min-h-0"
            className={CHART_SLOT_CLASS}
            {...CHART_EMPTY_TRANSACTION_ACTIONS}
          />
        )
      ) : (
        <ChartViewportFallback ariaLabel="Spend by category chart loads when this section is visible" />
      )}
    </AnalyticsChartContainer>
  );

  if (variant === "stream") {
    return (
      <section
        ref={cardRef}
        aria-label="Spend by category"
        className={cn(
          "flex min-w-0 flex-col overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface",
          heightClass ?? CHART_CARD_HEIGHT_TALL,
          className,
        )}
      >
        <header className="flex items-center justify-between border-b border-border bg-surface/95 px-4 py-2 text-sm font-medium backdrop-blur-sm">
          <span className="text-muted">Spend by category</span>
          {pieSpendHasData ? (
            <span className="tabular-nums text-foreground">
              {formatChartValue(pieSpendTotal)}
            </span>
          ) : null}
        </header>
        <div className="flex min-h-0 flex-1 flex-col p-4">{chartContent}</div>
      </section>
    );
  }

  return (
    <Card
      className={cn(
        "min-w-0 p-4",
        CHART_CARD_LAYOUT,
        heightClass ?? CHART_CARD_HEIGHT_TALL,
        className,
      )}
      ref={cardRef}
    >
      <h2 className="mb-2 font-display text-lg font-medium">Spend by category</h2>
      {chartContent}
    </Card>
  );
});

export default SpendByCategoryCard;

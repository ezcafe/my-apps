"use client";

import dynamic from "next/dynamic";
import { memo, useMemo, type Ref } from "react";
import { Card } from "@/components/ui/card";
import { AboutDisclosure } from "@/components/ui/about-disclosure";
import {
  AnalyticsChartContainer,
  AnalyticsEmptyState,
  CHART_EMPTY_TRANSACTION_ACTIONS,
  ChartViewportFallback,
  DeferredChartLoading,
  type ChartDrilldownHandler,
} from "@/components/analytics-chart-card-shared";
import type { MoneyAnalyticsSankeyPayload } from "@/lib/money-services/analytics";
import {
  mergeDrilldownQuery,
  sankeyCategoryNodeFromId,
  seriesCategoryKeyForDrilldown,
} from "@/lib/analytics-build-query";
import {
  CHART_CARD_HEIGHT_TALL,
  CHART_CARD_LAYOUT,
  CHART_SLOT_CLASS,
} from "@/components/analytics-chart-layout";
import { cn } from "@/lib/cn";

const SankeyChart = dynamic(
  () =>
    import("@/components/charts/sankey-chart").then((m) => ({
      default: m.SankeyChart,
    })),
  { ssr: false },
);

export const MoneyFlowSankeyCard = memo(function MoneyFlowSankeyCard({
  cardRef,
  inView,
  sankeyPayload,
  sankeyHasData,
  defaultCurrency,
  baseFilterQuery,
  onDrilldown,
  className,
  heightClass = CHART_CARD_HEIGHT_TALL,
  variant = "card",
}: {
  cardRef: Ref<HTMLDivElement | null>;
  inView: boolean;
  sankeyPayload: MoneyAnalyticsSankeyPayload | null;
  sankeyHasData: boolean;
  defaultCurrency: string;
  baseFilterQuery?: string;
  onDrilldown?: ChartDrilldownHandler;
  className?: string;
  heightClass?: string;
  variant?: "card" | "stream";
}) {
  const handleSankeyClick = useMemo(() => {
    if (!baseFilterQuery || !onDrilldown) return undefined;
    return (item: { nodeId: string; label: string }) => {
      const parsed = sankeyCategoryNodeFromId(item.nodeId);
      if (!parsed) return;
      const categoryId = seriesCategoryKeyForDrilldown(parsed.categoryId);
      if (!categoryId) return;
      onDrilldown({
        title: `${item.label} · Money flow`,
        filterQuery: mergeDrilldownQuery(baseFilterQuery, {
          categoryIds: [categoryId],
          kinds: [parsed.kind],
        }),
      });
    };
  }, [baseFilterQuery, onDrilldown]);

  const chartContent = (
    <AnalyticsChartContainer className="text-foreground">
      {!inView ? (
        <ChartViewportFallback ariaLabel="Money flow chart loads when this section is visible" />
      ) : !sankeyPayload ? (
        <DeferredChartLoading ariaLabel="Loading money flow chart" />
      ) : sankeyHasData ? (
        <SankeyChart
          nodes={sankeyPayload.sankey.nodes}
          links={sankeyPayload.sankey.links}
          currency={defaultCurrency}
          animate={inView}
          onItemClick={handleSankeyClick}
        />
      ) : (
        <AnalyticsEmptyState
          icon="flow"
          title="No money flow for this range"
          description="Add categorized expenses or income, or widen the date range."
          minHeightClass="min-h-0"
          className={CHART_SLOT_CLASS}
          {...CHART_EMPTY_TRANSACTION_ACTIONS}
        />
      )}
    </AnalyticsChartContainer>
  );

  if (variant === "stream") {
    return (
      <section
        ref={cardRef}
        aria-label="How does money move between categories?"
        className={cn(
          "flex w-full min-w-0 flex-col overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface",
          heightClass,
          className,
        )}
      >
        <header className="flex items-center justify-between border-b border-border bg-surface/95 px-4 py-2 text-sm font-medium backdrop-blur-sm">
          <span className="text-muted">
            How does money move between categories?
          </span>
        </header>
        <div className="flex min-h-0 flex-1 flex-col p-4">{chartContent}</div>
      </section>
    );
  }

  return (
    <Card
      className={cn(
        "w-full min-w-0 p-4",
        CHART_CARD_LAYOUT,
        heightClass,
        className,
      )}
      ref={cardRef}
    >
      <h2 className="mb-1 flex flex-wrap items-center gap-x-2 font-display text-lg font-medium">
        How does money move between categories?
        <AboutDisclosure compact label="About money flow">
          Net income categories flow toward Cash Flow; net expense categories flow out from Cash
          Flow. When parent and subcategory directions match, the flow chains through parent and
          child levels.
        </AboutDisclosure>
      </h2>
      <p className="mb-2 text-sm text-muted">
        Income in, expenses out — grouped by category for the selected range.
      </p>
      {chartContent}
    </Card>
  );
});

export default MoneyFlowSankeyCard;

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import {
  ANALYTICS_HERO_ROW_GRID,
  ANALYTICS_HERO_SIDE_CLASS,
  ANALYTICS_HERO_SPEND_CLASS,
  ANALYTICS_HERO_SPEND_FULL_CLASS,
  ANALYTICS_HERO_SPEND_ONLY_GRID,
  CHART_CARD_HEIGHT_FILL,
  CHART_CARD_HEIGHT_TALL,
} from "@/components/analytics-chart-layout";

const dashSrc = readFileSync(
  resolve("components/analytics-dashboard.tsx"),
  "utf8",
);
const layoutSrc = readFileSync(
  resolve("components/analytics-chart-layout.ts"),
  "utf8",
);
const skeletonSrc = readFileSync(
  resolve("components/money-analytics-skeleton.tsx"),
  "utf8",
);

describe("insights details hide list", () => {
  it("defaults showDetails off and registers toggle into header actions", () => {
    assert.match(dashSrc, /useMoneyDetailsDisclosure\(false\)/);
    assert.match(
      dashSrc,
      /useHeaderActionsSetter|useMoneyDetailsHeaderActions/,
    );
    const periodIdx = dashSrc.indexOf("<AnalyticsPeriodChip");
    assert.ok(periodIdx >= 0, "period chip present");
    const afterPeriod = dashSrc.slice(periodIdx);
    assert.doesNotMatch(afterPeriod, /<MoneyDetailsToggle/);
  });

  it("omits filter bar / savings when details off", () => {
    assert.match(
      dashSrc,
      /showDetails\s*\?\s*\([\s\S]*<AnalyticsFiltersBar|\{showDetails\s*\?\s*<AnalyticsFiltersBar/,
    );
    assert.match(dashSrc, /moneyDetailsStatCardOrder/);
  });

  it("omits income-vs-expense and net cumulative when details off", () => {
    assert.match(
      dashSrc,
      /showDetails[\s\S]{0,200}IncomeVsExpenseCard|showDetails\s*\?[\s\S]*IncomeVsExpenseCard/,
    );
    assert.match(
      dashSrc,
      /showDetails[\s\S]{0,200}NetCumulativeFlowCard|showDetails\s*\?[\s\S]*NetCumulativeFlowCard/,
    );
  });

  it("keeps more-insights path orthogonal to showDetails", () => {
    assert.match(dashSrc, /subscribeMoneyInsightsMore|moreInsights/);
    assert.match(dashSrc, /moreInsights/);
    // more expand must not be gated solely by showDetails
    assert.doesNotMatch(
      dashSrc,
      /showDetails\s*&&\s*moreInsights|moreInsights\s*=\s*showDetails/,
    );
  });

  it("details off + more open still omits side hero cards", () => {
    // Side cards gated by showDetails, not by moreInsights
    assert.match(
      dashSrc,
      /showDetails\s*\?[\s\S]{0,80}IncomeVsExpenseCard|\{showDetails\s*\?[\s\S]*?<IncomeVsExpenseCard/,
    );
  });
});

describe("insights spend-only hero layout", () => {
  it("exports a full-width spend class distinct from triad spend/side", () => {
    assert.match(layoutSrc, /ANALYTICS_HERO_SPEND_FULL_CLASS/);
    assert.notEqual(ANALYTICS_HERO_SPEND_FULL_CLASS, ANALYTICS_HERO_SPEND_CLASS);
    assert.doesNotMatch(ANALYTICS_HERO_SPEND_FULL_CLASS, /col-span-8/);
    assert.match(ANALYTICS_HERO_SPEND_FULL_CLASS, /col-span-12|w-full/);
    assert.ok(ANALYTICS_HERO_ROW_GRID.includes("lg:grid-cols-12"));
    assert.ok(ANALYTICS_HERO_SIDE_CLASS.includes("col-start-9"));
  });

  it("uses full-width spend when details off; triad classes when on", () => {
    assert.match(dashSrc, /ANALYTICS_HERO_SPEND_FULL_CLASS/);
    assert.match(
      dashSrc,
      /showDetails\s*\?\s*ANALYTICS_HERO_SPEND_CLASS\s*:\s*ANALYTICS_HERO_SPEND_FULL_CLASS|showDetails\s*\?[\s\S]{0,40}ANALYTICS_HERO_SPEND_CLASS/,
    );
  });

  it("mounts SpendByCategoryCard when showDetails is false (not gated)", () => {
    assert.match(dashSrc, /<SpendByCategoryCard/);
    // Must not gate Spend behind showDetails the way Income/Net are gated.
    assert.doesNotMatch(
      dashSrc,
      /showDetails\s*\?\s*\([\s\S]{0,120}<SpendByCategoryCard|showDetails\s*&&\s*\([\s\S]{0,80}<SpendByCategoryCard|\{showDetails\s*\?\s*<SpendByCategoryCard/,
    );
    // Income / Net stay gated (contrast).
    assert.match(
      dashSrc,
      /showDetails\s*\?[\s\S]{0,80}IncomeVsExpenseCard|\{showDetails\s*\?[\s\S]*?<IncomeVsExpenseCard/,
    );
  });

  it("spend-only grid includes lg:grid-rows-[560px] (triad Spend footprint)", () => {
    assert.match(layoutSrc, /ANALYTICS_HERO_SPEND_ONLY_GRID/);
    assert.match(
      ANALYTICS_HERO_SPEND_ONLY_GRID,
      /lg:grid-rows-\[560px\]/,
    );
    // Triad footprint stays 2×280 (unchanged).
    assert.match(ANALYTICS_HERO_ROW_GRID, /lg:grid-rows-\[280px_280px\]/);
  });

  it("spend-only grid keeps below-lg min height so FILL does not collapse", () => {
    // Design Decision 2 Option A cons: FILL alone needs a non-clipping min
    // below lg (no row track). Prefer grid min so live + skeleton share it.
    assert.match(ANALYTICS_HERO_SPEND_ONLY_GRID, /min-h-\[360px\]/);
    assert.match(ANALYTICS_HERO_SPEND_ONLY_GRID, /lg:min-h-0/);
    assert.match(
      ANALYTICS_HERO_SPEND_ONLY_GRID,
      /lg:grid-rows-\[560px\]/,
    );
  });

  it("details-off Spend heightClass fills the row without TALL max-h clip", () => {
    const heroStart = dashSrc.indexOf(
      "showDetails ? ANALYTICS_HERO_ROW_GRID",
    );
    const heroEnd = dashSrc.indexOf("{showDetails ? (", heroStart);
    assert.ok(heroStart >= 0 && heroEnd > heroStart, "hero Spend block found");
    const heroBlock = dashSrc.slice(heroStart, heroEnd);
    assert.match(
      heroBlock,
      /heightClass=\{[\s\S]*showDetails[\s\S]*CHART_CARD_HEIGHT_TALL[\s\S]*CHART_CARD_HEIGHT_FILL[\s\S]*:[\s\S]*CHART_CARD_HEIGHT_FILL/,
    );
    // Unconditional TALL+FILL on hero Spend is the clip root cause.
    assert.doesNotMatch(
      heroBlock,
      /heightClass=\{cn\(CHART_CARD_HEIGHT_TALL,\s*CHART_CARD_HEIGHT_FILL\)\}/,
    );
    assert.ok(CHART_CARD_HEIGHT_FILL.includes("h-full"));
    assert.ok(CHART_CARD_HEIGHT_TALL.includes("360px"));
  });

  it("details-on triad still uses ROW_GRID + spend/side height wiring", () => {
    assert.match(
      dashSrc,
      /showDetails\s*\?\s*ANALYTICS_HERO_ROW_GRID\s*:\s*ANALYTICS_HERO_SPEND_ONLY_GRID/,
    );
    assert.match(dashSrc, /ANALYTICS_HERO_SPEND_CLASS/);
    assert.match(dashSrc, /ANALYTICS_HERO_SIDE_CLASS/);
    // Details-on Spend still combines TALL + FILL.
    assert.match(
      dashSrc,
      /showDetails[\s\S]{0,200}CHART_CARD_HEIGHT_TALL[\s\S]{0,120}CHART_CARD_HEIGHT_FILL/,
    );
  });
});

describe("insights skeleton details-off default", () => {
  it("defaults to spend-only + no filter/savings slots", () => {
    const pageFn = skeletonSrc.slice(
      skeletonSrc.indexOf("export function MoneyAnalyticsPageSkeleton"),
      skeletonSrc.indexOf("export function FeatureInsightsPageSkeleton"),
    );
    assert.doesNotMatch(
      pageFn.replace(/showFilters[\s\S]*MoneyAnalyticsFiltersBarSkeleton/, ""),
      /^\s*<MoneyAnalyticsFiltersBarSkeleton/m,
    );
    assert.match(pageFn, /showFilters\s*=\s*false|showFilters\s*\?/);
    assert.match(pageFn, /showSavings=\{false\}/);
    assert.match(
      pageFn,
      /heroVariant=\{?["']spend-only["']\}?|spendOnly|ANALYTICS_HERO_SPEND_FULL_CLASS/,
    );
  });

  it("omits body Show more information ghost", () => {
    const pageFn = skeletonSrc.slice(
      skeletonSrc.indexOf("export function MoneyAnalyticsPageSkeleton"),
      skeletonSrc.indexOf("export function FeatureInsightsPageSkeleton"),
    );
    assert.ok(
      pageFn.includes("AnalyticsPeriodChipSkeleton"),
      "period chip skeleton present",
    );
    assert.doesNotMatch(pageFn, /Show more information/);
    assert.doesNotMatch(pageFn, /MoneyDetailsToggle/);
  });

  it("spend-only skeleton matches live grid + fill heightClass (no TALL clip)", () => {
    const start = skeletonSrc.indexOf('if (heroVariant === "spend-only")');
    const end = skeletonSrc.indexOf("ANALYTICS_HERO_ROW_GRID", start);
    assert.ok(start >= 0 && end > start, "spend-only skeleton branch found");
    const block = skeletonSrc.slice(start, end);
    assert.match(block, /ANALYTICS_HERO_SPEND_ONLY_GRID/);
    assert.match(block, /ANALYTICS_HERO_SPEND_FULL_CLASS/);
    assert.match(
      block,
      /heightClass=\{CHART_CARD_HEIGHT_FILL\}|heightClass=\{cn\(CHART_CARD_HEIGHT_FILL\)\}/,
    );
    assert.doesNotMatch(
      block,
      /heightClass=\{cn\(CHART_CARD_HEIGHT_TALL,\s*CHART_CARD_HEIGHT_FILL\)\}/,
    );
  });
});

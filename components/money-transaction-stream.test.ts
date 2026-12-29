import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AnalyticsEmptyState } from "./analytics-empty-state";
import { MoneyTransactionStreamSkeleton } from "./money-analytics-skeleton";

const streamSrc = readFileSync(
  resolve("components/money-transaction-stream.tsx"),
  "utf8",
);
const pageSrc = readFileSync(
  resolve("components/money-transactions-page.tsx"),
  "utf8",
);
const skeletonSrc = readFileSync(
  resolve("components/money-analytics-skeleton.tsx"),
  "utf8",
);
const summaryStatsSrc = readFileSync(
  resolve("components/money-ledger-summary-stats.tsx"),
  "utf8",
);

describe("MoneyTransactionStream 2036 contract", () => {
  it("uses Input primitive with rounded-[var(--radius-md)] and text-base for search", () => {
    assert.match(streamSrc, /from "@\/components\/ui\/input"/);
    assert.match(streamSrc, /<Input[\s\S]*type="search"/);
    assert.doesNotMatch(streamSrc, /rounded-full[^>]*placeholder="Search/);
  });

  it("uses minimum text-sm (no text-xs)", () => {
    assert.doesNotMatch(streamSrc, /\btext-xs\b/);
  });

  it("uses explicit transition properties (no transition-colors with opacity)", () => {
    assert.doesNotMatch(
      streamSrc,
      /transition-colors[^"]*hover:opacity-90/,
    );
  });

  it("requires a confirmation Modal before deleting", () => {
    assert.match(streamSrc, /from "@\/components\/ui\/modal"/);
    assert.match(streamSrc, /<Modal[\s\S]*Delete/);
  });

  it("supports compact, tags, filters, and onExportCsv props", () => {
    assert.match(streamSrc, /\bcompact\??:\s*boolean/);
    assert.match(streamSrc, /\btags\??:/);
    assert.match(streamSrc, /\bfilters\??:/);
    assert.match(streamSrc, /\bonExportCsv\??:/);
  });

  it("houses Filters & actions disclosure, bulk selection, and CSV export when not compact", () => {
    assert.match(streamSrc, /<MoneyWidgetFiltersButton/);
    assert.match(streamSrc, /TransactionSelectionBar/);
    assert.match(streamSrc, /TransactionBulkEditModal/);
    assert.match(streamSrc, /AnalyticsFiltersBar/);
    assert.match(streamSrc, /!compact/);
  });
});

describe("MoneyTransactionsPage unified 2036 stream wiring", () => {
  it("renders MoneyTransactionStream for all presets and section variant without AnalyticsTransactionsTableLazy", () => {
    assert.doesNotMatch(pageSrc, /AnalyticsTransactionsTableLazy/);
    assert.doesNotMatch(pageSrc, /style === "2036"/);
    assert.match(pageSrc, /<MoneyTransactionStream[\s\S]*compact=\{isSection\}/);
  });

  it("removes useMoneyDetailsDisclosure and useMoneyDetailsHeaderActions", () => {
    assert.doesNotMatch(pageSrc, /useMoneyDetailsDisclosure/);
    assert.doesNotMatch(pageSrc, /useMoneyDetailsHeaderActions/);
  });

  it("uses the same compact summary layout in the ledger and its skeleton", () => {
    assert.match(pageSrc, /<MoneyLedgerSummaryStats/);
    assert.match(summaryStatsSrc, /className=\{MONEY_COMPACT_SUMMARY_GRID\}/);
    assert.match(skeletonSrc, /className=\{MONEY_COMPACT_SUMMARY_GRID\}/);
  });

  it("uses MoneyTransactionStreamSkeleton instead of MoneyAnalyticsTransactionsTableSkeleton", () => {
    assert.match(pageSrc, /MoneyTransactionStreamSkeleton/);
    assert.doesNotMatch(pageSrc, /MoneyAnalyticsTransactionsTableSkeleton/);
  });
});

describe("MoneyTransactionStreamSkeleton & MoneyLedgerPageSkeleton parity", () => {
  it("exports MoneyTransactionStreamSkeleton and keeps MoneyAnalyticsTransactionsTableSkeleton intact", () => {
    assert.match(skeletonSrc, /export function MoneyTransactionStreamSkeleton/);
    assert.match(
      skeletonSrc,
      /export function MoneyAnalyticsTransactionsTableSkeleton/,
    );
  });

  it("shares the live Money record surface in the transaction skeleton", () => {
    const fnStart = skeletonSrc.indexOf(
      "export function MoneyTransactionStreamSkeleton",
    );
    assert.ok(fnStart >= 0, "MoneyTransactionStreamSkeleton exported");
    const fnBody = skeletonSrc.slice(fnStart, fnStart + 2000);
    assert.match(fnBody, /className=\{MONEY_RECORD_SURFACE\}/);
    assert.doesNotMatch(fnBody, /h-9[^>]*rounded-full/);
  });
});

it("keeps long notes inside the stream and removes the duplicate action", () => {
  assert.match(streamSrc, /className="grid min-w-0 grid-cols-1 gap-6"/);
  assert.doesNotMatch(streamSrc, /handleDuplicate/);
});

it("supports maxRows, renders row time, and groups statement mode with formatCompactMinor", () => {
  assert.match(streamSrc, /\bmaxRows\??:\s*number/);
  assert.match(streamSrc, /formatStreamTime\(row\.occurredAt\)/);
  assert.match(streamSrc, /<time[\s\S]*dateTime=\{row\.occurredAt\}[\s\S]*formatStreamTime\(row\.occurredAt\)/);
  assert.doesNotMatch(streamSrc, /groups\.flatMap\(/);
  assert.match(streamSrc, /title=\{formatMinor\(row\.amountMinor,\s*account\?\.currency \?\? currency\)\}/);
  assert.match(streamSrc, /formatCompactMinor\(row\.amountMinor,\s*account\?\.currency \?\? currency\)/);
  assert.match(streamSrc, /slice\(0,\s*(?:maxRows|rowLimit)\)/);
});

it("MoneyTransactionStreamSkeleton includes time placeholder matching live stream rows", () => {
  const fnStart = skeletonSrc.indexOf(
    "export function MoneyTransactionStreamSkeleton",
  );
  assert.ok(fnStart >= 0, "MoneyTransactionStreamSkeleton exported");
  const fnBody = skeletonSrc.slice(fnStart, fnStart + 2000);
  assert.match(fnBody, /w-11/);
});

describe("AnalyticsEmptyState achievement tone & MoneyTransactionStream emptyState forwarding", () => {
  it("[component] renders achievement state without New transaction CTA when achievement emptyState is passed", () => {
    const achievementHtml = renderToStaticMarkup(
      createElement(AnalyticsEmptyState, {
        title: "No transactions yesterday",
        description: "Clean slate — zero spending activity yesterday.",
        icon: "achievement",
        tone: "achievement",
        accentChartIndex: 0,
      }),
    );

    assert.match(achievementHtml, /role="status"/);
    assert.match(achievementHtml, /No transactions yesterday/);
    assert.match(achievementHtml, /Clean slate — zero spending activity yesterday\./);
    assert.match(achievementHtml, /<svg/);
    assert.match(achievementHtml, /border-solid/);
    assert.match(achievementHtml, /var\(--accent\)/);
    assert.doesNotMatch(achievementHtml, /border-dashed/);
    assert.match(achievementHtml, /text-accent/);
    assert.doesNotMatch(achievementHtml, /\bring-border\b/);
    assert.doesNotMatch(achievementHtml, /<a\b/);

    const defaultHtml = renderToStaticMarkup(
      createElement(AnalyticsEmptyState, {
        title: "No spending transactions",
        description: "No spending activity in this range.",
        icon: "wallet",
        accentChartIndex: 0,
        primaryAction: { href: "/money/new", label: "Add transaction" },
      }),
    );
    assert.match(defaultHtml, /border-dashed/);
    assert.match(defaultHtml, /\bring-border\b/);
    assert.match(defaultHtml, /href="\/money\/new"/);
    assert.match(defaultHtml, /Add transaction/);

    assert.match(streamSrc, /<AnalyticsEmptyState[\s\S]*icon=\{emptyState\?\.icon\}/);
    assert.match(streamSrc, /<AnalyticsEmptyState[\s\S]*tone=\{emptyState\?\.tone\}/);
    assert.match(streamSrc, /<AnalyticsEmptyState[\s\S]*accentChartIndex=\{emptyState\?\.accentChartIndex\}/);
    assert.match(streamSrc, /<AnalyticsEmptyState[\s\S]*secondaryAction=\{emptyState\?\.secondaryAction\}/);
    assert.match(streamSrc, /emptyState\s*\?\s*emptyState\.primaryAction/);
    assert.match(streamSrc, /\bskeletonGroupCount\??:\s*number/);
    assert.match(streamSrc, /<MoneyTransactionStreamSkeleton[\s\S]*groupCount=\{skeletonGroupCount\}/);

    const defaultSkeletonHtml = renderToStaticMarkup(
      createElement(MoneyTransactionStreamSkeleton, { compact: true, showFilters: false }),
    );
    assert.equal((defaultSkeletonHtml.match(/min-w-0 border-y border-border/g) ?? []).length, 2);

    const singleSkeletonHtml = renderToStaticMarkup(
      createElement(MoneyTransactionStreamSkeleton, {
        compact: true,
        showFilters: false,
        groupCount: 1,
      }),
    );
    assert.equal((singleSkeletonHtml.match(/min-w-0 border-y border-border/g) ?? []).length, 1);
  });
});

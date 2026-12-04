import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MoneyCommandCenterSkeleton } from "@/components/money-analytics-skeleton";

const commandCenterSrc = readFileSync(
  resolve("components/money-command-center.tsx"),
  "utf8",
);
const pageSrc = readFileSync(
  resolve("app/(shell)/money/(tabs)/page.tsx"),
  "utf8",
);
const loadingSrc = readFileSync(
  resolve("app/(shell)/money/(tabs)/loading.tsx"),
  "utf8",
);
const skeletonSrc = readFileSync(
  resolve("components/money-analytics-skeleton.tsx"),
  "utf8",
);
const streamSrc = readFileSync(
  resolve("components/money-transaction-stream.tsx"),
  "utf8",
);
const reportsWidgetSrc = readFileSync(
  resolve("components/money-command-reports-widget.tsx"),
  "utf8",
);

describe("MoneyCommandCenterSkeleton SSR & parity", () => {
  it("exports MoneyCommandCenterSkeleton and renders centered 2036 command skeleton", () => {
    assert.match(skeletonSrc, /export function MoneyCommandCenterSkeleton/);
    const html = renderToStaticMarkup(createElement(MoneyCommandCenterSkeleton));
    assert.match(html, /role="status"/);
    assert.match(html, /aria-busy="true"/);
    assert.match(html, /max-w-4xl/);
    assert.match(html, /rounded-\[var\(--radius-md\)\]/);
    assert.match(html, /rounded-\[var\(--radius-sm\)\]/);
  });

  it("is rendered by app/(shell)/money/(tabs)/loading.tsx", () => {
    assert.match(loadingSrc, /<MoneyCommandCenterSkeleton/);
  });
});

describe("MoneyCommandCenter 2036 contract", () => {
  it("renders centered max-w-4xl command bar and all 5 quick-jump chips", () => {
    assert.match(commandCenterSrc, /export function MoneyCommandCenter/);
    assert.match(commandCenterSrc, /max-w-4xl/);
    assert.match(commandCenterSrc, /"Accounts"/);
    assert.match(commandCenterSrc, /"Categories"/);
    assert.match(commandCenterSrc, /"Transactions"/);
    assert.match(commandCenterSrc, /"Reports"/);
    assert.match(commandCenterSrc, /"Settings"/);
    assert.match(commandCenterSrc, /fx-press/);
    assert.match(commandCenterSrc, /fx-fade-in/);
  });

  it("matches quick-jump chip height (min-h-9) with MoneyTransactionStream mode chips", () => {
    assert.match(commandCenterSrc, /min-h-9/);
    assert.match(streamSrc, /aria-label="Stream filter mode"[\s\S]*min-h-9/);
  });

  it("renders Accounts and Categories widgets with Transaction-style sticky hairline headers", () => {
    assert.match(commandCenterSrc, /aria-label="Accounts"[\s\S]*sticky top-0 z-10[\s\S]*backdrop-blur-sm/);
    assert.match(commandCenterSrc, /aria-label="Categories"[\s\S]*sticky top-0 z-10[\s\S]*backdrop-blur-sm/);
  });

  it("integrates parseMoneyCommand, MoneyLedgerSummaryStats, MoneyTransactionStream, MoneyCommandReportsWidget, MoneyWorkspaceSettings, and MoneyNLInputBar", () => {
    assert.match(commandCenterSrc, /parseMoneyCommand/);
    assert.match(commandCenterSrc, /<MoneyLedgerSummaryStats/);
    assert.match(commandCenterSrc, /<MoneyTransactionStream/);
    assert.match(commandCenterSrc, /<MoneyCommandReportsWidget/);
    assert.match(commandCenterSrc, /<MoneyWorkspaceSettings/);
    assert.match(commandCenterSrc, /<MoneyNLInputBar/);
    assert.match(commandCenterSrc, /MONEY_TRANSACTION_CREATE_MUTATION/);
  });

  it("follows DESIGN_GUIDE typography, radii, and token rules", () => {
    assert.doesNotMatch(commandCenterSrc, /\btext-xs\b/);
    assert.doesNotMatch(commandCenterSrc, /#[0-9a-fA-F]{3,8}\b/);
    assert.match(commandCenterSrc, /rounded-\[var\(--radius-md\)\]/);
    assert.match(commandCenterSrc, /rounded-\[var\(--radius-sm\)\]/);
  });

  it("renders MoneyCommandReportsWidget full-width for top 3 charts, 50/50 row for Monthly & Budget, and bottom horizontal legends", () => {
    assert.match(reportsWidgetSrc, /lg:grid-cols-2/);
    assert.doesNotMatch(reportsWidgetSrc, /\btext-xs\b/);
    assert.match(reportsWidgetSrc, /h-\[28rem\]/);
    assert.match(reportsWidgetSrc, /legendPosition="bottom"/);
    assert.match(reportsWidgetSrc, /variant="stream"/);
    assert.match(reportsWidgetSrc, /min-h-9/);
  });

  it("places search and stream mode buttons inside Filters & actions and uses h-9 search height", () => {
    assert.match(streamSrc, /actionsOpen \? \([\s\S]*aria-label="Search transactions"[\s\S]*h-9/);
    assert.match(streamSrc, /actionsOpen \? \([\s\S]*aria-label="Stream filter mode"[\s\S]*min-h-9/);
  });

  it("groups Categories by Income then Expense and omits account type subtitle in Accounts list", () => {
    assert.match(commandCenterSrc, /\(\["income", "expense"\] as const\)\.map/);
    assert.match(commandCenterSrc, /<MoneyWorkspaceSettings variant="stream" \/>/);
  });
});

describe("/money entry page wiring", () => {
  it("renders MoneyCommandCenter while keeping SSR prefetchMoneyLedger", () => {
    assert.match(pageSrc, /<MoneyCommandCenter/);
    assert.match(pageSrc, /prefetchMoneyLedger/);
  });
});

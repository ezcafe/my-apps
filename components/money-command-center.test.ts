import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import MoneyTabsLoading from "../app/(shell)/money/(tabs)/loading";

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
const streamSrc = readFileSync(
  resolve("components/money-transaction-stream.tsx"),
  "utf8",
);
const reportsWidgetSrc = readFileSync(
  resolve("components/money-command-reports-widget.tsx"),
  "utf8",
);
const globalsCssSrc = readFileSync(resolve("app/globals.css"), "utf8");
const microinteractionsSrc = readFileSync(
  resolve("lib/microinteractions.ts"),
  "utf8",
);
const statementDetailSrc = readFileSync(
  resolve("components/money-statement-detail.tsx"),
  "utf8",
);
const analyticsFiltersSrc = readFileSync(
  resolve("components/analytics-filters.tsx"),
  "utf8",
);

describe("Money statement loading and content", () => {
  it("renders the Spending skeleton in the statement width", () => {
    const html = renderToStaticMarkup(createElement(MoneyTabsLoading));
    assert.match(html, /aria-label="Loading Spending"/);
    assert.match(html, /money-foldable-safe/);
    assert.match(html, /@container/);
    assert.match(html, /max-w-4xl/);
    assert.match(loadingSrc, /<MoneyStatementTotalsSkeleton/);
    assert.match(loadingSrc, /<MoneyTransactionStreamSkeleton/);
  });

  it("reuses grouped MoneyTransactionStream (no statement prop, maxRows={5}) and matches MoneyTransactionStreamSkeleton in Activity", () => {
    const activityStart = commandCenterSrc.indexOf('aria-label="Monthly statement"');
    const activityEnd = commandCenterSrc.indexOf('intent.mode === "accounts"', activityStart);
    const activitySrc = commandCenterSrc.slice(activityStart, activityEnd);
    const streamTag = activitySrc.match(/<MoneyTransactionStream[\s\S]*?\/>/)?.[0] ?? "";
    assert.match(streamTag, /maxRows=\{5\}/);
    assert.doesNotMatch(streamTag, /\bstatement\b/);
    assert.match(
      activitySrc,
      /<MoneyTransactionStreamSkeleton\s+compact\s+showFilters=\{false\}\s+groupCount=\{1\}\s*\/>/,
    );
  });

  it("[component] scopes Activity to yesterdayActivityQuery while keeping budgetsQuery and totals on selected month, with 1-group skeleton parity", () => {
    const html = renderToStaticMarkup(createElement(MoneyTabsLoading));
    const skeletonGroups = html.match(/min-w-0 border-y border-border/g) ?? [];
    assert.equal(skeletonGroups.length, 1);
    assert.match(loadingSrc, /groupCount=\{1\}/);

    const activityStart = commandCenterSrc.indexOf('aria-label="Monthly statement"');
    const activityEnd = commandCenterSrc.indexOf('intent.mode === "accounts"', activityStart);
    const activitySrc = commandCenterSrc.slice(activityStart, activityEnd);
    assert.match(commandCenterSrc, /moneyYesterdayActivityQuery/);
    assert.match(commandCenterSrc, /MONEY_YESTERDAY_ACTIVITY_EMPTY/);
    assert.match(activitySrc, /filterQuery=\{yesterdayActivityQuery\}/);
    assert.match(activitySrc, /emptyState=\{MONEY_YESTERDAY_ACTIVITY_EMPTY\}/);
    assert.match(activitySrc, /skeletonGroupCount=\{1\}/);
    assert.match(commandCenterSrc, /moneyAnalyticsBudgetsQueryOptions\([\s\S]*homeFilterQuery/);
    assert.match(activitySrc, /query=\{statementTotalsQuery\}/);
    assert.match(activitySrc, /moneyStatementLedgerHref\(applied\.fromDate\.slice\(0, 7\)\)/);
  });

  it("puts the period and totals before activity", () => {
    assert.match(commandCenterSrc, /<MoneyStatementPeriod[\s\S]*<MoneyStatementTotals[\s\S]*>Activity</);
    assert.match(commandCenterSrc, /moneyStatementLedgerHref/);
    assert.doesNotMatch(commandCenterSrc, /Money command bar|Command shortcuts/);
  });

  it("renders Accounts and Categories as flat activity rows", () => {
    assert.match(commandCenterSrc, /aria-label="Accounts"[\s\S]*grid-cols-\[minmax\(0,1fr\)_minmax/);
    assert.match(commandCenterSrc, /aria-label="Categories"[\s\S]*min-h-12 w-full flex-col/);
  });

  it("integrates parseMoneyCommand, MoneyStatementTotals, MoneyTransactionStream, MoneyCommandReportsWidget, MoneyWorkspaceSettings, and MoneyQuickEntryFields", () => {
    assert.match(commandCenterSrc, /parseMoneyCommand/);
    assert.match(commandCenterSrc, /<MoneyStatementTotals/);
    assert.match(commandCenterSrc, /<MoneyTransactionStream/);
    assert.match(commandCenterSrc, /<MoneyCommandReportsWidget/);
    assert.match(commandCenterSrc, /<MoneyWorkspaceSettings/);
    assert.match(commandCenterSrc, /<MoneyQuickEntryFields/);
    assert.match(commandCenterSrc, /MONEY_TRANSACTION_CREATE_MUTATION/);
  });

  it("follows DESIGN_GUIDE typography, radii, and token rules", () => {
    assert.doesNotMatch(commandCenterSrc, /\btext-xs\b/);
    assert.doesNotMatch(commandCenterSrc, /#[0-9a-fA-F]{3,8}\b/);
    assert.match(commandCenterSrc, /rounded-\[var\(--radius-md\)\]/);
    assert.match(commandCenterSrc, /rounded-\[var\(--radius-sm\)\]/);
  });

  it("renders MoneyCommandReportsWidget full-width for top 3 charts, 50/50 row for Monthly & Budget, and bottom horizontal legends", () => {
    assert.match(reportsWidgetSrc, /repeat\(auto-fit,minmax\(min\(100%,24rem\),1fr\)\)/);
    assert.doesNotMatch(reportsWidgetSrc, /\btext-xs\b/);
    assert.match(reportsWidgetSrc, /h-\[28rem\]/);
    assert.match(reportsWidgetSrc, /legendPosition="bottom"/);
    assert.match(reportsWidgetSrc, /variant="stream"/);
    assert.match(reportsWidgetSrc, /min-h-9/);
  });

  it("places 44px search and stream mode controls inside Filters & actions", () => {
    assert.match(streamSrc, /actionsOpen \? \([\s\S]*aria-label="Search transactions"[\s\S]*min-h-11/);
    assert.match(streamSrc, /actionsOpen \? \([\s\S]*aria-label="Stream filter mode"[\s\S]*min-h-11/);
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

describe("MoneyCommandCenter 2036 device & craft upgrade", () => {
  it("defines P3 oklch, high-contrast, forced-colors, foldable segments, and view-transition rules in globals.css", () => {
    assert.match(globalsCssSrc, /@media\s*\(color-gamut:\s*p3\)/);
    assert.match(globalsCssSrc, /oklch\(/);
    assert.match(globalsCssSrc, /@media\s*\(prefers-contrast:\s*more\)/);
    assert.match(globalsCssSrc, /@media\s*\(forced-colors:\s*active\)/);
    assert.match(
      globalsCssSrc,
      /@media\s*\(horizontal-viewport-segments:\s*2\)/,
    );
    assert.match(globalsCssSrc, /viewport-segment-width/);
    assert.match(globalsCssSrc, /\.money-foldable-safe/);
    assert.match(
      globalsCssSrc,
      /::view-transition-old\(money-command-content\)/,
    );
    assert.match(
      globalsCssSrc,
      /::view-transition-new\(money-command-content\)/,
    );
  });

  it("uses shared inline chips and preserves empty hints for analytics filters", () => {
    assert.match(analyticsFiltersSrc, /<MoneyInlineChips[\s\S]*emptyMessage=\{emptyHint\}/);
    for (const message of ["No merchants", "No tags", "No recurring templates"]) {
      assert.ok(analyticsFiltersSrc.includes(message));
    }
  });

  it("shows a decorative arrow that follows the disclosure state", () => {
    const source = readFileSync("components/money-widget-filters-button.tsx", "utf8");
    assert.match(source, /<svg/);
    assert.match(source, /aria-hidden/);
    assert.match(source, /expanded && "rotate-180"/);
  });

  it("uses the shared touch-friendly Filters & actions button", () => {
    const sharedSrc = readFileSync("components/money-widget-filters-button.tsx", "utf8");
    assert.match(sharedSrc, /min-h-11 w-fit max-w-full/);
    assert.match(sharedSrc, /<Button/);
    assert.equal(commandCenterSrc.match(/<MoneyWidgetFiltersButton/g)?.length, 2);
    assert.match(streamSrc, /<MoneyWidgetFiltersButton/);
    assert.match(reportsWidgetSrc, /<MoneyWidgetFiltersButton/);
    assert.match(readFileSync("components/money-workspace-settings.tsx", "utf8"), /<MoneyWidgetFiltersButton/);
  });

  it("uses inline calendar directly in Date range for From and To instead of native input[type=date]", () => {
    assert.doesNotMatch(analyticsFiltersSrc, /type="date"/);
    assert.match(analyticsFiltersSrc, /MoneyInlineDateRangeCalendar/);
    assert.doesNotMatch(analyticsFiltersSrc, /MoneyDatePicker/);
  });

  it("prevents View Transition snapshot stretching and double-animation on money-command-content", () => {
    assert.match(
      globalsCssSrc,
      /::view-transition-image-pair\(money-command-content\)[\s\S]*overflow:\s*clip/,
    );
    assert.match(
      globalsCssSrc,
      /::view-transition-old\(money-command-content\)[\s\S]*height:\s*auto/,
    );
    assert.match(globalsCssSrc, /@keyframes money-vt-out/);
    assert.match(globalsCssSrc, /@keyframes money-vt-in/);
    assert.match(
      commandCenterSrc,
      /viewTransitionName:\s*"money-command-content"/,
    );
    assert.match(commandCenterSrc, /\[contain:layout_style\]/);
    assert.match(microinteractionsSrc, /flushSync/);
  });
});

describe("Money entry and detail", () => {
  it("reuses MoneyQuickEntryFields inside the native entry form", () => {
    assert.match(commandCenterSrc, /<form[\s\S]*id=\{quickFormId\}[\s\S]*<MoneyQuickEntryFields/);
    assert.match(commandCenterSrc, /submitLabel="Save transaction"/);
  });

  it("opens details from the statement and toggles inline edit mode", () => {
    assert.match(streamSrc, /money\/transactions\/\$\{row.id\}/);
    assert.match(streamSrc, /<TransactionEditFormLazy/);
    assert.match(readFileSync("app/(shell)/money/transactions/[id]/page.tsx", "utf8"), /<MoneyStatementDetail/);
    assert.match(statementDetailSrc, /useState\(false\)/);
    assert.match(statementDetailSrc, /<Button[\s\S]*onClick=\{\(\) => setEditing\(true\)\}>Edit<\/Button>/);
    assert.match(
      statementDetailSrc,
      /aria-label="Edit transaction"[\s\S]*<TransactionEditForm[\s\S]*transactionId=\{id\}[\s\S]*variant="detail"[\s\S]*returnTo=\{returnTo\}[\s\S]*onClose=\{\(\) => setEditing\(false\)\}[\s\S]*onSaved=\{\(\) => setEditing\(false\)\}/,
    );
  });
});

it("keeps empty category sections visible and gives each section its own empty state", () => {
  const widget = commandCenterSrc.slice(
    commandCenterSrc.indexOf('aria-label="Categories"'),
    commandCenterSrc.indexOf('{intent.mode === "category-detail" ? ('),
  );
  assert.doesNotMatch(widget, /if \(items.length === 0\) return null/);
  assert.match(widget, /No matching income categories/);
  assert.match(widget, /No matching expense categories/);
});

it("shows actual cash flow before an explicitly labeled estimate", () => {
  assert.match(reportsWidgetSrc, /Actual cash flow[\s\S]*Cash flow estimate/);
  assert.doesNotMatch(reportsWidgetSrc, /Debt.Free Horizon|Debt Velocity|Portfolio Drift/);
  assert.match(reportsWidgetSrc, /Cash flow estimate unavailable/);
  assert.match(reportsWidgetSrc, /No monthly history/);
});

it("uses filter styling for Quick Add pickers and the transfer destination", () => {
  assert.match(commandCenterSrc, /<MoneyQuickEntryFields/);
  assert.match(commandCenterSrc, /destinationAccount=\{\{ selectedId: effectiveToAccountId/);
  const pickerSource = readFileSync("components/money-nl-input-bar.tsx", "utf8");
  assert.match(pickerSource, /label="To account" compact appearance=\{pickerAppearance\}[\s\S]*aria-label=\{`Date:/);
});

it("places the Quick Add Merchant picker in the shared More panel", () => {
  assert.match(commandCenterSrc, /moreDetails=\{\s*<MoneyTransactionMoreFields\s+merchantPicker=/);
});

it("reports retain the two core charts and group supporting charts under More insights", () => {
  assert.match(reportsWidgetSrc, /<SpendByCategoryCard[\s\S]*<MonthlyColumnsCard[\s\S]*>More insights</);
  assert.match(reportsWidgetSrc, /More insights[\s\S]*<MoneyFlowSankeyCard[\s\S]*<BudgetVsActualCard/);
});

it("settings and import use a flat page surface with loading counterparts", () => {
  const settings = readFileSync("components/money-workspace-settings.tsx", "utf8");
  const importer = readFileSync("components/money-settings/money-csv-import-wizard.tsx", "utf8");
  const importSkeleton = readFileSync("components/money-csv-import-wizard-skeleton.tsx", "utf8");
  assert.match(settings, /aria-label="Workspace and navigation" className="border-t border-border"/);
  assert.match(importer, /MONEY_CONTENT_PAGE/);
  assert.match(importSkeleton, /MONEY_CONTENT_PAGE/);
});

it("uses the selected account currency to enter and save an amount", () => {
  assert.match(commandCenterSrc, /const entryCurrency = selectedAccount\?\.currency \?\? defaultCurrency/);
  assert.match(commandCenterSrc, /parseMoneyEntryAmount\(effectiveAmount, entryCurrency\)/);
  assert.match(commandCenterSrc, /currency=\{entryCurrency\}/);
});

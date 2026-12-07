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
const globalsCssSrc = readFileSync(resolve("app/globals.css"), "utf8");
const microinteractionsSrc = readFileSync(
  resolve("lib/microinteractions.ts"),
  "utf8",
);
const analyticsFiltersSrc = readFileSync(
  resolve("components/analytics-filters.tsx"),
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

  it("reserves matching space for the input and mode badge during loading", () => {
    const html = renderToStaticMarkup(createElement(MoneyCommandCenterSkeleton));
    assert.match(html, /flex-1[^\"]*\"[^>]*><\/div><div[^>]*shrink-0[^>]*><\/div>/);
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

  it("keeps compact quick jumps and 44px ledger filter targets", () => {
    assert.match(commandCenterSrc, /min-h-9/);
    assert.match(streamSrc, /aria-label="Stream filter mode"[\s\S]*min-h-11/);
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
  it("uses @container and fluid cqi clamp padding with skeleton and foldable parity", () => {
    assert.match(commandCenterSrc, /@container\b/);
    assert.match(commandCenterSrc, /p-\[clamp\(0\.75rem,2\.5cqi,1\.25rem\)\]/);
    assert.doesNotMatch(commandCenterSrc, /p-3 sm:p-4/);
    assert.match(commandCenterSrc, /money-foldable-safe/);

    const html = renderToStaticMarkup(createElement(MoneyCommandCenterSkeleton));
    assert.match(html, /@container/);
    assert.match(html, /p-\[clamp\(0\.75rem,2\.5cqi,1\.25rem\)\]/);
    assert.doesNotMatch(skeletonSrc, /p-3 sm:p-4/);
    assert.match(html, /money-foldable-safe/);
  });

  it("wires withViewTransition and prefersReducedMotion with a single money-command-content wrapper", () => {
    assert.match(commandCenterSrc, /withViewTransition/);
    assert.match(commandCenterSrc, /prefersReducedMotion/);
    assert.match(
      commandCenterSrc,
      /viewTransitionName:\s*"money-command-content"/,
    );
  });

  it("registers global / and Cmd/Ctrl+K shortcut listener ignoring editable targets", () => {
    assert.match(commandCenterSrc, /window\.addEventListener\("keydown"/);
    assert.match(commandCenterSrc, /isContentEditable/);
    assert.match(commandCenterSrc, /metaKey \|\| e\.ctrlKey/);
    assert.match(commandCenterSrc, /getElementById\("money-command-input"\)/);
  });

  it("adapts quick-jump hit targets and discloses shortcut hints", () => {
    assert.match(commandCenterSrc, /\[@media\(pointer:coarse\)\]:min-h-11/);
    assert.match(commandCenterSrc, /<summary[^>]*>Command shortcuts<\/summary>/);
  });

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

  it("uses the same route navigation for every named widget", () => {
    assert.match(commandCenterSrc, /moneyHomeUrl\(chip.id\)/);
    assert.doesNotMatch(commandCenterSrc, /handleWidgetJump\(active \? "" : chip.command\)/);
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

describe("Money quick add and retired screens", () => {
  it("associates the original command input with a single native quick-add form", () => {
    assert.match(commandCenterSrc, /id="money-command-input"[\s\S]{0,180}form=/);
    assert.match(commandCenterSrc, /<form[\s\S]{0,300}onSubmit=/);
    assert.match(commandCenterSrc, /<MoneyNLInputBar[\s\S]{0,500}hideInput/);
  });

  it("opens the editor directly in the transaction row and retires the exact legacy pages", () => {
    assert.match(streamSrc, /<li key=\{row.id\}[\s\S]*<TransactionEditFormLazy/);
    assert.match(streamSrc, /else openEdit\(row.id\)/);
    assert.doesNotMatch(streamSrc, /Quick category|>\s*Full edit\s*</);
    const editor = readFileSync("components/transaction-edit-form.tsx", "utf8");
    assert.match(editor, /onClick=\{onDelete\}[\s\S]*?>\s*Delete\s*<[\s\S]*?onClick=\{onClose\}[\s\S]*?>\s*Cancel/);
    for (const path of [
      "app/(shell)/money/(tabs)/new/page.tsx",
      "app/(shell)/money/(tabs)/insights/page.tsx",
      "app/(shell)/money/(tabs)/settings/page.tsx",
      "app/(shell)/money/transactions/[id]/page.tsx",
    ]) {
      assert.match(readFileSync(path, "utf8"), /redirect\(/);
    }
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

it("offers direct entry and describes the recent ledger", () => {
  assert.match(commandCenterSrc, /Add transaction/);
  assert.match(commandCenterSrc, /Recent transactions/);
  assert.match(commandCenterSrc, /View all transactions/);
});

it("starts the Add transaction control neutral and exposes its pressed state", () => {
  assert.match(commandCenterSrc, /const \[quickAddPressed, setQuickAddPressed\] = useState\(false\)/);
  assert.match(commandCenterSrc, /<button\s+type="button"\s+onClick=\{handleQuickAddToggle\}\s+aria-pressed=\{quickAddPressed && quickAdd\}/);
});

it("uses filter styling for Quick Add pickers and the transfer destination", () => {
  assert.match(commandCenterSrc, /<MoneyNLInputBar\s+hideInput\s+pickerAppearance="filter"/);
  assert.match(commandCenterSrc, /<MoneyRowPicker kind="account" label="To account"[^>]*appearance="filter"/);
});

it("places the Quick Add Merchant picker in the shared More panel", () => {
  assert.match(commandCenterSrc, /moreDetails=\{\s*<MoneyTransactionMoreFields\s+merchantPicker=/);
});

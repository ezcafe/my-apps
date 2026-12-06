import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("settings creation follows the saved entries", () => {
  const budgets = read("components/money-settings/money-settings-budgets.tsx");
  const rules = read("components/money-settings/money-settings-rules.tsx");
  assert.match(budgets, /Active budgets[\s\S]*Add budget[\s\S]*onSubmit={saveBudget}/);
  assert.match(rules, /Saved \{meta.title[\s\S]*onSubmit={saveRule}/);
});

test("Money ZIP reports a partial result with imported counts", () => {
  const zip = read("components/feature-import-all-wizard.tsx");
  assert.match(zip, /Import partially completed/);
  assert.match(zip, /importedCounts/);
});

test("Bills and Savings reserve space for their summary", () => {
  for (const ledger of ["bills", "savings"]) {
    const loading = read(`app/(shell)/money/(tabs)/${ledger}/loading.tsx`);
    assert.match(loading, /showSummaryStats/);
  }
});

test("Reports explains partial months and retries breakdowns that could not load", () => {
  const reports = read("components/money-command-reports-widget.tsx");
  assert.match(reports, /includes partial months/);
  assert.match(reports, /const retryReports = \(\) => void reportsQuery\.refetch\(\)/);
  for (const section of ["distribution", "sankey", "overview", "budgets"]) {
    assert.match(
      reports,
      new RegExp(String.raw`hasSectionError\("${section}"\)[^<]*<ReportChartError[^>]*onRetry=\{retryReports\}`),
    );
  }
});

test("a change in the ledger scope resets pagination before building the query", () => {
  const stream = read("components/money-transaction-stream.tsx");
  assert.match(stream, /if \(pageScope !== currentPageScope\) \{\s*setPageScope\(currentPageScope\);\s*setPage\(1\);\s*\}[\s\S]*?moneyTransactionsQueryOptions/);
});

test("ZIP review shows readable names for the selected import sections", () => {
  assert.match(read("components/feature-import-all-wizard.tsx"), /<span>\{kindLabel\(k\)\}<\/span>/);
});

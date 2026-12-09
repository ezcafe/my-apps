import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import InvestmentsLoading from "@/app/(shell)/investments/loading";
import { MoneyLedgerTrendSkeleton } from "@/components/money-analytics-skeleton";

test("Investments route loading shows the embedded activity without ledger totals or trends", () => {
  const html = renderToStaticMarkup(createElement(InvestmentsLoading));
  const trendPlaceholder = renderToStaticMarkup(createElement(MoneyLedgerTrendSkeleton));

  assert.match(html, /aria-label="Loading summary"/);
  assert.match(html, /aria-label="Loading transactions"/);
  assert.ok(!html.includes('aria-label="Loading summary totals"'), "The embedded activity has no ledger totals");
  assert.ok(!html.includes(trendPlaceholder), "The embedded activity has no trend chart");
});

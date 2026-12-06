import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { AnalyticsStatCardId } from "@/components/analytics-stats";
import {
  MoneyDetailsToggle,
  moneyDetailsStatCardOrder,
  useMoneyDetailsDisclosure,
} from "@/components/money-details-disclosure";

describe("moneyDetailsStatCardOrder", () => {
  const full: AnalyticsStatCardId[] = ["expense", "net", "income", "savings"];

  it("omits savings when details are off", () => {
    assert.deepEqual(moneyDetailsStatCardOrder(full, false), [
      "expense",
      "net",
      "income",
    ]);
  });

  it("keeps savings when details are on", () => {
    assert.deepEqual(moneyDetailsStatCardOrder(full, true), full);
  });
});

describe("MoneyDetailsToggle a11y", () => {
  it("has an accessible Show/Hide more information name", () => {
    const off = renderToStaticMarkup(
      createElement(MoneyDetailsToggle, {
        showDetails: false,
        onToggle: () => {},
      }),
    );
    assert.match(off, /Show more information/);
    assert.doesNotMatch(off, /Show details/);
    assert.match(off, /type="button"/);

    const on = renderToStaticMarkup(
      createElement(MoneyDetailsToggle, {
        showDetails: true,
        onToggle: () => {},
      }),
    );
    assert.match(on, /Hide more information/);
    assert.doesNotMatch(on, /Hide details/);
  });
});

describe("/money transactions single Filters & actions disclosure (2036 unified)", () => {
  const pageSrc = readFileSync(
    resolve("components/money-transactions-page.tsx"),
    "utf8",
  );
  const streamSrc = readFileSync(
    resolve("components/money-transaction-stream.tsx"),
    "utf8",
  );
  const skeletonSrc = readFileSync(
    resolve("components/money-analytics-skeleton.tsx"),
    "utf8",
  );

  it("removes competing header Details toggle from MoneyTransactionsPage", () => {
    assert.doesNotMatch(pageSrc, /useMoneyDetailsDisclosure/);
    assert.doesNotMatch(pageSrc, /useMoneyDetailsHeaderActions/);
    const periodIdx = pageSrc.indexOf("<AnalyticsPeriodChip");
    assert.ok(periodIdx >= 0, "period chip present");
    const afterPeriod = pageSrc.slice(periodIdx);
    assert.doesNotMatch(afterPeriod, /<MoneyDetailsToggle/);
  });

  it("houses AnalyticsFiltersBar inside collapsed Filters & actions disclosure in MoneyTransactionStream", () => {
    assert.match(streamSrc, /<MoneyWidgetFiltersButton[\s\S]*expanded=\{actionsOpen\}/);
    assert.match(streamSrc, /useState\(false\)[\s\S]*actionsOpen|actionsOpen,\s*setActionsOpen\]\s*=\s*useState\(false\)/);
    assert.match(streamSrc, /actionsOpen\s*\?\s*\([\s\S]*<AnalyticsFiltersBar/);
  });

  it("does not clear applied filters when the disclosure is closed", () => {
    assert.match(pageSrc, /setApplied/);
    assert.doesNotMatch(
      pageSrc,
      /actionsOpen[\s\S]{0,80}setApplied\(/,
    );
  });

  it("ledger skeleton defaults to details-off (no filter bar; hairline summary strip + stream)", () => {
    assert.match(skeletonSrc, /MoneyLedgerPageSkeleton/);
    const ledgerFn = skeletonSrc.slice(
      skeletonSrc.indexOf("export function MoneyLedgerPageSkeleton"),
      skeletonSrc.indexOf("export function MoneyAnalyticsChartsSkeleton"),
    );
    assert.match(ledgerFn, /showFilters\s*=\s*false/);
    assert.match(ledgerFn, /showFilters\s*\?\s*<MoneyAnalyticsFiltersBarSkeleton/);
    assert.match(ledgerFn, /MoneyHairlineSummaryStripSkeleton/);
    assert.match(ledgerFn, /MoneyTransactionStreamSkeleton/);
  });

  it("ledger skeleton omits body Show more information ghost", () => {
    const ledgerFn = skeletonSrc.slice(
      skeletonSrc.indexOf("export function MoneyLedgerPageSkeleton"),
      skeletonSrc.indexOf("export function MoneyAnalyticsChartsSkeleton"),
    );
    assert.ok(
      ledgerFn.includes("AnalyticsPeriodChipSkeleton"),
      "period chip skeleton present",
    );
    assert.doesNotMatch(ledgerFn, /Show more information/);
    assert.doesNotMatch(ledgerFn, /MoneyDetailsToggle/);
  });

  it("transactions bootstrap skeleton omits body Show more information ghost", () => {
    const bootIdx = pageSrc.indexOf(
      "!workspaceReady && !bootstrapQuery.data && !bootstrapQuery.error",
    );
    assert.ok(bootIdx >= 0, "bootstrap early-return present");
    const bootBlock = pageSrc.slice(bootIdx, bootIdx + 900);
    assert.ok(
      bootBlock.includes("<MoneyLedgerPageSkeleton"),
      "reuses the ledger page skeleton that renders the period chip",
    );
    assert.doesNotMatch(bootBlock, /Show more information/);
    assert.doesNotMatch(bootBlock, /MoneyDetailsToggle/);
  });
});

describe("header-hosted MoneyDetailsToggle a11y (settle-gen 2)", () => {
  const disclosureSrc = readFileSync(
    resolve("components/money-details-disclosure.tsx"),
    "utf8",
  );

  it("registers MoneyDetailsToggle via header actions setter (same accessible names)", () => {
    assert.match(
      disclosureSrc,
      /useMoneyDetailsHeaderActions|useHeaderActionsSetter/,
    );
    assert.match(
      disclosureSrc,
      /<MoneyDetailsToggle[\s\S]*Show more information|set(?:Header)?Actions\([\s\S]*MoneyDetailsToggle/,
    );
  });
});

describe("useMoneyDetailsDisclosure remount default", () => {
  it("starts false (session-only)", () => {
    function Probe() {
      const [showDetails] = useMoneyDetailsDisclosure(false);
      return createElement("span", null, String(showDetails));
    }
    const html = renderToStaticMarkup(createElement(Probe));
    assert.match(html, />false</);
  });
});

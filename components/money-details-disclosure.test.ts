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

describe("/money transactions details wiring", () => {
  const pageSrc = readFileSync(
    resolve("components/money-transactions-page.tsx"),
    "utf8",
  );
  const skeletonSrc = readFileSync(
    resolve("components/money-analytics-skeleton.tsx"),
    "utf8",
  );
  const disclosureSrc = readFileSync(
    resolve("components/money-details-disclosure.tsx"),
    "utf8",
  );

  it("defaults showDetails off and registers toggle into header actions", () => {
    assert.match(pageSrc, /useMoneyDetailsDisclosure\(false\)/);
    assert.match(
      pageSrc,
      /useHeaderActionsSetter|useMoneyDetailsHeaderActions/,
    );
    // Body must not host the toggle after the period chip.
    const periodIdx = pageSrc.indexOf("<AnalyticsPeriodChip");
    assert.ok(periodIdx >= 0, "period chip present");
    const afterPeriod = pageSrc.slice(periodIdx);
    assert.doesNotMatch(afterPeriod, /<MoneyDetailsToggle/);
  });

  it("clears header actions on unmount", () => {
    const registerSrc = /useMoneyDetailsHeaderActions/.test(pageSrc)
      ? disclosureSrc
      : pageSrc;
    assert.match(
      registerSrc,
      /return\s*\(\)\s*=>\s*set(?:Header)?Actions\(null\)|return\s*\(\)\s*=>\s*\{\s*set(?:Header)?Actions\(null\)/,
    );
  });

  it("omits filter bar when details off; restores when on", () => {
    assert.match(
      pageSrc,
      /showDetails\s*\?\s*\([\s\S]*<AnalyticsFiltersBar|showDetails\s*&&\s*\([\s\S]*<AnalyticsFiltersBar|\{showDetails\s*\?\s*<AnalyticsFiltersBar/,
    );
  });

  it("hides savings KPI when details off via moneyDetailsStatCardOrder", () => {
    assert.match(pageSrc, /moneyDetailsStatCardOrder/);
  });

  it("does not clear applied filters when the bar is hidden", () => {
    // Applied state stays; hide only gates the bar mount.
    assert.match(pageSrc, /setApplied/);
    assert.doesNotMatch(
      pageSrc,
      /showDetails[\s\S]{0,80}setApplied\(pageDefaultFilters|!showDetails[\s\S]{0,120}setApplied\(/,
    );
  });

  it("ledger skeleton defaults to details-off (no filter bar; no savings slot)", () => {
    assert.match(skeletonSrc, /MoneyLedgerPageSkeleton/);
    const ledgerFn = skeletonSrc.slice(
      skeletonSrc.indexOf("export function MoneyLedgerPageSkeleton"),
      skeletonSrc.indexOf("export function MoneyAnalyticsChartsSkeleton"),
    );
    assert.match(ledgerFn, /showFilters\s*=\s*false/);
    assert.match(ledgerFn, /showFilters\s*\?\s*<MoneyAnalyticsFiltersBarSkeleton/);
    assert.match(ledgerFn, /showSavings=\{false\}/);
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
      bootBlock.includes("<AnalyticsPeriodChipSkeleton"),
      "period chip in bootstrap skeleton",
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

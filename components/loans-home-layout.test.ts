import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("Loans home uses the same table and section header in live and loading states", () => {
  const dashboard = readFileSync("components/loans-dashboard.tsx", "utf8");
  const skeleton = readFileSync("components/loans-page-skeleton.tsx", "utf8");

  for (const source of [dashboard, skeleton]) {
    assert.match(source, /<LoansHomeTable\b/);
    assert.match(source, /<LoansHomeTableHeader\b/);
  }
});

test("Loans home stretches the table and shares its visible filter layout with loading", () => {
  const table = readFileSync("components/loans-home-table.tsx", "utf8");
  const dashboard = readFileSync("components/loans-dashboard.tsx", "utf8");
  const skeleton = readFileSync("components/loans-page-skeleton.tsx", "utf8");

  assert.ok(table.includes("[&>table]:w-full"));
  assert.match(dashboard, /<LoansHomeFilters\b/);
  assert.match(skeleton, /<LoansHomeFilters\b/);
});

test("the pressed loan filter uses the Category picker chip and checkmark", () => {
  const table = readFileSync("components/loans-home-table.tsx", "utf8");

  assert.match(table, /moneyCompactChipCls\(selected === value\)/);
  assert.match(table, /<MoneyPickerCheck selected=\{selected === value\} compact/);
});

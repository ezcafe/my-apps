import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MoneyUsageQuickPick } from "@/components/money-usage-quick-pick";
import { MoneyUsageMultiQuickPick } from "@/components/money-usage-multi-quick-pick";
import { QUICK_PICK_N } from "@/lib/money-usage-quick-pick";

const items = [
  { id: "a", label: "Alpha", usageCount: 6 },
  { id: "b", label: "Bravo", usageCount: 5 },
  { id: "c", label: "Charlie", usageCount: 4 },
  { id: "d", label: "Delta", usageCount: 3 },
  { id: "e", label: "Echo", usageCount: 2 },
  { id: "f", label: "Foxtrot", usageCount: 1 },
];

describe("MoneyUsageQuickPick n prop", () => {
  it("forwards n=2 into top chips (length ≤ 2) and shows Other for overflow", () => {
    const html = renderToStaticMarkup(
      createElement(MoneyUsageQuickPick, {
        legend: "Account",
        ariaLabel: "Account",
        items,
        selectedId: "c",
        onSelect: () => {},
        otherLabel: "Other account",
        n: 2,
      }),
    );
    assert.match(html, /Alpha/);
    assert.match(html, /Bravo/);
    // Only two quick radios + Other; Charlie is the Other chip label, not a 3rd chip.
    const radioCount = (html.match(/role="radio"/g) ?? []).length;
    assert.equal(radioCount, 3);
    assert.match(html, /Charlie/);
    assert.doesNotMatch(html, /Delta|Echo|Foxtrot/);
  });

  it("defaults to QUICK_PICK_N when n is omitted", () => {
    const html = renderToStaticMarkup(
      createElement(MoneyUsageQuickPick, {
        legend: "Account",
        ariaLabel: "Account",
        items,
        selectedId: "a",
        onSelect: () => {},
        otherLabel: "Other account",
      }),
    );
    assert.match(html, /Alpha/);
    assert.match(html, /Echo/);
    assert.equal(QUICK_PICK_N, 5);
  });
});

describe("MoneyUsageMultiQuickPick n prop", () => {
  it("forwards n=2 into top chips and shows Other when itemCount > 2", () => {
    const html = renderToStaticMarkup(
      createElement(MoneyUsageMultiQuickPick, {
        legend: "Tags",
        ariaLabel: "Tags",
        items,
        value: ["c"],
        onChange: () => {},
        otherLabel: "Other tags",
        n: 2,
      }),
    );
    assert.match(html, /Alpha/);
    assert.match(html, /Bravo/);
    assert.doesNotMatch(html, /role="button"[^>]*>[\s\S]*Charlie/);
    assert.match(html, /Other tags|Charlie|1 selected/);
  });

  it("source accepts optional n and uses it for topUsageItems / overflow", () => {
    const src = readFileSync(
      resolve("components/money-usage-multi-quick-pick.tsx"),
      "utf8",
    );
    assert.match(src, /\bn\?:/);
    assert.match(src, /topUsageItems\(items,\s*n\)|topUsageItems\(items,\s*\w+/);
  });
});

describe("MoneyUsageQuickPick source n wiring", () => {
  it("accepts optional n and passes it to helpers", () => {
    const src = readFileSync(
      resolve("components/money-usage-quick-pick.tsx"),
      "utf8",
    );
    assert.match(src, /\bn\?:/);
    assert.match(src, /topUsageItems\(items,\s*n\)/);
    assert.match(src, /shouldShowOtherChip\(\{[\s\S]*n,/);
  });
});

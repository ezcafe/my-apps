import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MoneyQuickEntryFields } from "@/components/money-quick-entry-fields";
import { formatMoneyEntryAmount } from "@/lib/money-entry-amount";
import { parseTransactionNL } from "@/lib/money-nl-parser";
import { appendVndAmountSuffix } from "@/lib/vnd-amount-suffix";

function renderFields(overrides: Partial<Parameters<typeof MoneyQuickEntryFields>[0]> = {}) {
  return renderToStaticMarkup(
    createElement(MoneyQuickEntryFields, {
      amountMajor: "",
      onChangeAmount: () => {},
      currency: "VND",
      description: "",
      onChangeDescription: () => {},
      value: "",
      onChange: () => {},
      parsed: parseTransactionNL("", { accounts: [], categories: [], currency: "VND" }),
      kind: "expense",
      onSelectKind: () => {},
      categoryLabel: "",
      accountLabel: "Cash",
      dateLabel: "2026-12-25",
      categories: [],
      selectedCategoryId: "",
      onSelectCategory: () => {},
      accounts: [{ id: "acc-1", name: "Cash", type: "cash", balanceLabel: "100.000 ₫" }],
      selectedAccountId: "acc-1",
      onSelectAccount: () => {},
      dateValue: "2026-12-25",
      onChangeDate: () => {},
      onSubmitShortcut: () => {},
      submitLabel: "Save transaction",
      ...overrides,
    }),
  );
}

describe("MoneyQuickEntryFields", () => {
  it("composes appendVndAmountSuffix and formatMoneyEntryAmount for VND shortcuts", () => {
    assert.equal(formatMoneyEntryAmount(appendVndAmountSuffix("25", "000"), "VND"), "25.000");
    assert.equal(formatMoneyEntryAmount(appendVndAmountSuffix("25", "000000"), "VND"), "25.000.000");
    assert.equal(formatMoneyEntryAmount(appendVndAmountSuffix("25.000", "000"), "VND"), "25.000.000");
    assert.equal(appendVndAmountSuffix("", "000"), "");
  });

  it("renders disabled VND 000 and 000.000 chips as a sibling after </label> when amount is empty", () => {
    const html = renderFields({ currency: "VND", amountMajor: "" });
    const labelEnd = html.indexOf("</label>");
    const groupStart = html.indexOf('role="group"');
    assert.ok(labelEnd > 0, "Amount label closes before chip group");
    assert.ok(groupStart > labelEnd, "VND chip group is a sibling after </label>");
    assert.match(html, /aria-label="VND amount shortcuts"/);
    assert.match(html, /class="flex flex-wrap gap-3"/);
    assert.match(html, /title="Add 000"[^>]*disabled=""/);
    assert.match(html, /title="Add 000\.000"[^>]*disabled=""/);
    assert.match(html, /fx-hit-40/);
    assert.match(html, />000<\/button>/);
    assert.match(html, />000\.000<\/button>/);
  });

  it("enables VND shortcut chips when amount is non-empty and omits them for USD", () => {
    const vndHtml = renderFields({ currency: "VND", amountMajor: "25" });
    assert.match(vndHtml, /title="Add 000"/);
    assert.doesNotMatch(vndHtml, /title="Add 000"[^>]*disabled=""/);
    assert.doesNotMatch(vndHtml, /title="Add 000\.000"[^>]*disabled=""/);

    const usdHtml = renderFields({ currency: "USD", amountMajor: "25" });
    assert.doesNotMatch(usdHtml, /VND amount shortcuts/);
    assert.doesNotMatch(usdHtml, /title="Add 000"/);
  });

  it("uses shared MoneyNLInputBar statementEntry wiring and VND helper formatting", () => {
    const src = readFileSync(resolve("components/money-quick-entry-fields.tsx"), "utf8");
    assert.match(src, /<MoneyNLInputBar[\s\S]*statementEntry[\s\S]*hideInput[\s\S]*pickerAppearance="filter"[\s\S]*alwaysSearchAccounts/);
    assert.match(src, /formatMoneyEntryAmount\(appendVndAmountSuffix\(amountMajor,\s*suffix\),\s*currency\)/);
  });
});

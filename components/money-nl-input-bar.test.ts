import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MoneyNLInputBar } from "@/components/money-nl-input-bar";
import { moneyFilterPillCls } from "@/components/money-filter-chrome";
import { moneyCompactChipCls } from "@/lib/money-quick-pick-chip-cls";
import { MoneyRowPicker } from "@/components/money-row-picker";
import { MoneyInlineChips } from "@/components/money-inline-chips";
import { formatDateDDMMYYYY } from "@/lib/money-date-calendar";
import type { ParsedTransactionNL } from "@/lib/money-nl-parser";

const barSrc = readFileSync(
  resolve("components/money-nl-input-bar.tsx"),
  "utf8",
);

const EMPTY_PARSED: ParsedTransactionNL = {
  amountMajor: null,
  amountInput: "",
  kind: "expense",
  categoryId: null,
  categoryName: null,
  accountId: null,
  accountName: null,
  toAccountId: null,
  toAccountName: null,
  title: "",
  splitHint: null,
  currencyHint: null,
};

describe("formatDateDDMMYYYY", () => {
  it("formats YYYY-MM-DD as DD/MM/YYYY", () => {
    assert.equal(formatDateDDMMYYYY("2026-12-03"), "03/12/2026");
    assert.equal(formatDateDDMMYYYY("2025-01-09"), "09/01/2025");
  });

  it("falls back to original string for non-ISO input", () => {
    assert.equal(formatDateDDMMYYYY("Today"), "Today");
    assert.equal(formatDateDDMMYYYY(""), "");
  });
});

describe("MoneyNLInputBar pill labels & inline pickers", () => {
  it("renders pill labels without Category:/Account:/Date: prefixes and formats Date as DD/MM/YYYY", () => {
    const html = renderToStaticMarkup(
      createElement(MoneyNLInputBar, {
        value: "",
        onChange: () => {},
        parsed: EMPTY_PARSED,
        kind: "expense",
        onSelectKind: () => {},
        amountMajor: "",
        onChangeAmount: () => {},
        currency: "USD",
        categoryLabel: "Dining",
        accountLabel: "Checking",
        dateLabel: "2026-12-03",
        categories: [{ id: "c1", name: "Dining", budgetPct: 45 }],
        selectedCategoryId: "c1",
        onSelectCategory: () => {},
        accounts: [{ id: "a1", name: "Checking", balanceLabel: "$1,200" }],
        selectedAccountId: "a1",
        onSelectAccount: () => {},
        dateValue: "2026-12-03",
        onChangeDate: () => {},
        onSubmitShortcut: () => {},
        moreDetails: null,
        moreOpen: false,
        onMoreOpenChange: () => {},
        submitting: false,
        submitDisabled: false,
      }),
    );

    assert.doesNotMatch(html, />Category:</);
    assert.doesNotMatch(html, />Account:</);
    assert.doesNotMatch(html, />Date:</);
    assert.match(html, />Dining</);
    assert.match(html, />Checking</);
    assert.match(html, />03\/12\/2026<\/span><\/button><button[^>]*aria-expanded="false"[^>]*>.*?More<\/span>/);
    assert.match(html, /aria-label="Category: Dining"/);
    assert.match(html, /aria-label="Account: Checking"/);
    assert.match(html, /aria-label="Date: 03\/12\/2026"/);
    assert.match(html, /<button[^>]*aria-expanded="false"[^>]*aria-label="Date: 03\/12\/2026"/);
  });

  it("uses mutually exclusive panels with expanded state on each picker pill", () => {
    assert.match(
      barSrc,
      /type ActivePanel = "keypad" \| "category" \| "account" \| "date" \| "more" \| null/,
    );
    assert.match(barSrc, /const activePanel = moreOpen \? "more" : pickerPanel/);
    assert.match(barSrc, /aria-expanded=\{moreOpen\}/);
    assert.match(barSrc, /aria-label="More details"/);
    assert.doesNotMatch(barSrc, /keypadOpen/);

    assert.match(barSrc, /aria-expanded=\{activePanel === "keypad"\}/);
    assert.match(barSrc, /open=\{activePanel === "category"\}/);
    assert.match(barSrc, /open=\{activePanel === "account"\}/);
    assert.match(barSrc, /aria-expanded=\{activePanel === "date"\}/);

    assert.match(barSrc, /aria-label="Tactile numeric keypad"/);
    assert.match(barSrc, /MoneyRowPicker kind="category"/);
    assert.match(barSrc, /MoneyRowPicker kind="account"/);
    assert.match(barSrc, /<MoneyEntryCalendar value=\{effectiveDate\}/);
  });

  it("keeps picker panels in the transaction layout", () => {
    const picker = readFileSync(resolve("components/money-row-picker.tsx"), "utf8");
    assert.doesNotMatch(picker, /<Modal|<Popover/);
    assert.match(picker, /aria-controls=\{open \? panelId/);
  });

  it("renders inline Account and Category suggestion chips when typing partial text", () => {
    const html = renderToStaticMarkup(
      createElement(MoneyNLInputBar, {
        value: "groc tech",
        onChange: () => {},
        parsed: EMPTY_PARSED,
        kind: "expense",
        onSelectKind: () => {},
        amountMajor: "",
        onChangeAmount: () => {},
        currency: "USD",
        categoryLabel: "Auto",
        accountLabel: "Default",
        dateLabel: "2026-12-03",
        categories: [
          { id: "c1", name: "Groceries" },
          { id: "c2", name: "Dining" },
        ],
        selectedCategoryId: "",
        onSelectCategory: () => {},
        accounts: [
          { id: "a1", name: "Techcombank" },
          { id: "a2", name: "Checking" },
        ],
        selectedAccountId: "",
        onSelectAccount: () => {},
        dateValue: "2026-12-03",
        onChangeDate: () => {},
        onSubmitShortcut: () => {},
        moreDetails: null,
        moreOpen: false,
        onMoreOpenChange: () => {},
        submitting: false,
        submitDisabled: false,
      }),
    );

    assert.match(html, /aria-label="Suggested matches"/);
    assert.match(html, /aria-label="Suggest category: Groceries"/);
    assert.match(html, /aria-label="Suggest account: Techcombank"/);
    assert.doesNotMatch(html, /Suggest category: Dining/);
    assert.doesNotMatch(html, /Suggest account: Checking/);
    assert.match(barSrc, /onSelectCategory\(cat\.id\)/);
    assert.match(barSrc, /onSelectAccount\(acc\.id\)/);
  });
});

it("uses one height for keypad and calendar toolbar buttons", () => {
  assert.match(barSrc, /const toolbarButtonCls = "h-11"/);
  const calendar = readFileSync(resolve("components/money-entry-calendar.tsx"), "utf8");
  assert.match(calendar, /const toolbarButtonCls = "h-11"/);
  assert.equal((calendar.match(/toolbarButtonCls/g) ?? []).length, 5);
});

it("shows only the three highest-usage choices before search", () => {
  const items = [1, 5, 2, 4, 3].map((usageCount) => ({
    id: String(usageCount), label: `Choice ${usageCount}`, usageCount,
  }));
  const html = renderToStaticMarkup(createElement(MoneyInlineChips, {
    items: [...items, { id: "", label: "Auto", usageCount: 0 }],
    selectedIds: ["1"],
    onSelect: () => {},
    topThree: true,
  }));
  assert.deepEqual([...html.matchAll(/data-money-chip-id="([^"]*)"/g)].map((match) => match[1]), ["5", "4", "3"]);
  assert.match(html, /\+2 more items available<\/p>.*type="search"/);
  assert.match(html, /aria-describedby=/);
});

it("shows category search even when all choices fit in the chip group", () => {
  const html = renderToStaticMarkup(createElement(MoneyInlineChips, {
    ariaLabel: "Filter by categories",
    items: [{ id: "food", label: "Food" }],
    selectedIds: [],
    onSelect: () => {},
    alwaysSearch: true,
    searchLabel: "Search categories…",
  }));
  assert.match(html, /type="search"/);
  assert.match(html, /aria-label="Search categories…"/);
});


it("shows search in quick-add account pickers even with one account", () => {
  const html = renderToStaticMarkup(createElement(MoneyRowPicker, {
    kind: "account",
    label: "Account",
    rows: [{ id: "cash", label: "Cash" }],
    selectedId: "cash",
    onSelect: () => {},
    open: true,
    alwaysSearch: true,
  }));
  assert.match(html, /role="combobox"/);
  assert.match(html, /aria-label="Search accounts"/);
});

it("gives category names and account names more emphasis than picker details", () => {
  const category = renderToStaticMarkup(createElement(MoneyRowPicker, {
    kind: "category",
    label: "Category",
    rows: [{ id: "food", label: "Food", group: "Necessities" }],
    selectedId: "food",
    onSelect: () => {},
    appearance: "filter",
    open: true,
  }));
  assert.match(category, /text-inherit">Food<\/span><span class="text-\[0\.875em\] font-normal text-muted"> · Necessities<\/span>/);

  const account = renderToStaticMarkup(createElement(MoneyRowPicker, {
    kind: "account",
    label: "Account",
    rows: [{ id: "cash", label: "Cash", detail: "₫150,000" }],
    selectedId: "cash",
    onSelect: () => {},
    appearance: "filter",
    open: true,
  }));
  assert.match(account, /text-inherit">Cash<\/span><\/span><span class="text-end text-\[0\.875em\] font-normal text-muted">₫150,000<\/span>/);
});

it("uses the same label hierarchy in inline filter chips", () => {
  const html = renderToStaticMarkup(createElement(MoneyInlineChips, {
    items: [{ id: "food", label: "Food", description: "Necessities" }],
    selectedIds: ["food"],
    onSelect: () => {},
  }));
  assert.match(html, /text-inherit">Food<\/span><span class="text-\[0\.875em\] font-normal text-muted"> · Necessities<\/span>/);
});

it("shares the expense button styling with filter and transaction picker triggers", () => {
  for (const active of [false, true]) {
    assert.ok(moneyFilterPillCls(active).startsWith(moneyCompactChipCls(active)));
  }
});

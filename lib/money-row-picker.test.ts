import assert from "node:assert/strict";
import { test } from "node:test";
import { moneyPickerGroups } from "./money-row-picker";

const items = [
  { id: "", label: "Auto" },
  { id: "coffee", label: "Cà phê", group: "Food & Drink", usageCount: 8 },
  { id: "groceries", label: "Groceries", group: "Food & Drink" },
  { id: "rent", label: "Rent", group: "Home" },
];

test("the fixed choice stays visible and parent names and accents are searchable", () => {
  const ids = (query: string) =>
    moneyPickerGroups(items, "rent", query, "category").flatMap((group) => group.items.map((item) => item.id));
  assert.deepEqual(ids("food"), ["", "coffee", "groceries"]);
  assert.deepEqual(ids("ca phe"), ["", "coffee"]);
  assert.deepEqual(ids("missing"), [""]);
});

test("frequently used options are shown once and the selected account comes first", () => {
  const category = moneyPickerGroups(items, "rent", "", "category");
  assert.deepEqual(category.map((group) => group.items.map((item) => item.id)), [[""], ["coffee"], ["groceries"], ["rent"]]);
  const account = moneyPickerGroups(items.slice(1), "rent", "", "account");
  assert.deepEqual(account.flatMap((group) => group.items.map((item) => item.id)), ["rent", "coffee", "groceries"]);
});

test("recent picks are scoped to available choices and listed once", () => {
  const groups = moneyPickerGroups(items, "", "", "merchant", ["removed", "rent", "coffee", "rent"]);
  assert.deepEqual(groups[1], {
    label: "Recent",
    items: [items[3], items[1]],
  });
  assert.deepEqual(groups.flatMap((group) => group.items.map((item) => item.id)), ["", "rent", "coffee", "groceries"]);
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as categoryUi from "@/lib/money-category-ui";

describe("Money widget category order", () => {
  const food = { id: "food", name: "Food", kind: "expense", parentId: null } as const;
  const transit = { id: "transit", name: "Transit", kind: "expense", parentId: null } as const;
  const bus = { id: "bus", name: "Bus", kind: "expense", parentId: transit.id } as const;
  const lunch = { id: "lunch", name: "Lunch", kind: "expense", parentId: food.id } as const;
  const taxi = { id: "taxi", name: "Taxi", kind: "expense", parentId: transit.id } as const;
  const coffee = { id: "coffee", name: "Coffee", kind: "expense", parentId: food.id } as const;

  it("keeps siblings together even when search hides their parents", () => {
    const visible = [bus, lunch, taxi, coffee];
    const byId = categoryUi.moneyCategoryById([...visible, food, transit]);
    const result = categoryUi.sortMoneyCategoriesByParent(visible, byId);
    assert.deepEqual(result.map(({ id }) => id), ["coffee", "lunch", "bus", "taxi"]);
    assert.deepEqual(visible.map(({ id }) => id), ["bus", "lunch", "taxi", "coffee"]);
  });

  it("keeps a root with its children and retains a missing-parent category", () => {
    const orphan = { id: "orphan", name: "Misc", kind: "expense", parentId: "missing" } as const;
    const rows = [taxi, orphan, lunch, food, transit];
    const result = categoryUi.sortMoneyCategoriesByParent(rows, categoryUi.moneyCategoryById(rows));
    assert.deepEqual(result.map(({ id }) => id), ["food", "lunch", "orphan", "transit", "taxi"]);
  });
});

it("finds categories by parent name and filters a parent with its children", () => {
  const rows: categoryUi.MoneyCategoryRow[] = [
    { id: "food", name: "Café", kind: "expense", parentId: null },
    { id: "lunch", name: "Lunch", kind: "expense", parentId: "food" },
    { id: "pay", name: "Salary", kind: "income", parentId: null },
  ];
  assert.deepEqual(categoryUi.filterMoneyWidgetCategories(rows, "cafe", "all", "").map((row) => row.id), ["food", "lunch"]);
  assert.deepEqual(categoryUi.filterMoneyWidgetCategories(rows, "", "expense", "food").map((row) => row.id), ["food", "lunch"]);
  assert.deepEqual(categoryUi.filterMoneyWidgetCategories(rows, "", "income", "food"), []);
});

it("keeps a nested category branch together when its root is filtered out", () => {
  const root = { id: "food", name: "Food", kind: "expense", parentId: null } as const;
  const meals = { id: "meals", name: "Meals", kind: "expense", parentId: "food" } as const;
  const lunch = { id: "lunch", name: "Lunch", kind: "expense", parentId: "meals" } as const;
  const gas = { id: "gas", name: "Gas", kind: "expense", parentId: null } as const;
  const rows = [lunch, gas, meals];
  assert.deepEqual(
    categoryUi.sortMoneyCategoriesByParent(rows, categoryUi.moneyCategoryById([...rows, root])).map(({ id }) => id),
    ["meals", "lunch", "gas"],
  );
});

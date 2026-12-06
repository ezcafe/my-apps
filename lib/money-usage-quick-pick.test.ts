import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isOtherSelection,
  otherChipLabel,
  quickPickIds,
  shouldShowOtherChip,
  topUsageItems,
  type UsageRankedItem,
} from "@/lib/money-usage-quick-pick";

const items: UsageRankedItem[] = [
  { id: "a", label: "Alpha", usageCount: 3 },
  { id: "b", label: "Bravo", usageCount: 2 },
  { id: "c", label: "Charlie", usageCount: 1 },
];

const pinned: UsageRankedItem[] = [
  { id: "__new__", label: "Create new symbol" },
];

describe("topUsageItems", () => {
  it("keeps input order when usage ties (Baby care+growth chips)", () => {
    // Equal usage must not re-sort by label — Weight stays in the quick row.
    const tied: UsageRankedItem[] = [
      { id: "feed", label: "Feed", usageCount: 0 },
      { id: "sleep", label: "Sleep", usageCount: 0 },
      { id: "diaper", label: "Diaper", usageCount: 0 },
      { id: "weight", label: "Weight", usageCount: 0 },
      { id: "height", label: "Height", usageCount: 0 },
      { id: "head", label: "Head", usageCount: 0 },
      { id: "temperature", label: "Temperature", usageCount: 0 },
      { id: "medication", label: "Medication", usageCount: 0 },
    ];
    assert.deepEqual(
      topUsageItems(tied, 5).map((i) => i.id),
      ["feed", "sleep", "diaper", "weight", "height"],
    );
  });

  it("still ranks higher usage before lower usage", () => {
    assert.deepEqual(
      topUsageItems(items, 2).map((i) => i.id),
      ["a", "b"],
    );
  });
});

describe("shouldShowOtherChip", () => {
  it("hides Other when there are at most 5 items and nothing is pinned", () => {
    assert.equal(shouldShowOtherChip({ itemCount: 3 }), false);
    assert.equal(shouldShowOtherChip({ itemCount: 5 }), false);
  });

  it("shows Other when the list overflows", () => {
    assert.equal(shouldShowOtherChip({ itemCount: 6 }), true);
  });

  it("shows Other at compact N when itemCount exceeds n=2", () => {
    assert.equal(shouldShowOtherChip({ itemCount: 3, n: 2 }), true);
    assert.equal(shouldShowOtherChip({ itemCount: 2, n: 2 }), false);
  });

  it("shows Other when pinned actions exist even with a short list", () => {
    assert.equal(shouldShowOtherChip({ itemCount: 2, pinnedCount: 1 }), true);
    assert.equal(shouldShowOtherChip({ itemCount: 0, pinnedCount: 1 }), true);
  });

  it("shows Other in compact mode", () => {
    assert.equal(shouldShowOtherChip({ itemCount: 1, compact: true }), true);
  });
});

describe("Other helpers at n=2", () => {
  const six: UsageRankedItem[] = [
    { id: "a", label: "Alpha", usageCount: 6 },
    { id: "b", label: "Bravo", usageCount: 5 },
    { id: "c", label: "Charlie", usageCount: 4 },
    { id: "d", label: "Delta", usageCount: 3 },
    { id: "e", label: "Echo", usageCount: 2 },
    { id: "f", label: "Foxtrot", usageCount: 1 },
  ];
  const quick = topUsageItems(six, 2);
  const quickIds = quickPickIds(quick);

  it("topUsageItems(items, 2) returns length ≤ 2", () => {
    assert.equal(quick.length, 2);
    assert.deepEqual(
      quick.map((i) => i.id),
      ["a", "b"],
    );
  });

  it("treats an id outside the top 2 as Other (selection stays via Other)", () => {
    assert.equal(isOtherSelection("c", quickIds, six.length, 2), true);
    assert.equal(isOtherSelection("a", quickIds, six.length, 2), false);
    assert.equal(
      otherChipLabel("c", six, quickIds, six.length, "Other", 2),
      "Charlie",
    );
  });
});

describe("isOtherSelection with pinned items", () => {
  const quick = topUsageItems(items, 5);
  const quickIds = quickPickIds(quick);
  const pinnedIds = new Set(pinned.map((i) => i.id));

  it("treats a pinned id as Other even when chips fit", () => {
    assert.equal(
      isOtherSelection("__new__", quickIds, items.length, 5, false, pinnedIds),
      true,
    );
  });

  it("does not treat a quick chip as Other when pins only add the overflow chip", () => {
    assert.equal(
      isOtherSelection("a", quickIds, items.length, 5, false, pinnedIds),
      false,
    );
  });
});

describe("otherChipLabel with pinned items", () => {
  const quick = topUsageItems(items, 5);
  const quickIds = quickPickIds(quick);

  it("shows the pinned label when that action is selected", () => {
    assert.equal(
      otherChipLabel(
        "__new__",
        [...items, ...pinned],
        quickIds,
        items.length,
        "Other symbol",
        5,
        false,
        pinned,
      ),
      "Create new symbol",
    );
  });
});

it("keeps the selected choice after the most used chip choices", async () => {
  const { visibleMoneyChipItems } = await import("./money-usage-quick-pick");
  const choices = [
    { id: "rare", label: "Rare" },
    { id: "first", label: "First", usageCount: 4 },
    { id: "second", label: "Second", usageCount: 4 },
  ];
  assert.deepEqual(
    visibleMoneyChipItems(choices, choices, ["rare"], 2).map(({ id }) => id),
    ["first", "second", "rare"],
  );
});

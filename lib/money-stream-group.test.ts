import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  filterStreamMode,
  formatStreamTime,
  groupTransactionsByDate,
  type StreamRowInput,
} from "@/lib/money-stream-group";

const ROWS: StreamRowInput[] = [
  {
    id: "1",
    kind: "expense",
    amountMinor: 2500,
    occurredAt: "2026-12-02T12:00:00.000Z",
    categoryId: "cat-food",
    accountId: "acc-1",
    merchantName: "Chipotle",
  },
  {
    id: "2",
    kind: "income",
    amountMinor: 10000,
    occurredAt: "2026-12-02T09:00:00.000Z",
    categoryId: "cat-sal",
    accountId: "acc-1",
    notes: "Bonus",
    recurrenceId: "rec-1",
  },
  {
    id: "3",
    kind: "expense",
    amountMinor: 1200,
    occurredAt: "2026-12-01T15:00:00.000Z",
    categoryId: null,
    accountId: "acc-1",
    notes: "Unreviewed coffee",
  },
  {
    id: "4",
    kind: "transfer",
    amountMinor: 5000,
    occurredAt: "2026-11-28T10:00:00.000Z",
    categoryId: null,
    accountId: "acc-1",
    notes: "Move to savings",
  },
];

describe("money-stream-group", () => {
  it("groups transactions chronologically by date and calculates daily net delta", () => {
    const groups = groupTransactionsByDate(ROWS, "2026-12-02");
    assert.equal(groups.length, 3);
    assert.equal(groups[0]?.label, "Today");
    assert.equal(groups[0]?.netMinor, 7500);
    assert.equal(groups[0]?.items.length, 2);

    assert.equal(groups[1]?.label, "Yesterday");
    assert.equal(groups[1]?.netMinor, -1200);

    assert.equal(groups[2]?.dateKey, "2026-11-28");
    assert.equal(groups[2]?.netMinor, 0);
  });

  it("filters by All, Needs Review, Recurring, and search text", () => {
    assert.equal(filterStreamMode(ROWS, "all").length, 4);

    const needsReview = filterStreamMode(ROWS, "needs_review");
    assert.deepEqual(
      needsReview.map((r) => r.id),
      ["3"],
    );

    const recurring = filterStreamMode(ROWS, "recurring");
    assert.deepEqual(
      recurring.map((r) => r.id),
      ["2"],
    );

    const searched = filterStreamMode(ROWS, "all", "chipotle");
    assert.deepEqual(
      searched.map((r) => r.id),
      ["1"],
    );
  });
});

it("orders by the actual timestamp across offsets and breaks ties by ID", () => {
  const rows = [
    { ...ROWS[0], id: "a", occurredAt: "2026-12-02T02:00:00+07:00" },
    { ...ROWS[0], id: "b", occurredAt: "2026-12-01T23:00:00Z" },
    { ...ROWS[0], id: "c", occurredAt: "2026-12-01T23:00:00Z" },
  ];
  const groups = groupTransactionsByDate(rows, "2026-12-02");
  assert.deepEqual(groups.flatMap(({ items }) => items.map(({ id }) => id)), ["c", "b", "a"]);
});

it("formatStreamTime formats UTC HH:mm and handles offset & invalid timestamps", () => {
  assert.equal(formatStreamTime("2026-12-28T14:15:00.000Z"), "14:15");
  assert.equal(formatStreamTime("2026-12-02T02:00:00+07:00"), "19:00");
  assert.equal(formatStreamTime("bad-date"), "");
});

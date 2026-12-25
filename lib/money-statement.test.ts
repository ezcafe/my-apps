import assert from "node:assert/strict";
import { test } from "node:test";
import { moneyStatementMonth, moneyStatementLedgerHref, moneyLedgerPage, moneyLedgerPageHref } from "./money-statement";

test("the selected month follows the local calendar and rejects malformed periods", () => {
  assert.equal(moneyStatementMonth("2024-02").toDate, "2024-02-29");
  assert.equal(moneyStatementMonth("2026-13", new Date(2027, 0, 1)).fromDate, "2027-01-01");
});

test("View all keeps the Spending scope and selected month", () => {
  assert.equal(moneyStatementLedgerHref("2026-12"), "/money/transactions?scope=spending&month=2026-12");
});

test("detail accepts only an internal Money ledger return", async () => {
  const { moneyDetailReturn } = await import("./money-statement");
  assert.equal(moneyDetailReturn("/money?month=2026-12"), "/money?month=2026-12");
  assert.equal(moneyDetailReturn("//example.com/money"), "/money/transactions");
  assert.equal(moneyDetailReturn("/money/settings"), "/money/transactions");
});

test("aggregate account scope intersects the report selection with its currency", async () => {
  const { moneyCurrencyAccountScope } = await import("./money-statement");
  const accounts = [{ id: "cash", currency: "VND" }, { id: "bank", currency: "USD" }];
  const result = moneyCurrencyAccountScope("accountIds=cash&accountIds=bank&from=1", accounts, "VND");
  assert.deepEqual(new URLSearchParams(result ?? "").getAll("accountIds"), ["cash"]);
  assert.equal(new URLSearchParams(result ?? "").get("from"), "1");
  assert.equal(moneyCurrencyAccountScope("accountIds=bank", accounts, "VND"), null);
});

test("ledger detail return round-trips applied calendar dates and dimensions", async () => {
  const { moneyLedgerFilters, moneyLedgerReturnHref } = await import("./money-statement");
  const filters = moneyLedgerFilters("month=2026-12&fromDate=2026-12-04&toDate=2026-12-08&accountIds=cash&kinds=expense&kinds=invalid");
  const href = moneyLedgerReturnHref(filters, "2026-12", true);
  assert.ok(href.startsWith("/money/transactions?"));
  assert.equal(new URL(href, "https://money.invalid").searchParams.get("scope"), "spending");
  assert.deepEqual(moneyLedgerFilters(href.split("?")[1]), filters);
  assert.deepEqual(filters.kinds, ["expense"]);
  assert.equal(filters.fromDate, "2026-12-04");
});

import { formatMoneyEntryAmount, parseMoneyEntryAmount } from "@/lib/money-entry-amount";

test("formats Vietnamese grouping and expands amount shorthand", () => {
  for (const raw of ["100000", "100k", "100.000"]) {
    assert.equal(formatMoneyEntryAmount(raw, "VND"), "100.000");
    assert.equal(parseMoneyEntryAmount(raw, "VND"), 100000);
  }
  assert.equal(formatMoneyEntryAmount("1.5m", "VND"), "1.500.000");
  assert.equal(parseMoneyEntryAmount("2B", "VND"), 2000000000);
  assert.equal(parseMoneyEntryAmount("1,250.50", "USD"), 125050);
  assert.equal(parseMoneyEntryAmount("100kabc", "VND"), null);
});

test("validates ledger pages and preserves filters in page links", () => {
  assert.equal(moneyLedgerPage("2"), 2);
  for (const value of [null, "0", "-1", "2.5", "NaN", "99999999999999999"]) {
    assert.equal(moneyLedgerPage(value), 1);
  }
  const href = "/money/transactions?scope=spending&month=2026-12";
  assert.equal(moneyLedgerPageHref(href, 2), href + "&page=2");
  assert.equal(moneyLedgerPageHref(href + "&page=2", 1), href);
});

test("investment activity details return to the investments home", async () => {
  const { moneyDetailReturn } = await import("./money-statement");
  assert.equal(moneyDetailReturn("/investments"), "/investments");
  assert.equal(moneyDetailReturn("/investments/settings"), "/money/transactions");
  assert.equal(moneyDetailReturn("/investments-extra"), "/money/transactions");
});

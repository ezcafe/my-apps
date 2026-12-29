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

test("[unit] moneyStatementMonthChoices builds 24 months descending and appends older selected month", async () => {
  const { moneyStatementMonthChoices } = await import("./money-statement");

  const now = new Date(2026, 11, 29);
  const withOlder = moneyStatementMonthChoices("2022-05", now);
  assert.equal(withOlder.length, 25);
  assert.deepEqual(withOlder[0], { id: "2026-12", label: "December 2026" });
  assert.deepEqual(withOlder[23], { id: "2025-01", label: "January 2025" });
  assert.deepEqual(withOlder[24], { id: "2022-05", label: "May 2022" });

  const withRecent = moneyStatementMonthChoices("2026-10", now);
  assert.equal(withRecent.length, 24);
  assert.deepEqual(withRecent[2], { id: "2026-10", label: "October 2026" });
  assert.equal(withRecent.filter((item) => item.id === "2026-10").length, 1);

  for (const invalid of [null, undefined, "", "2026-13", "2026-00", "bad"]) {
    const fallback = moneyStatementMonthChoices(invalid, now);
    assert.equal(fallback.length, 24);
    assert.deepEqual(fallback[0], { id: "2026-12", label: "December 2026" });
  }
});

test("[unit] moneyYesterdayBounds and moneyYesterdayActivityQuery target local yesterday across month/year rollover with spending scope", async () => {
  const {
    moneyYesterdayBounds,
    moneyYesterdayActivityQuery,
    MONEY_YESTERDAY_ACTIVITY_EMPTY,
  } = await import("./money-statement");

  assert.deepEqual(moneyYesterdayBounds(new Date(2027, 0, 1, 0, 15)), {
    fromDate: "2026-12-31",
    toDate: "2026-12-31",
  });
  assert.deepEqual(moneyYesterdayBounds(new Date(2026, 2, 1, 12, 0)), {
    fromDate: "2026-02-28",
    toDate: "2026-02-28",
  });

  const query = moneyYesterdayActivityQuery(new Date(2026, 11, 29, 9, 0));
  const params = new URLSearchParams(query);
  assert.equal(params.get("from"), new Date(2026, 11, 28, 0, 0, 0, 0).toISOString());
  assert.equal(params.get("to"), new Date(2026, 11, 28, 23, 59, 59, 999).toISOString());
  assert.deepEqual(params.getAll("excludeAccountTypes"), [
    "savings",
    "investment",
    "loan",
  ]);

  assert.deepEqual(MONEY_YESTERDAY_ACTIVITY_EMPTY, {
    title: "No transactions yesterday",
    description: "Clean slate — zero spending activity yesterday.",
    icon: "achievement",
    accentChartIndex: 0,
    tone: "achievement",
  });
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { assertInvestmentPortfolioRange } from "./portfolio-series";
import { refreshQuoteBatch } from "./quotes";

test("portfolio accepts real dates and rejects invalid or unbounded spans", () => {
  assert.doesNotThrow(() => assertInvestmentPortfolioRange("2024-02-29", "2026-12-06"));
  for (const [from, to] of [
    ["2026-02-29", "2026-03-02"],
    ["2026-3-01", "2026-03-02"],
    ["2026-03-02", "2026-03-01"],
    ["2000-01-01", "2026-12-06"],
  ]) {
    assert.throws(() => assertInvestmentPortfolioRange(from, to), /Invalid portfolio date range/);
  }
});

test("quote batches release discovery before vendor calls and deduplicate symbols", async () => {
  const calls: string[] = [];
  let discoveryOpen = false;
  const updated = await refreshQuoteBatch(
    async () => {
      discoveryOpen = true;
      try {
        return [
          { id: "one", currency: "USD", yahooSymbol: "TEST" },
          { id: "two", currency: "USD", yahooSymbol: "TEST" },
        ];
      } finally {
        discoveryOpen = false;
      }
    },
    async (rows) => {
      calls.push("persist");
      assert.deepEqual(rows.map((row) => row.instrumentId), ["one", "two"]);
      return rows.length;
    },
    async (symbols) => {
      assert.equal(discoveryOpen, false);
      assert.deepEqual(symbols, ["TEST"]);
      calls.push("vendor");
      return new Map([["TEST", {
        symbol: "TEST", priceMajor: 1, currency: "USD", asOf: new Date(0),
      }]]);
    },
  );
  assert.equal(updated, 2);
  assert.deepEqual(calls, ["vendor", "persist"]);
});

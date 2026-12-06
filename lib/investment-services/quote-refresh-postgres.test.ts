import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import postgres from "postgres";
import { isDbTransactionBound, runInWorkspace } from "@/db";
import { getStoredInvestmentFxRates, refreshAllWorkspaceQuotesCron } from "./quotes";

const adminUrl = process.env.QUOTE_TEST_ADMIN_URL;

test("quote cron claims once and calls vendors outside PostgreSQL transactions", {
  skip: adminUrl ? false : "requires a disposable migrated PostgreSQL database",
}, async () => {
  const admin = postgres(adminUrl!, { max: 1 });
  const workspaceId = randomUUID();
  const instrumentIds = [randomUUID(), randomUUID()];
  const symbol = "AUDIT-QUOTE";
  const day = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  let historyCalls = 0;
  try {
    await admin`insert into workspace (id, name, kind, default_currency)
      values (${workspaceId}, 'Quote audit test', 'shared', 'EUR')`;
    for (const id of instrumentIds) {
      await admin`insert into investment_instrument (id, workspace_id, kind, name, currency, symbol, yahoo_symbol)
        values (${id}, ${workspaceId}, 'stocks', 'Quote audit test', 'USD', ${symbol}, ${symbol})`;
    }

    const fxOnlyId = randomUUID();
    await admin`insert into investment_instrument (id, workspace_id, kind, name, currency, symbol)
      values (${fxOnlyId}, ${workspaceId}, 'stocks', 'FX-only audit test', 'GBP', 'AUDIT-FX')`;

    const run = () => refreshAllWorkspaceQuotesCron({
      fetchQuotes: async (symbols) => {
        assert.equal(isDbTransactionBound(), false);
        return new Map(symbols.map((key) => [key, {
          symbol: key, currency: "USD", priceMajor: 2, asOf: new Date(),
        }]));
      },
      fetchHistory: async (requestedSymbol) => {
        assert.equal(isDbTransactionBound(), false);
        if (requestedSymbol !== symbol) return [];
        historyCalls += 1;
        return [{ date: day, closeMajor: 3 }];
      },
    });
    const results = await Promise.all([run(), run()]);
    assert.equal(results.reduce((sum, result) => sum + result.updated, 0), 2);
    assert.equal(historyCalls, 1);
    const rows = await admin`select close_price_minor from investment_quote_daily
      where instrument_id in (${instrumentIds[0]}, ${instrumentIds[1]}) and date = ${day}`;
    assert.deepEqual(rows.map((row) => row.close_price_minor), ["300", "300"]);

    const rates = await runInWorkspace(workspaceId, () => getStoredInvestmentFxRates(["USD", "GBP"], "EUR"));
    assert.equal(rates.get("USD"), 2);
    assert.equal(rates.get("GBP"), 2);
    const [fxOnly] = await admin`select quote_refresh_after from investment_instrument where id = ${fxOnlyId}`;
    assert.ok(fxOnly.quote_refresh_after.getTime() > Date.now() + 60 * 60_000);
  } finally {
    await admin`delete from investment_fx_quote where from_currency in ('USD', 'GBP') and to_currency = 'EUR'`;
    await admin`delete from workspace where id = ${workspaceId}`;
    await admin.end();
  }
});

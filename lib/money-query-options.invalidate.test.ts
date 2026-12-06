import assert from "node:assert/strict";
import { describe, it, test } from "node:test";
import type { QueryClient } from "@tanstack/react-query";
import { invalidateMoneyWorkspaceQueries } from "@/lib/money-query-options";
import { investmentKeys } from "@/lib/investment-query-options";

/**
 * Pay / add-tx e2e stuck on "Saving…" with no success toast when invalidate
 * awaited refetchType "all" (inactive analytics + investments storm).
 * Active-only keeps toast path responsive.
 */
describe("invalidateMoneyWorkspaceQueries", () => {
  it("marks money + investment caches stale with active refetch only", async () => {
    const calls: Array<{ queryKey: unknown; refetchType?: string }> = [];
    const queryClient = {
      invalidateQueries: async (opts: {
        queryKey: unknown;
        refetchType?: string;
      }) => {
        calls.push({
          queryKey: opts.queryKey,
          refetchType: opts.refetchType,
        });
      },
    } as unknown as QueryClient;

    await invalidateMoneyWorkspaceQueries(queryClient);

    assert.equal(calls.length, 2);
    assert.deepEqual(calls[0]?.queryKey, ["money"]);
    assert.equal(
      calls[0]?.refetchType,
      "active",
      "money invalidate must not use refetchType all — hangs Pay/add-tx toast",
    );
    assert.deepEqual(calls[1]?.queryKey, investmentKeys.all);
    assert.equal(
      calls[1]?.refetchType,
      "active",
      "investment invalidate must not use refetchType all",
    );
  });
});

test("transaction writes invalidate reports and investment cash totals without refreshing unrelated data", async () => {
  const { QueryClient } = await import("@tanstack/react-query");
  const { invalidateMoneyTransactionQueries } = await import("@/lib/money-query-options");
  const client = new QueryClient();
  const reports = ["money", "commandReports", "workspace-1", "filters"];
  const workspace = ["money", "workspaceState"];
  const investment = investmentKeys.instruments();
  const investmentCash = investmentKeys.insightsAtf("2026-01-01", "2026-01-31");
  const investmentSeries = investmentKeys.portfolioSeries("2026-01-01", "2026-01-31");
  const fx = investmentKeys.fxRate("USD", "EUR");
  for (const key of [reports, workspace, investment, investmentCash, investmentSeries, fx]) client.setQueryData(key, {});
  await invalidateMoneyTransactionQueries(client);
  assert.equal(client.getQueryState(reports)?.isInvalidated, true);
  assert.equal(client.getQueryState(workspace)?.isInvalidated, false);
  assert.equal(client.getQueryState(investment)?.isInvalidated, false);
  assert.equal(client.getQueryState(investmentCash)?.isInvalidated, true);
  assert.equal(client.getQueryState(investmentSeries)?.isInvalidated, false);
  await invalidateMoneyTransactionQueries(client, { includeInvestmentJournal: true });
  assert.equal(client.getQueryState(investmentSeries)?.isInvalidated, true);
  assert.equal(client.getQueryState(fx)?.isInvalidated, false);
});

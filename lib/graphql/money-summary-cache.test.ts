import assert from "node:assert/strict";
import { it } from "node:test";
import { moneyResolvers } from "@/lib/graphql/money-resolvers";

it("reads fresh summary totals after transaction create and update", async (t) => {
  const transactionId = "transaction-1";
  let expenseMinor = 0;
  t.mock.method(moneyResolvers.Query, "moneyAnalyticsSummary", async () => ({
    expenseMinor,
  }));
  t.mock.method(moneyResolvers.Mutation, "moneyTransactionCreate", async () => {
    expenseMinor = 100;
    return { id: transactionId };
  });
  t.mock.method(moneyResolvers.Mutation, "moneyTransactionUpdate", async () => {
    expenseMinor = 300;
    return { id: transactionId };
  });

  // Install the resolver doubles before Yoga builds its executable schema.
  const { handleMoneyGraphQL } = await import("@/lib/graphql/money-yoga");
  const auth = {
    method: null,
    userSub: null,
    workspaceId: null,
    apiTokenId: null,
    apiTokenAppKey: null,
    apiTokenApps: null,
    scopes: null,
  } as const;

  async function execute(query: string) {
    const request = new Request("http://localhost/api/graphql", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: "ctx_workspace_money=summary-cache-test; authjs.session-token=test",
      },
      body: JSON.stringify({ query }),
    });
    const response = await handleMoneyGraphQL(request, new Headers(), auth);
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.errors, undefined, JSON.stringify(result.errors));
    return result.data;
  }

  const summary = "{ moneyAnalyticsSummary(filters: {}) }";
  const readExpense = async () =>
    (await execute(summary)).moneyAnalyticsSummary.expenseMinor;

  const initialExpense = await readExpense();
  await execute(`
    mutation {
      moneyTransactionCreate(input: { accountId: "test", amountMinor: 100 })
    }
  `);
  const expenseAfterCreate = await readExpense();
  await execute(`
    mutation {
      moneyTransactionUpdate(id: "transaction-1", input: { amountMinor: 300 })
    }
  `);
  const expenseAfterUpdate = await readExpense();

  assert.deepEqual(
    [initialExpense, expenseAfterCreate, expenseAfterUpdate],
    [0, 100, 300],
  );
});

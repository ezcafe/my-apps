import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { makeExecutableSchema } from "@graphql-tools/schema";
import { graphql, GraphQLError } from "graphql";
import type { MoneyGraphQLContext } from "@/lib/graphql/context";
import { moneyResolvers } from "@/lib/graphql/money-resolvers";
import { moneyTypeDefs } from "@/lib/graphql/money-typeDefs";

test("Money Yoga does not install a response cache ahead of authorization", async () => {
  const source = await readFile(new URL("./money-yoga.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /useResponseCache\s*\(/);
});

test("browser bootstrap fields reject API keys before workspace lookup", async () => {
  const ctx = {
    userSub: "test-user",
    authMethod: "api_key",
    workspaceId: null,
    workspaceMembershipVerified: false,
  } as MoneyGraphQLContext;
  for (const key of ["moneyBootstrap", "moneyWorkspaceState", "loansBootstrap", "investmentBootstrap"] as const) {
    const resolve = (moneyResolvers.Query as Record<string, (parent: unknown, args: object, context: MoneyGraphQLContext) => unknown>)[key];
    await assert.rejects(async () => resolve(null, {}, ctx), {
      extensions: { code: "FORBIDDEN" },
    }, key);
  }
});

test("a failed combined report section leaves sibling data available", async () => {
  const schema = makeExecutableSchema({
    typeDefs: moneyTypeDefs,
    resolvers: {
      Query: { moneyCommandReports: () => ({ summary: { total: 42 } }) },
      MoneyCommandReports: {
        distribution: () => { throw new GraphQLError("Report unavailable"); },
      },
    },
  });
  const result = await graphql({
    schema,
    source: "{ moneyCommandReports(filters: {}) { summary distribution } }",
  });
  assert.deepEqual(result.data?.moneyCommandReports?.summary, { total: 42 });
  assert.equal(result.data?.moneyCommandReports?.distribution, null);
  assert.deepEqual(result.errors?.[0]?.path, ["moneyCommandReports", "distribution"]);
  assert.equal(String(schema.getQueryType()?.getFields().moneyAnalyticsDistribution?.type), "JSONObject!");
});

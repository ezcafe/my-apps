import assert from "node:assert/strict";
import { mock, test } from "node:test";
import type { ResolvedRequestAuth } from "@/lib/api-auth";

const activeCredential: ResolvedRequestAuth = {
  method: "api_key",
  userSub: "report-user",
  workspaceId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  apiTokenId: "fixture-token",
  apiTokenAppKey: "money",
  apiTokenApps: ["money"],
  scopes: ["read"],
};

const noCredential: ResolvedRequestAuth = {
  method: null,
  userSub: null,
  workspaceId: null,
  apiTokenId: null,
  apiTokenAppKey: null,
  apiTokenApps: null,
  scopes: null,
};

test("repeat private report reads honor current Money workspace access", async () => {
  let membershipAllowed = true;
  let workspaceChecks = 0;
  let reportReads = 0;

  const auth = await import("@/lib/api-auth");
  mock.module("@/lib/api-auth", {
    namedExports: {
      ...auth,
      resolveMoneyWorkspaceId: async () => activeCredential.workspaceId,
      verifyMoneyWorkspaceAccess: async () => {
        workspaceChecks += 1;
        return membershipAllowed;
      },
    },
  });
  const dbModule = await import("@/db");
  mock.module("@/db", {
    namedExports: {
      ...dbModule,
      runInWorkspace: async (_: string, read: () => Promise<unknown>) => read(),
    },
  });
  const analytics = await import("@/lib/money-services/analytics");
  mock.module("@/lib/money-services/analytics", {
    namedExports: {
      ...analytics,
      computeMoneyAnalyticsOverview: async () => {
        reportReads += 1;
        return { column: [], line: [] };
      },
    },
  });

  const { handleMoneyGraphQL } = await import("@/lib/graphql/money-yoga");
  const read = async (currentCredential: ResolvedRequestAuth) => {
    const request = new Request("http://localhost/api/graphql", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer mny_1234567890abcdefghijklmnopqrstuvwxyz",
      },
      body: JSON.stringify({ query: "{ moneyAnalyticsOverview(filters: {}) }" }),
    });
    const response = await handleMoneyGraphQL(request, new Headers(), currentCredential);
    return response.json();
  };

  const allowed = await read(activeCredential);
  assert.deepEqual(allowed.data?.moneyAnalyticsOverview, { column: [], line: [] });

  membershipAllowed = false;
  const denied = await read(activeCredential);
  assert.equal(denied.errors?.[0]?.extensions?.code, "FORBIDDEN");
  assert.equal(workspaceChecks, 2);

  const revoked = await read(noCredential);
  assert.equal(revoked.errors?.[0]?.extensions?.code, "UNAUTHORIZED");
  assert.equal(reportReads, 1);
});

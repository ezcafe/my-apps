import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sql } from "drizzle-orm";

describe("Money Yoga", () => {
  it("handleMoneyGraphQL executes query through the authorization and armor pipeline", async () => {
    const { handleMoneyGraphQL } = await import("@/lib/graphql/money-yoga");
    const anonPreResolvedAuth = {
      method: null,
      userSub: null,
      workspaceId: null,
      apiTokenId: null,
      apiTokenAppKey: null,
      apiTokenApps: null,
      scopes: null,
    } as const;

    const okHeaders = new Headers();
    const okReq = new Request("http://localhost/api/graphql", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "{ __typename }" }),
    });
    const okRes = await handleMoneyGraphQL(okReq, okHeaders, anonPreResolvedAuth);
    assert.equal(okRes.status, 200);
    const okRequestId = okHeaders.get("x-request-id");
    assert.ok(okRequestId && okRequestId.length > 0);
    const okJson = (await okRes.json()) as {
      data?: { __typename?: string };
      errors?: Array<{ extensions?: { code?: string; requestId?: string } }>;
    };
    assert.equal(okJson.data?.__typename, "Query");
    assert.equal(okJson.errors, undefined);

    const authHeaders = new Headers();
    const authReq = new Request("http://localhost/api/graphql", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "{ moneyAccounts }" }),
    });
    const authRes = await handleMoneyGraphQL(
      authReq,
      authHeaders,
      anonPreResolvedAuth,
    );
    assert.equal(authRes.status, 200);
    const authRequestId = authHeaders.get("x-request-id");
    assert.ok(authRequestId && authRequestId.length > 0);
    const authJson = (await authRes.json()) as {
      errors?: Array<{ extensions?: { code?: string; requestId?: string } }>;
    };
    assert.equal(authJson.errors?.[0]?.extensions?.code, "UNAUTHORIZED");
    assert.equal(authJson.errors?.[0]?.extensions?.requestId, authRequestId);
  });
});

describe("workspace RLS context", () => {
  const hasDb = Boolean(process.env.DATABASE_URL);

  it(
    "keeps app.workspace_id isolated per runInWorkspace call",
    { skip: !hasDb },
    async () => {
      const { db, runInWorkspace } = await import("@/db");
      const wsA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
      const wsB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

      const readSetting = async () => {
        const result = await db.execute(
          sql`SELECT current_setting('app.workspace_id', true) AS workspace_id`,
        );
        const rows = Array.from(
          result as unknown as Iterable<{ workspace_id: string | null }>,
        );
        return rows[0]?.workspace_id ?? null;
      };

      const settingA = await runInWorkspace(wsA, readSetting);
      const settingB = await runInWorkspace(wsB, readSetting);
      const settingOutside = await readSetting();

      assert.equal(settingA, wsA);
      assert.equal(settingB, wsB);
      assert.equal(settingOutside, null);
    },
  );
});

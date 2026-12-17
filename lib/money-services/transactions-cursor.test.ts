import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { sql } from "drizzle-orm";
import { db, withWorkspaceRls } from "@/db";
import { moneyAccount, moneyTransaction, workspace } from "@/db/schema";
import { listMoneyTransactions } from "./transactions";

const liveDbUrl = process.env.DATABASE_URL;

test(
  "listMoneyTransactions ascending keyset cursor paginates page two including tied occurredAt timestamps",
  {
    skip: !liveDbUrl && "requires disposable PostgreSQL DATABASE_URL",
  },
  async () => {
    const parsed = new URL(liveDbUrl!);
    assert.ok(
      parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost",
      `DATABASE_URL must target localhost/127.0.0.1, got ${parsed.hostname}`,
    );

    const wsId = randomUUID();
    const accId = randomUUID();
    const t1Id = "00000000-0000-4000-8000-000000000101";
    const t2Id = "00000000-0000-4000-8000-000000000102";
    const t3Id = "00000000-0000-4000-8000-000000000103";
    const tiedAt = new Date("2026-12-10T10:00:00.000Z");
    const laterAt = new Date("2026-12-11T10:00:00.000Z");

    const globals = globalThis as unknown as {
      __money_pg_client?: { end: () => Promise<void> };
      __money_db_instance?: unknown;
    };

    try {
      await db.insert(workspace).values({
        id: wsId,
        name: "t2b-cursor-test",
        kind: "shared",
      });

      await withWorkspaceRls(wsId, async (tx) => {
        await tx.insert(moneyAccount).values({
          id: accId,
          workspaceId: wsId,
          name: "Checking",
          type: "checking",
          currency: "USD",
          openingBalanceMinor: 0n,
        });
        await tx.insert(moneyTransaction).values([
          {
            id: t1Id,
            workspaceId: wsId,
            accountId: accId,
            kind: "expense",
            amountMinor: 100n,
            occurredAt: tiedAt,
            createdBySub: "test-sub",
          },
          {
            id: t2Id,
            workspaceId: wsId,
            accountId: accId,
            kind: "expense",
            amountMinor: 200n,
            occurredAt: tiedAt,
            createdBySub: "test-sub",
          },
          {
            id: t3Id,
            workspaceId: wsId,
            accountId: accId,
            kind: "expense",
            amountMinor: 300n,
            occurredAt: laterAt,
            createdBySub: "test-sub",
          },
        ]);
      });

      const page1 = await withWorkspaceRls(wsId, () =>
        listMoneyTransactions(wsId, {
          sort: "occurredAt",
          dir: "asc",
          pageSize: 1,
        }),
      );
      assert.deepEqual(
        page1.data.map((row) => row.id),
        [t1Id],
      );
      assert.ok(page1.nextCursor, "expected page1.nextCursor");

      const page2 = await withWorkspaceRls(wsId, () =>
        listMoneyTransactions(wsId, {
          sort: "occurredAt",
          dir: "asc",
          pageSize: 2,
          cursor: page1.nextCursor ?? undefined,
        }),
      );
      assert.deepEqual(
        page2.data.map((row) => row.id),
        [t2Id, t3Id],
      );
    } finally {
      await db.delete(workspace).where(sql`${workspace.id} = ${wsId}`).catch(() => undefined);
      await globals.__money_pg_client?.end().catch(() => undefined);
      delete globals.__money_pg_client;
      delete globals.__money_db_instance;
    }
  },
);

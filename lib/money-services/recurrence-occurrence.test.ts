import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq } from "drizzle-orm";
import { runInWorkspace } from "@/db";
import { moneyAccount, moneyRecurrentTemplate, moneyTransaction } from "@/db/schema/money";
import { workspace, workspaceMember } from "@/db/schema/workspace";
import { generateMoneyRecurrenceOccurrence } from "./recurrence";

test("a missing or invalid recurrence slot fails before taking a DB connection", async () => {
  const ctx = { userSub: "test", workspaceId: "11111111-1111-4111-8111-111111111111" };
  const id = "22222222-2222-4222-8222-222222222222";
  for (const slot of [undefined, null, "2026-02-30T10:00:00.000Z", "2026-12-06"]) {
    await assert.rejects(
      generateMoneyRecurrenceOccurrence(ctx, id, slot),
      { code: "BAD_REQUEST", reason: "MISSING_SLOT" },
    );
  }
});

const testUrl = process.env.TEST_RECURRENCE_DATABASE_URL;

test("concurrent generation and retries post one immutable occurrence and one balance delta", {
  skip: !testUrl && "requires a migrated disposable PostgreSQL database",
}, async () => {
  assert.ok(testUrl);
  const previousUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = testUrl;
  const workspaceId = randomUUID();
  const accountId = randomUUID();
  const templateId = randomUUID();
  const ctx = { workspaceId, userSub: `test:${workspaceId}` };
  const expectedSlot = "2026-12-06T08:00:00.000Z";

  try {
    await runInWorkspace(workspaceId, async (tx) => {
      await tx.insert(workspace).values({ id: workspaceId, name: "Recurrence test", kind: "shared" });
      await tx.insert(workspaceMember).values({ workspaceId, userSub: ctx.userSub, role: "owner" });
      await tx.insert(moneyAccount).values({
        id: accountId, workspaceId, name: "Checking", balanceMinor: 10_000,
      });
      await tx.insert(moneyRecurrentTemplate).values({
        id: templateId, workspaceId, name: "Test", cadence: "daily",
        nextRunAt: new Date(expectedSlot), template: { accountId, amountMinor: 300, kind: "expense" },
      });
    });

    const generate = () => generateMoneyRecurrenceOccurrence(ctx, templateId, expectedSlot);
    const results = await Promise.allSettled([generate(), generate()]);
    assert.equal(results.filter((row) => row.status === "fulfilled").length, 1);
    const rejected = results.find((row) => row.status === "rejected");
    assert.equal(rejected?.reason.code, "CONFLICT");
    assert.equal(rejected?.reason.reason, "SLOT_CHANGED");
    await assert.rejects(generate(), { code: "CONFLICT", reason: "SLOT_CHANGED" });

    await runInWorkspace(workspaceId, async (tx) => {
      const rows = await tx.select().from(moneyTransaction).where(eq(moneyTransaction.workspaceId, workspaceId));
      assert.equal(rows.length, 1);
      assert.equal(rows[0].recurrenceScheduledAt?.toISOString(), expectedSlot);
      const [account] = await tx.select().from(moneyAccount).where(eq(moneyAccount.id, accountId));
      assert.equal(account.balanceMinor, 9_700);
      const [template] = await tx.select().from(moneyRecurrentTemplate).where(eq(moneyRecurrentTemplate.id, templateId));
      assert.equal(template.nextRunAt.toISOString(), "2026-12-07T08:00:00.000Z");

      await tx.update(moneyTransaction)
        .set({ occurredAt: new Date("2026-12-06T12:00:00.000Z") })
        .where(eq(moneyTransaction.id, rows[0].id));
      await tx.update(moneyRecurrentTemplate)
        .set({ nextRunAt: new Date(expectedSlot) })
        .where(eq(moneyRecurrentTemplate.id, templateId));
    });
    await assert.rejects(generate(), { code: "CONFLICT", reason: "SLOT_CHANGED" });
    await runInWorkspace(workspaceId, async (tx) => {
      const [account] = await tx.select().from(moneyAccount).where(eq(moneyAccount.id, accountId));
      assert.equal(account.balanceMinor, 9_700);
    });
  } finally {
    try {
      await runInWorkspace(workspaceId, async (tx) => {
        await tx.delete(moneyTransaction).where(eq(moneyTransaction.workspaceId, workspaceId));
        await tx.delete(workspace).where(eq(workspace.id, workspaceId));
      });
    } finally {
      if (previousUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = previousUrl;
    }
  }
});

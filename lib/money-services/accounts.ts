import { and, asc, desc, eq, getTableColumns, gte, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { moneyAccount, moneyBalanceAdjustment, moneyTransaction } from "@/db/schema/money";
import { accountCreateSchema, accountUpdateSchema } from "@/lib/validators/money";
import { withMoneyLedger } from "@/lib/money-ledger";
import { checkedMinor } from "@/lib/money-minor";
import { MoneyServiceError } from "@/lib/money-service-error";
import { assertWorkspaceAppAccess } from "@/lib/workspace-app-access";
import type { MoneyWorkspaceCtx } from "@/lib/money-services/types";

const USAGE_WINDOW_MS = 90 * 24 * 60 * 60 * 1000;

export const moneyAccountHasActivity = sql`
  (${moneyAccount.balanceMinor} <> 0 OR ${moneyAccount.openingBalanceMinor} <> 0 OR EXISTS (
    SELECT 1 FROM ${moneyTransaction}
    WHERE ${moneyTransaction.workspaceId} = ${moneyAccount.workspaceId}
      AND ${moneyTransaction.accountId} = ${moneyAccount.id}
  ) OR EXISTS (
    SELECT 1 FROM ${moneyBalanceAdjustment}
    WHERE ${moneyBalanceAdjustment.workspaceId} = ${moneyAccount.workspaceId}
      AND ${moneyBalanceAdjustment.accountId} = ${moneyAccount.id}
  ))
`;

export const SYSTEM_ACCOUNT_PROTECTED =
  "System accounts cannot be removed";
export const SYSTEM_ACCOUNT_TYPE_LOCKED =
  "System account type cannot be changed";

export function assertCanArchiveAccount(systemKey: string | null): void {
  if (systemKey) throw new Error(SYSTEM_ACCOUNT_PROTECTED);
}

export function assertCanChangeAccountType(
  systemKey: string | null,
  existingType: string,
  nextType: string | undefined,
): void {
  if (
    systemKey &&
    nextType !== undefined &&
    nextType !== existingType
  ) {
    throw new Error(SYSTEM_ACCOUNT_TYPE_LOCKED);
  }
}

export async function listMoneyAccounts(workspaceId: string) {
  const since = new Date(Date.now() - USAGE_WINDOW_MS);
  const rows = await db
    .select({
      ...getTableColumns(moneyAccount),
      usageCount: sql<number>`count(${moneyTransaction.id})::int`.as("usage_count"),
    })
    .from(moneyAccount)
    .leftJoin(
      moneyTransaction,
      and(
        eq(moneyTransaction.accountId, moneyAccount.id),
        eq(moneyTransaction.workspaceId, workspaceId),
        gte(moneyTransaction.occurredAt, since),
      ),
    )
    .where(eq(moneyAccount.workspaceId, workspaceId))
    .groupBy(moneyAccount.id)
    .orderBy(desc(sql`usage_count`), asc(moneyAccount.name));

  return rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
  }));
}

function serializeAccount(row: typeof moneyAccount.$inferSelect) {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

async function assertAccountAccess(ctx: MoneyWorkspaceCtx) {
  if (!await assertWorkspaceAppAccess(ctx.userSub, ctx.workspaceId, "money")) {
    throw new MoneyServiceError("FORBIDDEN", "FORBIDDEN");
  }
}

export async function createMoneyAccount(ctx: MoneyWorkspaceCtx, body: unknown) {
  const parsed = accountCreateSchema.safeParse(body);
  if (!parsed.success) throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
  const balanceMinor = checkedMinor(parsed.data.balanceMinor);
  await assertAccountAccess(ctx);
  return withMoneyLedger(ctx.workspaceId, async (scope) => {
    await assertAccountAccess(ctx);
    const { id, defaultCurrency } = scope.workspaces.get(ctx.workspaceId.toLowerCase())!;
    const currency = defaultCurrency ?? "USD";
    if (defaultCurrency === null) {
      const [conflict] = await db.select({ id: moneyAccount.id }).from(moneyAccount)
        .where(and(eq(moneyAccount.workspaceId, id), ne(moneyAccount.currency, currency), moneyAccountHasActivity))
        .limit(1);
      if (conflict) throw new MoneyServiceError("CONFLICT", "MIXED_CURRENCY");
    }
    const [created] = await db.insert(moneyAccount).values({
      ...parsed.data,
      workspaceId: id,
      currency,
      openingBalanceMinor: balanceMinor,
      balanceMinor,
    }).returning();
    return serializeAccount(created);
  });
}

export async function updateMoneyAccount(ctx: MoneyWorkspaceCtx, id: string, body: unknown) {
  const parsed = accountUpdateSchema.safeParse(body);
  if (!parsed.success) throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
  const { balanceMinor, expectedBalanceMinor, ...metadata } = parsed.data;
  await assertAccountAccess(ctx);
  return withMoneyLedger(ctx.workspaceId, async () => {
    await assertAccountAccess(ctx);
    const where = and(eq(moneyAccount.id, id), eq(moneyAccount.workspaceId, ctx.workspaceId));
    const [existing] = await db.select().from(moneyAccount).where(where).for("update");
    if (!existing) throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
    assertCanChangeAccountType(existing.systemKey, existing.type, metadata.type);
    if (metadata.archived === true && !existing.archived) assertCanArchiveAccount(existing.systemKey);
    if (expectedBalanceMinor !== undefined && expectedBalanceMinor !== existing.balanceMinor) {
      throw new MoneyServiceError("CONFLICT", "STALE_BALANCE");
    }
    if (balanceMinor !== undefined && balanceMinor !== existing.balanceMinor) {
      await db.insert(moneyBalanceAdjustment).values({
        workspaceId: ctx.workspaceId,
        accountId: id,
        beforeMinor: existing.balanceMinor,
        deltaMinor: checkedMinor(BigInt(balanceMinor) - BigInt(existing.balanceMinor)),
        afterMinor: balanceMinor,
        createdBySub: ctx.userSub,
        source: "manual",
      });
    }
    if (Object.values(metadata).every((value) => value === undefined) &&
        (balanceMinor === undefined || balanceMinor === existing.balanceMinor)) return serializeAccount(existing);
    const [updated] = await db.update(moneyAccount).set({ ...metadata, balanceMinor }).where(where).returning();
    if (!updated) throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
    return serializeAccount(updated);
  });
}

export async function archiveMoneyAccount(ctx: MoneyWorkspaceCtx, id: string): Promise<boolean> {
  try {
    await updateMoneyAccount(ctx, id, { archived: true });
    return true;
  } catch (error) {
    if (error instanceof MoneyServiceError && error.code === "NOT_FOUND") return false;
    throw error;
  }
}

import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { z } from "zod";
import { moneyCreateRequest } from "@/db/schema/money";
import type { MoneyTx } from "@/lib/money-account-balance";
import type { MoneyWorkspaceCtx } from "@/lib/money-services/types";
import type { transactionCreateSchema } from "@/lib/validators/money";

export function hashMoneyCreateRequest(input: z.infer<typeof transactionCreateSchema>): string {
  return createHash("sha256").update(JSON.stringify({
    accountId: input.accountId.toLowerCase(),
    toAccountId: input.toAccountId?.toLowerCase() ?? null,
    kind: input.kind,
    amountMinor: input.amountMinor,
    occurredAt: input.occurredAt ? new Date(input.occurredAt).toISOString() : null,
    categoryId: input.categoryId?.toLowerCase() ?? null,
    merchantId: input.merchantId?.toLowerCase() ?? null,
    notes: input.notes ?? null,
    tagIds: [...new Set((input.tagIds ?? []).map((id) => id.toLowerCase()))].sort(),
    tagNames: [...new Set((input.tagNames ?? []).map((name) => name.trim()).filter(Boolean))].sort(),
    recurrence: input.recurrence ? { cadence: input.recurrence.cadence, name: input.recurrence.name?.trim() || null } : null,
    excludeFromAnalyticsAndBudget: input.excludeFromAnalyticsAndBudget,
  })).digest("hex");
}

export async function findMoneyCreateRequest(tx: MoneyTx, ctx: MoneyWorkspaceCtx, clientRequestId: string) {
  const [request] = await tx.select().from(moneyCreateRequest).where(and(
    eq(moneyCreateRequest.workspaceId, ctx.workspaceId),
    eq(moneyCreateRequest.userSub, ctx.userSub),
    eq(moneyCreateRequest.clientRequestId, clientRequestId),
  ));
  return request;
}

export async function saveMoneyCreateRequest(
  tx: MoneyTx,
  ctx: MoneyWorkspaceCtx,
  request: { clientRequestId: string; requestHash: string; transactionId: string },
) {
  await tx.insert(moneyCreateRequest).values({ workspaceId: ctx.workspaceId, userSub: ctx.userSub, ...request });
}

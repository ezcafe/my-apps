import { and, asc, eq, inArray, lte } from "drizzle-orm";
import { db, withBypassRls } from "@/db";
import {
  moneyAccount,
  moneyRecurrentTemplate,
  moneyTag,
  moneyTransaction,
  moneyTransactionTag,
} from "@/db/schema/money";
import {
  applyBalanceDeltaAfterLock,
  lockAccountsSorted,
} from "@/lib/money-account-balance";
import { assertCategoryKindMatches } from "@/lib/money-category-kind-check";
import {
  addCadence,
  recurrenceCadenceAllowedInCurrentEnv,
  type MoneyCadence,
} from "@/lib/recurrence";
import {
  recurrentCreateSchema,
  recurrentTemplateBodySchema,
  categoryKindForTransactionKind,
} from "@/lib/validators/money";
import { withMoneyLedger } from "@/lib/money-ledger";
import { MoneyServiceError } from "@/lib/money-service-error";
import { getMoneyTransaction } from "@/lib/money-services/transactions";
import { assertWorkspaceAppAccess } from "@/lib/workspace-app-access";
import type { MoneyWorkspaceCtx } from "@/lib/money-services/types";

export async function listMoneyRecurrenceTemplates(workspaceId: string) {
  const rows = await db
    .select()
    .from(moneyRecurrentTemplate)
    .where(eq(moneyRecurrentTemplate.workspaceId, workspaceId))
    .orderBy(asc(moneyRecurrentTemplate.name));

  return rows.map((r) => ({
    ...r,
    nextRunAt: r.nextRunAt.toISOString(),
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function createMoneyRecurrenceTemplate(
  ctx: MoneyWorkspaceCtx,
  body: unknown,
) {
  const parsed = recurrentCreateSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues.map((i) => i.message).join("; ") || "Validation failed",
    );
  }

  if (!recurrenceCadenceAllowedInCurrentEnv(parsed.data.cadence)) {
    throw new Error("Recurrence cadence is not available in production");
  }

  const tplKind = parsed.data.template.kind;
  const tplCategoryId = parsed.data.template.categoryId ?? null;
  if (tplKind === "transfer") throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
  if (tplCategoryId) {
    const expected = categoryKindForTransactionKind(tplKind);
    if (expected) {
      await assertCategoryKindMatches(ctx.workspaceId, tplCategoryId, expected);
    }
  }

  const [created] = await db
    .insert(moneyRecurrentTemplate)
    .values({
      workspaceId: ctx.workspaceId,
      name: parsed.data.name,
      cadence: parsed.data.cadence,
      nextRunAt: new Date(parsed.data.nextRunAt),
      template: parsed.data.template,
      active: parsed.data.active ?? true,
    })
    .returning();

  return {
    ...created,
    nextRunAt: created.nextRunAt.toISOString(),
    createdAt: created.createdAt.toISOString(),
  };
}

export async function updateMoneyRecurrenceTemplate(
  ctx: MoneyWorkspaceCtx,
  id: string,
  body: unknown,
) {
  const parsed = recurrentCreateSchema.partial().safeParse(body);
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues.map((i) => i.message).join("; ") || "Validation failed",
    );
  }

  if (
    parsed.data.cadence &&
    !recurrenceCadenceAllowedInCurrentEnv(parsed.data.cadence)
  ) {
    throw new Error("Recurrence cadence is not available in production");
  }

  if (parsed.data.template) {
    const tplKind = parsed.data.template.kind;
    const tplCategoryId = parsed.data.template.categoryId ?? null;
    if (tplKind === "transfer") throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
    if (tplCategoryId) {
      const expected = categoryKindForTransactionKind(tplKind);
      if (expected) {
        await assertCategoryKindMatches(ctx.workspaceId, tplCategoryId, expected);
      }
    }
  }

  const raw = Object.fromEntries(
    Object.entries(parsed.data).filter(([, v]) => v !== undefined),
  );

  const updates: Record<string, unknown> = { ...raw };
  if (parsed.data.nextRunAt) {
    updates.nextRunAt = new Date(parsed.data.nextRunAt);
  }

  if (Object.keys(updates).length === 0) {
    throw new Error("No updates");
  }

  const [updated] = await db
    .update(moneyRecurrentTemplate)
    .set(updates as typeof moneyRecurrentTemplate.$inferInsert)
    .where(
      and(
        eq(moneyRecurrentTemplate.id, id),
        eq(moneyRecurrentTemplate.workspaceId, ctx.workspaceId),
      ),
    )
    .returning();

  if (!updated) throw new Error("NOT_FOUND");

  return {
    ...updated,
    nextRunAt: updated.nextRunAt.toISOString(),
    createdAt: updated.createdAt.toISOString(),
  };
}

export async function deleteMoneyRecurrenceTemplate(
  ctx: MoneyWorkspaceCtx,
  id: string,
): Promise<boolean> {
  const deleted = await db
    .delete(moneyRecurrentTemplate)
    .where(
      and(
        eq(moneyRecurrentTemplate.id, id),
        eq(moneyRecurrentTemplate.workspaceId, ctx.workspaceId),
      ),
    )
    .returning({ id: moneyRecurrentTemplate.id });

  return deleted.length > 0;
}

export async function generateMoneyRecurrenceOccurrence(
  ctx: MoneyWorkspaceCtx,
  id: string,
  expectedNextRunAt?: string | null,
) {
  const slot = new Date(expectedNextRunAt ?? NaN);
  if (!Number.isFinite(slot.getTime()) || slot.toISOString() !== expectedNextRunAt) {
    throw new MoneyServiceError("BAD_REQUEST", "MISSING_SLOT");
  }
  if (!await assertWorkspaceAppAccess(ctx.userSub, ctx.workspaceId, "money")) {
    throw new MoneyServiceError("FORBIDDEN", "FORBIDDEN");
  }
  return postRecurrenceOccurrence(ctx, id, slot);
}

async function postRecurrenceOccurrence(
  ctx: MoneyWorkspaceCtx,
  id: string,
  expectedNextRunAt: Date,
  through?: Date,
) {
  return withMoneyLedger(ctx.workspaceId, async ({ tx, workspaces }) => {
    if (through === undefined && !await assertWorkspaceAppAccess(ctx.userSub, ctx.workspaceId, "money")) {
      throw new MoneyServiceError("FORBIDDEN", "FORBIDDEN");
    }
    const row = await tx
      .select()
      .from(moneyRecurrentTemplate)
      .where(
        and(
          eq(moneyRecurrentTemplate.id, id),
          eq(moneyRecurrentTemplate.workspaceId, ctx.workspaceId),
        ),
      )
      .limit(1)
      .for("update");

    const tplRow = row[0];
    if (!tplRow) throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
    if (!tplRow.active || tplRow.nextRunAt.getTime() !== expectedNextRunAt.getTime()) {
      throw new MoneyServiceError("CONFLICT", "SLOT_CHANGED");
    }

    const parsedTpl = recurrentTemplateBodySchema.safeParse(tplRow.template);
    if (!parsedTpl.success) {
      throw new Error("Invalid stored template");
    }

    const t = parsedTpl.data;
    if (t.kind === "transfer") throw new MoneyServiceError("CONFLICT", "MISSING_DIRECTION");
    await lockAccountsSorted(tx, ctx.workspaceId, [t.accountId]);

    const accountOk = await tx
      .select({ id: moneyAccount.id, currency: moneyAccount.currency })
      .from(moneyAccount)
      .where(
        and(
          eq(moneyAccount.id, t.accountId),
          eq(moneyAccount.workspaceId, ctx.workspaceId),
        ),
      )
      .limit(1);

    if (!accountOk.length) throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
    const currency = workspaces.get(ctx.workspaceId.toLowerCase())!.defaultCurrency;
    if (currency && accountOk[0].currency !== currency) throw new MoneyServiceError("CONFLICT", "MIXED_CURRENCY");

    const tagIds = [...new Set(t.tagIds ?? [])];
    if (tagIds.length) {
      const tagsOk = await tx
        .select({ id: moneyTag.id })
        .from(moneyTag)
        .where(
          and(
            eq(moneyTag.workspaceId, ctx.workspaceId),
            inArray(moneyTag.id, tagIds),
          ),
        );
      if (tagsOk.length !== tagIds.length) {
        throw new Error("Invalid template tags");
      }
    }

    const occurredAt = tplRow.nextRunAt;

    const cadence = tplRow.cadence as MoneyCadence;
    let next = addCadence(occurredAt, cadence);
    for (let step = 0; through && next <= through && step < MAX_FAST_FORWARD_STEPS; step += 1) {
      next = addCadence(next, cadence);
    }

    const [inserted] = await tx
      .insert(moneyTransaction)
      .values({
        workspaceId: ctx.workspaceId,
        accountId: t.accountId,
        kind: t.kind,
        amountMinor: t.amountMinor,
        occurredAt,
        categoryId: t.categoryId ?? null,
        merchantId: t.merchantId ?? null,
        notes: t.notes ?? null,
        createdBySub: ctx.userSub,
        recurrenceSourceId: tplRow.id,
        recurrenceScheduledAt: occurredAt,
        balanceApplied: true,
        excludeFromAnalyticsAndBudget: t.excludeFromAnalyticsAndBudget ?? false,
      })
      .onConflictDoNothing()
      .returning();

    if (!inserted) throw new MoneyServiceError("CONFLICT", "SLOT_CHANGED");
    await applyBalanceDeltaAfterLock(tx, ctx.workspaceId, inserted.accountId, t.kind === "expense" ? -t.amountMinor : t.amountMinor);

    if (tagIds.length) {
      await tx.insert(moneyTransactionTag).values(
        tagIds.map((tagId) => ({
          transactionId: inserted.id,
          tagId,
        })),
      );
    }

    await tx
      .update(moneyRecurrentTemplate)
      .set({ nextRunAt: next })
      .where(
        and(
          eq(moneyRecurrentTemplate.id, id),
          eq(moneyRecurrentTemplate.workspaceId, ctx.workspaceId),
        ),
      );

    const transaction = await getMoneyTransaction(ctx.workspaceId, inserted.id);
    if (!transaction) throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
    return { transaction, nextRunAt: next.toISOString() };
  });
}

const MAX_TEMPLATES_PER_RUN = 500;
/** Safety cap when fast-forwarding nextRunAt without posting transactions. */
const MAX_FAST_FORWARD_STEPS = 10_000;

export type ProcessDueRecurrenceResult = {
  processed: number;
  generated: number;
  errors: Array<{ templateId: string; message: string }>;
};

export async function processDueMoneyRecurrenceTemplates(): Promise<ProcessDueRecurrenceResult> {
  const now = new Date();
  const dueRows = await withBypassRls(() =>
    db
      .select({
        id: moneyRecurrentTemplate.id,
        workspaceId: moneyRecurrentTemplate.workspaceId,
        nextRunAt: moneyRecurrentTemplate.nextRunAt,
      })
      .from(moneyRecurrentTemplate)
      .where(
        and(
          eq(moneyRecurrentTemplate.active, true),
          lte(moneyRecurrentTemplate.nextRunAt, now),
        ),
      )
      .orderBy(asc(moneyRecurrentTemplate.nextRunAt))
      .limit(MAX_TEMPLATES_PER_RUN),
  );

  const result: ProcessDueRecurrenceResult = {
    processed: 0,
    generated: 0,
    errors: [],
  };

  for (const due of dueRows) {
    result.processed += 1;
    try {
      await postRecurrenceOccurrence(
        { workspaceId: due.workspaceId, userSub: "system:recurrence-cron" },
        due.id,
        due.nextRunAt,
        now,
      );
      result.generated += 1;
    } catch (e: unknown) {
      if (e instanceof MoneyServiceError && (e.reason === "SLOT_CHANGED" || e.reason === "NOT_FOUND")) {
        continue;
      }
      result.errors.push({
        templateId: due.id,
        message: e instanceof Error ? e.message : String(e),
      });
    }
  }

  return result;
}

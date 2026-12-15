import { randomUUID } from "crypto";
import { and, asc, desc, eq, gt, gte, inArray, lt, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  moneyAccount,
  moneyRecurrentTemplate,
  moneyRule,
  moneyTag,
  moneyTransaction,
  moneyTransactionInvestment,
  moneyTransactionTag,
} from "@/db/schema/money";
import {
  applyBalanceAfterTransactionDelete,
  accountEffectsForRows,
  applyBalanceDeltaAfterLock,
  loadTransferPairRows,
  lockAccountsSorted,
  type MoneyTx,
} from "@/lib/money-account-balance";
import { assertCategoryKindMatches } from "@/lib/money-category-kind-check";
import {
  moneyTransactionConditionsForAnalytics,
  resolveAnalyticsFiltersForQuery,
} from "@/lib/money-transaction-analytics-conditions";
import { applyRulesToTransaction } from "@/lib/rules";
import { addCadence } from "@/lib/recurrence";
import type { RecurrenceFormCadence } from "@/lib/recurrence";
import {
  transactionCreateSchema,
  transactionListQuerySchema,
  transactionUpdateSchema,
  categoryKindForTransactionKind,
} from "@/lib/validators/money";
import {
  deleteJournalLotsForLedgerTransaction,
  syncJournalLotsForLedgerTransaction,
} from "@/lib/investment-services/journal-ledger-sync";
import { pageRowsWithHasMore, hasMoreFromExactTotal } from "@/lib/money-list-total-policy";
import { findMoneyCreateRequest, hashMoneyCreateRequest, saveMoneyCreateRequest } from "@/lib/money-create-request";
import { withMoneyLedger } from "@/lib/money-ledger";
import { checkedMinor } from "@/lib/money-minor";
import { MoneyServiceError, type MoneyServiceReason } from "@/lib/money-service-error";
import { assertWorkspaceAppAccess } from "@/lib/workspace-app-access";
import type { MoneyWorkspaceCtx } from "@/lib/money-services/types";

const TOP_AMOUNTS_WINDOW_MS = 90 * 24 * 60 * 60 * 1000;

const sortColumnMap = {
  occurredAt: moneyTransaction.occurredAt,
  amountMinor: moneyTransaction.amountMinor,
  kind: moneyTransaction.kind,
  createdAt: moneyTransaction.createdAt,
} as const;

export async function listMoneyTopAmounts(workspaceId: string, limit = 3) {
  const since = new Date(Date.now() - TOP_AMOUNTS_WINDOW_MS);
  return db
    .select({
      amountMinor: moneyTransaction.amountMinor,
      usageCount: sql<number>`count(*)::int`.as("usage_count"),
    })
    .from(moneyTransaction)
    .where(
      and(
        eq(moneyTransaction.workspaceId, workspaceId),
        gte(moneyTransaction.occurredAt, since),
      ),
    )
    .groupBy(moneyTransaction.amountMinor)
    .orderBy(desc(sql`usage_count`), asc(moneyTransaction.amountMinor))
    .limit(limit);
}

export type SerializedMoneyTransaction = {
  id: string;
  workspaceId: string;
  accountId: string;
  kind: string;
  amountMinor: number;
  occurredAt: string;
  categoryId: string | null;
  merchantId: string | null;
  notes: string | null;
  createdBySub: string | null;
  transferPairId: string | null;
  transferDirection: "out" | "in" | null;
  fromAccountId: string | null;
  toAccountId: string | null;
  needsReview: boolean;
  reviewReason: MoneyServiceReason | null;
  excludeFromAnalyticsAndBudget: boolean;
  createdAt: string;
  updatedAt: string;
  tagIds: string[];
};

async function loadTxForUpdate(tx: MoneyTx, workspaceId: string, id: string) {
  const scope = eq(moneyTransaction.workspaceId, workspaceId);
  const target = tx.select({ pairId: moneyTransaction.transferPairId }).from(moneyTransaction)
    .where(and(scope, eq(moneyTransaction.id, id)));
  const rows = await tx.select().from(moneyTransaction).where(and(
    scope,
    or(eq(moneyTransaction.id, id), sql`${moneyTransaction.transferPairId} = (${target})`),
  )).orderBy(asc(moneyTransaction.id)).for("update");
  return rows.find((row) => row.id === id) ?? null;
}

async function loadTagIds(transactionId: string) {
  const links = await db
    .select({ tagId: moneyTransactionTag.tagId })
    .from(moneyTransactionTag)
    .where(eq(moneyTransactionTag.transactionId, transactionId));
  return links.map((l) => l.tagId);
}

type RuleModel = Parameters<typeof applyRulesToTransaction>[1][number];

async function loadActiveRuleModels(workspaceId: string): Promise<RuleModel[]> {
  const rules = await db
    .select({
      kind: moneyRule.kind,
      priority: moneyRule.priority,
      match: moneyRule.match,
      action: moneyRule.action,
    })
    .from(moneyRule)
    .where(
      and(eq(moneyRule.workspaceId, workspaceId), eq(moneyRule.active, true)),
    );

  return rules.map((r) => ({
    kind: r.kind,
    priority: r.priority,
    match: r.match as RuleModel["match"],
    action: r.action as RuleModel["action"],
  }));
}

async function assertTagIdsInWorkspace(
  workspaceId: string,
  tagIds: readonly string[],
): Promise<void> {
  if (!tagIds.length) return;
  const tagsOk = await db
    .select({ id: moneyTag.id })
    .from(moneyTag)
    .where(
      and(eq(moneyTag.workspaceId, workspaceId), inArray(moneyTag.id, [...tagIds])),
    );
  if (tagsOk.length !== tagIds.length) {
    throw new Error("Invalid tag reference");
  }
}

type LedgerRow = typeof moneyTransaction.$inferSelect;
type RawLedgerRow = Omit<LedgerRow, "amountMinor" | "occurredAt" | "createdAt" | "updatedAt"> & {
  amountMinor: string;
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
};
type DetailedRow = {
  entry: RawLedgerRow;
  tagIds: string[];
  pair: RawLedgerRow[];
  investmentLinked: boolean;
};

function serializeRow(row: LedgerRow, tagIds: string[], pair: LedgerRow[] = [], investmentLinked = false): SerializedMoneyTransaction {
  let reviewReason: MoneyServiceReason | null = null;
  if (row.kind === "transfer") {
    try {
      accountEffectsForRows([row], pair);
    } catch (error) {
      if (!(error instanceof MoneyServiceError) || error.reason === "UNSAFE_STORED_MINOR") throw error;
      reviewReason = error.reason;
    }
  } else if (investmentLinked && row.balanceApplied === null) {
    reviewReason = "UNKNOWN_INVESTMENT_EFFECT";
  }
  return {
    ...row,
    occurredAt: row.occurredAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    fromAccountId: reviewReason ? null : pair.find((leg) => leg.transferDirection === "out")?.accountId ?? null,
    toAccountId: reviewReason ? null : pair.find((leg) => leg.transferDirection === "in")?.accountId ?? null,
    needsReview: reviewReason !== null,
    reviewReason,
    tagIds,
  };
}

function jsonLedgerRow(alias: "p" | "s") {
  const row = sql.identifier(alias);
  return sql`jsonb_build_object(
    'id', ${row}.id, 'workspaceId', ${row}.workspace_id, 'accountId', ${row}.account_id,
    'kind', ${row}.kind, 'amountMinor', ${row}.amount_minor::text, 'occurredAt', ${row}.occurred_at,
    'categoryId', ${row}.category_id, 'merchantId', ${row}.merchant_id, 'notes', ${row}.notes,
    'createdBySub', ${row}.created_by_sub, 'transferPairId', ${row}.transfer_pair_id,
    'transferDirection', ${row}.transfer_direction, 'balanceApplied', ${row}.balance_applied,
    'recurrenceSourceId', ${row}.recurrence_source_id, 'recurrenceScheduledAt', ${row}.recurrence_scheduled_at,
    'excludeFromAnalyticsAndBudget', ${row}.exclude_from_analytics_and_budget,
    'createdAt', ${row}.created_at, 'updatedAt', ${row}.updated_at
  )`;
}

function rawLedgerRow(row: RawLedgerRow): LedgerRow {
  return {
    ...row, amountMinor: checkedMinor(row.amountMinor, "stored"), occurredAt: new Date(row.occurredAt),
    createdAt: new Date(row.createdAt), updatedAt: new Date(row.updatedAt),
    recurrenceScheduledAt: row.recurrenceScheduledAt ? new Date(row.recurrenceScheduledAt) : null,
  };
}

async function readMoneyLedgerPage(
  workspaceId: string,
  pageQuery: SQL,
  sort: SQL,
  totalQuery: SQL,
) {
  const [result] = await db.execute<{ data: DetailedRow[]; total: number | null }>(sql`
    WITH ledger_page AS MATERIALIZED (${pageQuery}),
    ledger_pairs AS (
      SELECT s.transfer_pair_id AS id, jsonb_agg(${jsonLedgerRow("s")} ORDER BY s.id) AS rows
      FROM money_transaction AS s
      WHERE s.workspace_id = ${workspaceId}
        AND s.transfer_pair_id IN (SELECT transfer_pair_id FROM ledger_page WHERE transfer_pair_id IS NOT NULL)
      GROUP BY s.transfer_pair_id
    ),
    ledger_tags AS (
      SELECT l.transaction_id AS id, jsonb_agg(l.tag_id ORDER BY l.tag_id) AS ids
      FROM money_transaction_tag AS l
      JOIN money_tag AS t ON t.id = l.tag_id AND t.workspace_id = ${workspaceId}
      WHERE l.transaction_id IN (SELECT id FROM ledger_page)
      GROUP BY l.transaction_id
    )
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'entry', ${jsonLedgerRow("p")}, 'tagIds', coalesce(tags.ids, '[]'::jsonb),
      'pair', coalesce(pairs.rows, '[]'::jsonb),
      'investmentLinked', EXISTS (SELECT 1 FROM money_transaction_investment AS i WHERE i.transaction_id = p.id)
    ) ORDER BY ${sort}), '[]'::jsonb) AS data,
    (${totalQuery}) AS total
    FROM ledger_page AS p
    LEFT JOIN ledger_pairs AS pairs ON pairs.id = p.transfer_pair_id
    LEFT JOIN ledger_tags AS tags ON tags.id = p.id
  `);
  return {
    total: result.total,
    data: result.data.map(({ entry, tagIds, pair, investmentLinked }) =>
      serializeRow(rawLedgerRow(entry), tagIds, pair.map(rawLedgerRow), investmentLinked)),
  };
}

export async function getMoneyTransaction(
  workspaceId: string,
  id: string,
): Promise<SerializedMoneyTransaction | null> {
  const result = await readMoneyLedgerPage(workspaceId, sql`
    SELECT * FROM ${moneyTransaction}
    WHERE ${moneyTransaction.workspaceId} = ${workspaceId} AND ${moneyTransaction.id} = ${id}
  `, sql`p.id`, sql`NULL::int`);
  return result.data[0] ?? null;
}

export async function listMoneyTransactions(
  workspaceId: string,
  rawQuery: unknown,
  legacy?: { accountId?: string | null; categoryId?: string | null },
): Promise<{
  data: SerializedMoneyTransaction[];
  total: number | null;
  hasMore: boolean;
  page: number;
  pageSize: number;
  nextCursor: string | null;
}> {
  const parsed = transactionListQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues.map((i) => i.message).join("; ") || "Invalid query",
    );
  }

  const q = parsed.data;
  const filterSlice: Parameters<typeof moneyTransactionConditionsForAnalytics>[1] =
    {
      from: q.from,
      to: q.to,
      accountIds: q.accountIds,
      categoryIds: q.categoryIds,
      merchantIds: q.merchantIds,
      tagIds: q.tagIds,
      kinds: q.kinds,
      accountTypes: q.accountTypes,
      excludeAccountTypes: q.excludeAccountTypes,
      recurrence: q.recurrence,
      recurrenceSourceIds: q.recurrenceSourceIds,
    };

  const resolvedFilters = await resolveAnalyticsFiltersForQuery(
    workspaceId,
    filterSlice,
  );
  const conditions = moneyTransactionConditionsForAnalytics(
    workspaceId,
    resolvedFilters,
  );

  const legacyAccountId = legacy?.accountId ?? undefined;
  const legacyCategoryId = legacy?.categoryId ?? undefined;
  if (legacyAccountId && z.string().uuid().safeParse(legacyAccountId).success) {
    conditions.push(eq(moneyTransaction.accountId, legacyAccountId));
  }
  if (
    legacyCategoryId &&
    z.string().uuid().safeParse(legacyCategoryId).success
  ) {
    conditions.push(eq(moneyTransaction.categoryId, legacyCategoryId));
  }

  const whereClause = and(...conditions);
  const orderCol = sortColumnMap[q.sort];
  const orderExpr = q.dir === "asc" ? asc(orderCol) : desc(orderCol);
  const idOrder = q.dir === "asc" ? asc(moneyTransaction.id) : desc(moneyTransaction.id);

  const useKeyset = Boolean(q.cursor) && q.sort === "occurredAt";
  if (useKeyset && q.cursor) {
    try {
      const decoded = Buffer.from(q.cursor, "base64url").toString("utf8");
      const sep = decoded.lastIndexOf("|");
      if (sep <= 0) throw new Error("bad cursor");
      const occurredAt = new Date(decoded.slice(0, sep));
      const id = decoded.slice(sep + 1);
      if (!Number.isFinite(occurredAt.getTime()) || !id) throw new Error("bad cursor");
      if (q.dir === "desc") {
        conditions.push(
          or(
            lt(moneyTransaction.occurredAt, occurredAt),
            and(
              eq(moneyTransaction.occurredAt, occurredAt),
              lt(moneyTransaction.id, id),
            ),
          )!,
        );
      } else {
        conditions.push(
          or(
            sql`${moneyTransaction.occurredAt} > ${occurredAt}`,
            and(
              eq(moneyTransaction.occurredAt, occurredAt),
              gt(moneyTransaction.id, id),
            ),
          )!,
        );
      }
    } catch {
      throw new Error("Invalid cursor");
    }
  }

  const listWhere = and(...conditions);
  const offset = useKeyset ? 0 : (q.page - 1) * q.pageSize;
  const includeTotal = q.includeTotal;

  const direction = q.dir === "asc" ? sql`ASC` : sql`DESC`;
  const result = await readMoneyLedgerPage(workspaceId, sql`
    SELECT * FROM ${moneyTransaction} WHERE ${listWhere}
    ORDER BY ${orderExpr}, ${idOrder}
    LIMIT ${includeTotal ? q.pageSize : q.pageSize + 1} OFFSET ${offset}
  `, sql`p.${sql.identifier(orderCol.name)} ${direction}, p.id ${direction}`,
  includeTotal ? sql`SELECT count(*)::int FROM ${moneyTransaction} WHERE ${whereClause}` : sql`NULL::int`);
  const total = result.total;
  const { data, hasMore } = total === null
    ? pageRowsWithHasMore(result.data, q.pageSize)
    : { data: result.data, hasMore: hasMoreFromExactTotal(q.page, q.pageSize, total) };

  return {
    data,
    total,
    hasMore,
    page: q.page,
    pageSize: q.pageSize,
    nextCursor:
      q.sort === "occurredAt" && data.length === q.pageSize
        ? Buffer.from(
            `${data[data.length - 1]!.occurredAt}|${data[data.length - 1]!.id}`,
            "utf8",
          ).toString("base64url")
        : null,
  };
}

async function assertTransactionAccess(ctx: MoneyWorkspaceCtx) {
  if (!await assertWorkspaceAppAccess(ctx.userSub, ctx.workspaceId, "money")) {
    throw new MoneyServiceError("FORBIDDEN", "FORBIDDEN");
  }
}

async function assertAccountCurrencies(tx: MoneyTx, workspaceId: string, ids: string[], expected: string | null) {
  const accounts = await tx.select({ currency: moneyAccount.currency }).from(moneyAccount).where(and(
    eq(moneyAccount.workspaceId, workspaceId), inArray(moneyAccount.id, ids),
  ));
  const currencies = new Set(accounts.map((account) => account.currency));
  if (currencies.size > 1 || (expected && !currencies.has(expected))) {
    throw new MoneyServiceError("CONFLICT", "MIXED_CURRENCY");
  }
}

export async function createMoneyTransaction(
  ctx: MoneyWorkspaceCtx,
  body: unknown,
): Promise<SerializedMoneyTransaction> {
  const parsed = transactionCreateSchema.safeParse(body);
  if (!parsed.success) {
    const reason = parsed.error.issues.some((issue) => issue.path[0] === "amountMinor") ? "INVALID_MINOR" : "INVALID_INPUT";
    throw new MoneyServiceError("BAD_REQUEST", reason);
  }

  await assertTransactionAccess(ctx);
  return withMoneyLedger(ctx.workspaceId, async ({ tx, workspaces }) => {
    await assertTransactionAccess(ctx);
    const clientRequestId = parsed.data.clientRequestId;
    const requestHash = clientRequestId ? hashMoneyCreateRequest(parsed.data) : null;
    if (clientRequestId) {
      const previous = await findMoneyCreateRequest(tx, ctx, clientRequestId);
      if (previous) {
        if (previous.requestHash !== requestHash) throw new MoneyServiceError("CONFLICT", "REQUEST_CHANGED");
        const transaction = await getMoneyTransaction(ctx.workspaceId, previous.transactionId);
        if (!transaction) throw new MoneyServiceError("CONFLICT", "REQUEST_DELETED");
        return transaction;
      }
    }

    async function completed(row: SerializedMoneyTransaction) {
      if (!clientRequestId || !requestHash) return row;
      await saveMoneyCreateRequest(tx, ctx, { clientRequestId, requestHash, transactionId: row.id });
      const detail = await getMoneyTransaction(ctx.workspaceId, row.id);
      if (!detail) throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
      return detail;
    }

    const toAccountId = parsed.data.kind === "transfer" ? parsed.data.toAccountId! : null;
    const accountIds = toAccountId ? [parsed.data.accountId, toAccountId] : [parsed.data.accountId];
    await lockAccountsSorted(tx, ctx.workspaceId, accountIds);
    await assertAccountCurrencies(tx, ctx.workspaceId, accountIds, workspaces.get(ctx.workspaceId.toLowerCase())!.defaultCurrency);

  const kind = parsed.data.kind;
  const occurredAt = parsed.data.occurredAt
    ? new Date(parsed.data.occurredAt)
    : new Date();
  const excludeFromAnalyticsAndBudget =
    parsed.data.excludeFromAnalyticsAndBudget ?? false;

  const ruleModels = await loadActiveRuleModels(ctx.workspaceId);

  const afterRules = applyRulesToTransaction(
    {
      kind,
      accountId: parsed.data.accountId,
      merchantId: parsed.data.merchantId ?? null,
      categoryId: parsed.data.categoryId ?? null,
      tagIds: parsed.data.tagIds ?? [],
    },
    ruleModels,
  );

  if (kind !== "transfer" && afterRules.categoryId) {
    const expected = categoryKindForTransactionKind(kind);
    if (expected) {
      await assertCategoryKindMatches(
        ctx.workspaceId,
        afterRules.categoryId,
        expected,
      );
    }
  }

  const baseTagIds = [...new Set(afterRules.tagIds ?? [])];
  await assertTagIdsInWorkspace(ctx.workspaceId, baseTagIds);

  const normalizedTagNames = [
    ...new Set(
      (parsed.data.tagNames ?? [])
        .map((n) => n.trim())
        .filter((n) => n.length > 0),
    ),
  ];
  if (normalizedTagNames.length > 50) {
    throw new Error("Too many tags");
  }

      const fromNames: string[] = [];
      if (normalizedTagNames.length > 0) {
        const existingTags = await tx
          .select({ id: moneyTag.id, name: moneyTag.name })
          .from(moneyTag)
          .where(
            and(
              eq(moneyTag.workspaceId, ctx.workspaceId),
              inArray(moneyTag.name, normalizedTagNames),
            ),
          );
        const tagIdByName = new Map(existingTags.map((t) => [t.name, t.id]));
        const missingNames = normalizedTagNames.filter(
          (name) => !tagIdByName.has(name),
        );
        if (missingNames.length > 0) {
          const insertedTags = await tx
            .insert(moneyTag)
            .values(
              missingNames.map((name) => ({
                workspaceId: ctx.workspaceId,
                name,
              })),
            )
            .returning({ id: moneyTag.id, name: moneyTag.name });
          for (const t of insertedTags) {
            tagIdByName.set(t.name, t.id);
          }
        }
        for (const name of normalizedTagNames) {
          const id = tagIdByName.get(name);
          if (id) fromNames.push(id);
        }
      }

      const uniqueTags = [...new Set([...baseTagIds, ...fromNames])];

      let recurrenceSourceId: string | null = null;
      if (parsed.data.recurrence && kind !== "transfer") {
        const recurrenceName =
          parsed.data.recurrence.name?.trim() ||
          parsed.data.notes?.trim()?.slice(0, 200) ||
          "Recurrence";
        const nextRunAt = addCadence(
          occurredAt,
          parsed.data.recurrence.cadence as RecurrenceFormCadence,
        );
        const [tpl] = await tx
          .insert(moneyRecurrentTemplate)
          .values({
            workspaceId: ctx.workspaceId,
            name: recurrenceName,
            cadence: parsed.data.recurrence.cadence,
            nextRunAt,
            template: {
              accountId: parsed.data.accountId,
              kind,
              amountMinor: parsed.data.amountMinor,
              categoryId: afterRules.categoryId ?? null,
              merchantId: afterRules.merchantId ?? parsed.data.merchantId ?? null,
              notes: parsed.data.notes ?? null,
              tagIds: uniqueTags,
              excludeFromAnalyticsAndBudget,
            },
            active: true,
          })
          .returning({ id: moneyRecurrentTemplate.id });
        recurrenceSourceId = tpl.id;
      }

      if (kind !== "transfer") {
        const [row] = await tx
          .insert(moneyTransaction)
          .values({
            workspaceId: ctx.workspaceId,
            accountId: parsed.data.accountId,
            kind,
            amountMinor: parsed.data.amountMinor,
            occurredAt,
            categoryId: afterRules.categoryId ?? null,
            merchantId: afterRules.merchantId ?? parsed.data.merchantId ?? null,
            notes: parsed.data.notes ?? null,
            createdBySub: ctx.userSub,
            recurrenceSourceId,
            balanceApplied: true,
            excludeFromAnalyticsAndBudget,
          })
          .returning();

        if (uniqueTags.length) {
          await tx.insert(moneyTransactionTag).values(
            uniqueTags.map((tagId) => ({
              transactionId: row.id,
              tagId,
            })),
          );
        }

        await applyBalanceDeltaAfterLock(tx, ctx.workspaceId, row.accountId, kind === "expense" ? -row.amountMinor : row.amountMinor);
        return completed(serializeRow(row, uniqueTags));
      }

      const transferPairId = randomUUID();
      const transferValues = {
        workspaceId: ctx.workspaceId,
        kind,
        amountMinor: parsed.data.amountMinor,
        occurredAt,
        categoryId: null,
        merchantId: null,
        createdBySub: ctx.userSub,
        transferPairId,
        balanceApplied: true,
        excludeFromAnalyticsAndBudget,
      } as const;
      const [fromRow] = await tx
        .insert(moneyTransaction)
        .values({
          ...transferValues,
          accountId: parsed.data.accountId,
          notes: parsed.data.notes ?? null,
          transferDirection: "out",
        })
        .returning();
      const [toRow] = await tx
        .insert(moneyTransaction)
        .values({
          ...transferValues,
          accountId: toAccountId!,
          notes: parsed.data.notes ?? null,
          transferDirection: "in",
        })
        .returning();

      if (uniqueTags.length) {
        await tx.insert(moneyTransactionTag).values(
          [fromRow.id, toRow.id].flatMap((transactionId) =>
            uniqueTags.map((tagId) => ({
              transactionId,
              tagId,
            })),
          ),
        );
      }

      await applyBalanceDeltaAfterLock(tx, ctx.workspaceId, fromRow.accountId, -fromRow.amountMinor);
      await applyBalanceDeltaAfterLock(tx, ctx.workspaceId, toRow.accountId, toRow.amountMinor);
      return completed(serializeRow(fromRow, uniqueTags, [fromRow, toRow]));
  });
}

async function assertKnownInvestmentEffect(tx: MoneyTx, row: LedgerRow) {
  if (row.balanceApplied !== null) return;
  const linked = await tx.select({ id: moneyTransactionInvestment.transactionId }).from(moneyTransactionInvestment)
    .where(eq(moneyTransactionInvestment.transactionId, row.id)).limit(1);
  if (linked.length) throw new MoneyServiceError("CONFLICT", "UNKNOWN_INVESTMENT_EFFECT");
}

async function replaceTransactionTags(tx: MoneyTx, ids: string[], tags: string[]) {
  await tx.delete(moneyTransactionTag).where(inArray(moneyTransactionTag.transactionId, ids));
  if (tags.length) {
    await tx.insert(moneyTransactionTag).values(ids.flatMap((transactionId) =>
      tags.map((tagId) => ({ transactionId, tagId }))));
  }
}

async function applyTransactionChanges(
  tx: MoneyTx,
  workspaceId: string,
  before: Map<string, number>,
  after: Map<string, number>,
) {
  for (const accountId of new Set([...before.keys(), ...after.keys()])) {
    const delta = checkedMinor(BigInt(after.get(accountId) ?? 0) - BigInt(before.get(accountId) ?? 0));
    await applyBalanceDeltaAfterLock(tx, workspaceId, accountId, delta);
  }
}

export async function updateMoneyTransaction(
  ctx: MoneyWorkspaceCtx,
  id: string,
  body: unknown,
): Promise<SerializedMoneyTransaction> {
  const parsed = transactionUpdateSchema.safeParse(body);
  if (!parsed.success) throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
  const patch = parsed.data;
  await assertTransactionAccess(ctx);
  return withMoneyLedger(ctx.workspaceId, async ({ tx, workspaces }) => {
    await assertTransactionAccess(ctx);
    const existing = await loadTxForUpdate(tx, ctx.workspaceId, id);
    if (!existing) throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
    await assertKnownInvestmentEffect(tx, existing);
    const nextKind = patch.kind ?? existing.kind;
    const isTransfer = existing.kind === "transfer";
    if (isTransfer !== (nextKind === "transfer")) throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
    const amountMinor = patch.amountMinor ?? existing.amountMinor;
    const occurredAt = patch.occurredAt ? new Date(patch.occurredAt) : existing.occurredAt;
    const common = {
      amountMinor, occurredAt, updatedAt: new Date(),
      excludeFromAnalyticsAndBudget: patch.excludeFromAnalyticsAndBudget,
      notes: patch.notes,
    };
    const currency = workspaces.get(ctx.workspaceId.toLowerCase())!.defaultCurrency;
    const rowWhere = (entryId: string) => and(eq(moneyTransaction.id, entryId), eq(moneyTransaction.workspaceId, ctx.workspaceId));
    const tags = [...new Set(patch.tagIds ?? await loadTagIds(id))];
    await assertTagIdsInWorkspace(ctx.workspaceId, tags);

    if (isTransfer) {
      const pair = existing.transferPairId ? await loadTransferPairRows(tx, ctx.workspaceId, existing.transferPairId) : [];
      if (!pair.length) throw new MoneyServiceError("CONFLICT", "MISSING_DIRECTION");
      const before = accountEffectsForRows(pair, pair);
      const outgoing = pair.find((leg) => leg.transferDirection === "out")!;
      const incoming = pair.find((leg) => leg.transferDirection === "in")!;
      const hasEndpoint = patch.accountId !== undefined || patch.toAccountId !== undefined;
      if (hasEndpoint && (!patch.accountId || !patch.toAccountId || patch.accountId === patch.toAccountId)) {
        throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
      }
      const outAccount = patch.accountId ?? outgoing.accountId;
      const inAccount = patch.toAccountId ?? incoming.accountId;
      await lockAccountsSorted(tx, ctx.workspaceId, [outgoing.accountId, incoming.accountId, outAccount, inAccount]);
      await assertAccountCurrencies(tx, ctx.workspaceId, [outgoing.accountId, incoming.accountId, outAccount, inAccount], currency);
      const [out] = await tx.update(moneyTransaction).set({ ...common, accountId: outAccount })
        .where(rowWhere(outgoing.id)).returning();
      const [into] = await tx.update(moneyTransaction).set({ ...common, accountId: inAccount })
        .where(rowWhere(incoming.id)).returning();
      if (!out || !into) throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
      const after = [out, into];
      await applyTransactionChanges(tx, ctx.workspaceId, before, accountEffectsForRows(after, after));
      if (patch.tagIds !== undefined) await replaceTransactionTags(tx, after.map((row) => row.id), tags);
      return serializeRow(id === out.id ? out : into, tags, after);
    }

    if (existing.transferPairId || patch.toAccountId) throw new MoneyServiceError("CONFLICT", "INVALID_PAIR");
    const accountId = patch.accountId ?? existing.accountId;
    await lockAccountsSorted(tx, ctx.workspaceId, [existing.accountId, accountId]);
    await assertAccountCurrencies(tx, ctx.workspaceId, [existing.accountId, accountId], currency);
    const rules = await loadActiveRuleModels(ctx.workspaceId);
    const updatedFields = applyRulesToTransaction({
      kind: nextKind, accountId, tagIds: tags,
      merchantId: patch.merchantId === undefined ? existing.merchantId : patch.merchantId,
      categoryId: patch.categoryId === undefined ? existing.categoryId : patch.categoryId,
    }, rules);
    const categoryKind = categoryKindForTransactionKind(nextKind);
    if (updatedFields.categoryId && categoryKind) {
      await assertCategoryKindMatches(ctx.workspaceId, updatedFields.categoryId, categoryKind);
    }
    const newTags = [...new Set(updatedFields.tagIds ?? [])];
    await assertTagIdsInWorkspace(ctx.workspaceId, newTags);
    const [row] = await tx.update(moneyTransaction).set({
      ...common, accountId, kind: nextKind,
      categoryId: updatedFields.categoryId ?? null, merchantId: updatedFields.merchantId ?? null,
    }).where(rowWhere(id)).returning();
    if (!row) throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
    await applyTransactionChanges(tx, ctx.workspaceId, accountEffectsForRows([existing], null), accountEffectsForRows([row], null));
    await replaceTransactionTags(tx, [id], newTags);
    await syncJournalLotsForLedgerTransaction(tx, ctx.workspaceId, {
      transactionId: id, kind: row.kind, amountMinor: row.amountMinor, occurredAt: row.occurredAt,
      notes: row.notes, accountId: row.accountId,
    });
    return serializeRow(row, newTags);
  });
}

export async function deleteMoneyTransaction(
  ctx: MoneyWorkspaceCtx,
  id: string,
): Promise<boolean> {
  await assertTransactionAccess(ctx);
  return withMoneyLedger(ctx.workspaceId, async ({ tx }) => {
    await assertTransactionAccess(ctx);
    const existing = await loadTxForUpdate(tx, ctx.workspaceId, id);
    if (!existing) return false;
    await assertKnownInvestmentEffect(tx, existing);
    if (existing.kind !== "transfer" && existing.transferPairId) throw new MoneyServiceError("CONFLICT", "INVALID_PAIR");
    await deleteJournalLotsForLedgerTransaction(tx, ctx.workspaceId, id);
    await applyBalanceAfterTransactionDelete(tx, ctx.workspaceId, existing);
    return true;
  });
}

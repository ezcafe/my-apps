import { and, asc, eq, inArray } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { moneyAccount, moneyTransaction } from "@/db/schema/money";
import { checkedMinor } from "@/lib/money-minor";
import { MoneyServiceError } from "@/lib/money-service-error";

export type MoneyTx = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

export type TxRowForBalance = {
  id: string;
  accountId: string;
  kind: "expense" | "income" | "transfer";
  amountMinor: number;
  occurredAt: Date;
  createdAt: Date;
  transferPairId: string | null;
  transferDirection?: "out" | "in" | null;
};

export function sortTransferPairRows(rows: TxRowForBalance[]): TxRowForBalance[] {
  return [...rows].sort((a, b) => {
    const ta = a.occurredAt.getTime() - b.occurredAt.getTime();
    if (ta !== 0) return ta;
    const ca = a.createdAt.getTime() - b.createdAt.getTime();
    if (ca !== 0) return ca;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Signed effect of this row on `row.accountId`.
 * For a two-leg transfer, pass the ordered pair (first = out, second = in).
 */
export function effectOnAccount(
  row: TxRowForBalance,
  pair: TxRowForBalance[] | null,
): number {
  const amt = checkedMinor(row.amountMinor, "stored");
  if (row.kind === "expense") return -amt;
  if (row.kind === "income") return amt;
  if (!row.transferPairId || !row.transferDirection || !pair || pair.length !== 2) {
    throw new MoneyServiceError("CONFLICT", "MISSING_DIRECTION");
  }
  const out = pair.find((leg) => leg.transferDirection === "out");
  const incoming = pair.find((leg) => leg.transferDirection === "in");
  if (!out || !incoming || out.accountId === incoming.accountId || out.amountMinor !== incoming.amountMinor ||
      out.amountMinor <= 0 || out.occurredAt.getTime() !== incoming.occurredAt.getTime() ||
      pair.some((leg) => leg.kind !== "transfer" || leg.transferPairId !== row.transferPairId) ||
      !pair.some((leg) => leg.id === row.id)) {
    throw new MoneyServiceError("CONFLICT", "INVALID_PAIR");
  }
  return row.transferDirection === "out" ? -amt : amt;
}

export async function loadTransferPairRows(
  tx: MoneyTx,
  workspaceId: string,
  transferPairId: string,
): Promise<TxRowForBalance[]> {
  const rows = await tx
    .select({
      id: moneyTransaction.id,
      accountId: moneyTransaction.accountId,
      kind: moneyTransaction.kind,
      amountMinor: moneyTransaction.amountMinor,
      occurredAt: moneyTransaction.occurredAt,
      createdAt: moneyTransaction.createdAt,
      transferPairId: moneyTransaction.transferPairId,
      transferDirection: moneyTransaction.transferDirection,
    })
    .from(moneyTransaction)
    .where(
      and(
        eq(moneyTransaction.workspaceId, workspaceId),
        eq(moneyTransaction.transferPairId, transferPairId),
      ),
    )
    .orderBy(asc(moneyTransaction.id))
    .for("update");
  return rows;
}

export async function resolveOrderedPair(
  tx: MoneyTx,
  workspaceId: string,
  row: TxRowForBalance,
): Promise<TxRowForBalance[] | null> {
  if (row.kind !== "transfer" || !row.transferPairId) return null;
  const rows = await loadTransferPairRows(tx, workspaceId, row.transferPairId);
  if (rows.length !== 2) return null;
  return rows;
}

export async function effectOnAccountForRow(
  tx: MoneyTx,
  workspaceId: string,
  row: TxRowForBalance,
): Promise<number> {
  const pair = await resolveOrderedPair(tx, workspaceId, row);
  return effectOnAccount(row, pair);
}

export async function lockAccountsSorted(
  tx: MoneyTx,
  workspaceId: string,
  accountIds: string[],
): Promise<void> {
  const unique = [...new Set(accountIds)].sort();
  if (unique.length === 0) return;
  const rows = await tx
    .select({ id: moneyAccount.id })
    .from(moneyAccount)
    .where(
      and(
        eq(moneyAccount.workspaceId, workspaceId),
        inArray(moneyAccount.id, unique),
      ),
    )
    .orderBy(asc(moneyAccount.id))
    .for("update");

  if (rows.length !== unique.length) {
    throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
  }
}

export async function applyBalanceDeltaAfterLock(
  tx: MoneyTx,
  workspaceId: string,
  accountId: string,
  delta: number,
): Promise<void> {
  const safeDelta = checkedMinor(delta);
  if (safeDelta === 0) return;
  const scope = and(eq(moneyAccount.id, accountId), eq(moneyAccount.workspaceId, workspaceId));
  const [account] = await tx.select({ balance: moneyAccount.balanceMinor }).from(moneyAccount).where(scope);
  if (!account) throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
  const balanceMinor = checkedMinor(BigInt(account.balance) + BigInt(safeDelta));
  const [changed] = await tx.update(moneyAccount).set({ balanceMinor }).where(scope).returning({ id: moneyAccount.id });
  if (!changed) throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
}

export async function applyBalanceDelta(
  tx: MoneyTx,
  workspaceId: string,
  accountId: string,
  delta: number,
): Promise<void> {
  if (delta === 0) return;
  await lockAccountsSorted(tx, workspaceId, [accountId]);
  await applyBalanceDeltaAfterLock(tx, workspaceId, accountId, delta);
}

/** Apply net deltas per account (locks all involved accounts in sorted order first). */
export async function applyBalanceDeltas(
  tx: MoneyTx,
  workspaceId: string,
  deltasByAccount: Map<string, number>,
): Promise<void> {
  const entries = [...deltasByAccount.entries()].filter(([, d]) => d !== 0);
  if (entries.length === 0) return;
  await lockAccountsSorted(
    tx,
    workspaceId,
    entries.map(([id]) => id),
  );
  for (const [accountId, delta] of entries) {
    await applyBalanceDeltaAfterLock(tx, workspaceId, accountId, delta);
  }
}

export async function applyTransactionBalanceEffect(
  tx: MoneyTx,
  workspaceId: string,
  row: TxRowForBalance,
  sign: 1 | -1,
): Promise<void> {
  const e = await effectOnAccountForRow(tx, workspaceId, row);
  await applyBalanceDelta(tx, workspaceId, row.accountId, sign * e);
}

/** Per-account effects for each row in `rows` using one ordered pair context. */
export function accountEffectsForRows(
  rows: TxRowForBalance[],
  orderedPair: TxRowForBalance[] | null,
): Map<string, number> {
  const totals = new Map<string, bigint>();
  const pair = orderedPair && orderedPair.length === 2 ? orderedPair : null;
  for (const r of rows) {
    const e = effectOnAccount(r, pair);
    totals.set(r.accountId, (totals.get(r.accountId) ?? BigInt(0)) + BigInt(e));
  }
  return new Map([...totals].map(([id, total]) => [id, checkedMinor(total)]));
}

export async function accountEffectsSnapshotForTransaction(
  tx: MoneyTx,
  workspaceId: string,
  row: TxRowForBalance,
): Promise<Map<string, number>> {
  if (row.kind === "transfer" && row.transferPairId) {
    const pairRows = await loadTransferPairRows(
      tx,
      workspaceId,
      row.transferPairId,
    );
    const ordered = pairRows.length === 2 ? pairRows : null;
    return accountEffectsForRows(pairRows, ordered);
  }
  const m = new Map<string, number>();
  m.set(row.accountId, effectOnAccount(row, null));
  return m;
}

/**
 * Call after the row is updated in `tx`. Pass `oldTotals` from
 * `accountEffectsSnapshotForTransaction` run **before** the UPDATE so pair rows
 * are read from pre-update state.
 */
export async function applyBalanceAfterTransactionUpdate(
  tx: MoneyTx,
  workspaceId: string,
  oldTotals: Map<string, number>,
  after: TxRowForBalance,
): Promise<void> {
  const newTotals = await accountEffectsSnapshotForTransaction(
    tx,
    workspaceId,
    after,
  );
  const deltas = new Map<string, number>();
  const keys = new Set([...oldTotals.keys(), ...newTotals.keys()]);
  for (const k of keys) {
    deltas.set(k, checkedMinor(BigInt(newTotals.get(k) ?? 0) - BigInt(oldTotals.get(k) ?? 0)));
  }
  await applyBalanceDeltas(tx, workspaceId, deltas);
}

export async function applyBalanceAfterTransactionDelete(
  tx: MoneyTx,
  workspaceId: string,
  deleted: TxRowForBalance,
): Promise<void> {
  const pair = deleted.transferPairId ? await loadTransferPairRows(tx, workspaceId, deleted.transferPairId) : null;
  const rows = pair ?? [deleted];
  const before = accountEffectsForRows(rows, pair);
  await lockAccountsSorted(tx, workspaceId, [...before.keys()]);
  const removed = await tx.delete(moneyTransaction).where(and(
    eq(moneyTransaction.workspaceId, workspaceId),
    inArray(moneyTransaction.id, rows.map((row) => row.id)),
  )).returning({ id: moneyTransaction.id });
  if (removed.length !== rows.length) throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
  for (const [accountId, amount] of before) {
    await applyBalanceDeltaAfterLock(tx, workspaceId, accountId, -amount);
  }
}

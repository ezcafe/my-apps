import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { moneyAccount, moneyTransaction } from "@/db/schema/money";
import {
  effectOnAccount,
  type TxRowForBalance,
} from "@/lib/money-account-balance";

import { checkedMinor } from "@/lib/money-minor";
import { MoneyServiceError } from "@/lib/money-service-error";

export type BalanceSeriesPoint = { date: string; totalMinor: number };

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatUtcDate(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function endOfUtcDay(dateStr: string): Date {
  const [y, mo, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y!, mo! - 1, d!, 23, 59, 59, 999));
}

function daysBetweenInclusive(fromDate: string, toDate: string): string[] {
  const out: string[] = [];
  const [y0, m0, d0] = fromDate.split("-").map(Number);
  const [y1, m1, d1] = toDate.split("-").map(Number);
  const cur = new Date(Date.UTC(y0!, m0! - 1, d0!));
  const end = new Date(Date.UTC(y1!, m1! - 1, d1!));
  while (cur.getTime() <= end.getTime()) {
    out.push(formatUtcDate(cur));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

function monthEndDatesBetween(fromDate: string, toDate: string): string[] {
  const days = daysBetweenInclusive(fromDate, toDate);
  const byMonth = new Map<string, string>();
  for (const d of days) {
    byMonth.set(d.slice(0, 7), d);
  }
  return [...byMonth.values()].sort();
}

type BalanceEntry = {
  id: string;
  accountId: string;
  kind: TxRowForBalance["kind"];
  amountMinor: string;
  occurredAt: string;
  createdAt: string;
  transferPairId: string | null;
  transferDirection: TxRowForBalance["transferDirection"];
  unknownInvestment: boolean;
};

export async function buildWorkspaceBalanceSeries(
  workspaceId: string,
  fromISO: string,
  toISO: string,
  accountIds?: string[],
): Promise<BalanceSeriesPoint[]> {
  const fromDate = formatUtcDate(new Date(fromISO));
  const toDate = formatUtcDate(new Date(toISO));
  const accountScope = and(
    eq(moneyAccount.workspaceId, workspaceId),
    accountIds?.length ? inArray(moneyAccount.id, accountIds) : undefined,
  );
  const [snapshot] = await db.execute<{
    accounts: Array<{ id: string; balance: string; currency: string }>;
    entries: BalanceEntry[];
    adjustments: Array<{ delta: string; occurredAt: string }>;
  }>(sql`
    WITH selected_accounts AS MATERIALIZED (
      SELECT id, balance_minor, currency FROM money_account WHERE ${accountScope}
    ),
    used_pairs AS (
      SELECT DISTINCT transfer_pair_id FROM money_transaction
      WHERE workspace_id = ${workspaceId} AND account_id IN (SELECT id FROM selected_accounts)
        AND transfer_pair_id IS NOT NULL
    )
    SELECT
      coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'balance', balance_minor::text, 'currency', currency))
        FROM selected_accounts), '[]'::jsonb) AS accounts,
      coalesce((SELECT jsonb_agg(jsonb_build_object(
        'id', t.id, 'accountId', t.account_id, 'kind', t.kind, 'amountMinor', t.amount_minor::text,
        'occurredAt', t.occurred_at, 'createdAt', t.created_at, 'transferPairId', t.transfer_pair_id,
        'transferDirection', t.transfer_direction, 'unknownInvestment', t.balance_applied IS NULL AND EXISTS (
          SELECT 1 FROM money_transaction_investment i WHERE i.transaction_id = t.id
        )
      )) FROM money_transaction t WHERE t.workspace_id = ${workspaceId}
        AND (t.account_id IN (SELECT id FROM selected_accounts) OR t.transfer_pair_id IN (SELECT transfer_pair_id FROM used_pairs))
      ), '[]'::jsonb) AS entries,
      coalesce((SELECT jsonb_agg(jsonb_build_object('delta', delta_minor::text, 'occurredAt', created_at))
        FROM money_balance_adjustment WHERE workspace_id = ${workspaceId}
          AND account_id IN (SELECT id FROM selected_accounts)), '[]'::jsonb) AS adjustments
  `);
  if (!snapshot.accounts.length) return [];
  if (new Set(snapshot.accounts.map((account) => account.currency)).size > 1) {
    throw new MoneyServiceError("CONFLICT", "MIXED_CURRENCY");
  }
  const accounts = new Set(snapshot.accounts.map((account) => account.id));
  const currentTotal = snapshot.accounts.reduce((total, account) => total + BigInt(checkedMinor(account.balance, "stored")), BigInt(0));
  const entries = snapshot.entries.map((entry) => ({
    ...entry, amountMinor: checkedMinor(entry.amountMinor, "stored"),
    occurredAt: new Date(entry.occurredAt), createdAt: new Date(entry.createdAt),
  }));
  const pairs = new Map<string, TxRowForBalance[]>();
  for (const entry of entries) {
    if (!entry.transferPairId) continue;
    const pair = pairs.get(entry.transferPairId) ?? [];
    pair.push(entry);
    pairs.set(entry.transferPairId, pair);
  }
  let latestUnclear = 0;
  const events = snapshot.adjustments.map((adjustment) => ({
    occurredAt: new Date(adjustment.occurredAt), effect: checkedMinor(adjustment.delta, "stored"),
  }));
  for (const row of entries) {
    if (!accounts.has(row.accountId)) continue;
    try {
      if (row.unknownInvestment) throw new MoneyServiceError("CONFLICT", "UNKNOWN_INVESTMENT_EFFECT");
      events.push({ occurredAt: row.occurredAt, effect: effectOnAccount(row, pairs.get(row.transferPairId ?? "") ?? null) });
    } catch (error) {
      if (!(error instanceof MoneyServiceError) || error.reason === "UNSAFE_STORED_MINOR") throw error;
      latestUnclear = Math.max(latestUnclear, row.occurredAt.getTime());
    }
  }

  const days = daysBetweenInclusive(fromDate, toDate);
  const bucketDates = days.length > 90 ? monthEndDatesBetween(fromDate, toDate) : days;
  return computeBalanceSeriesFromTxs(
    checkedMinor(currentTotal, "stored"),
    events,
    bucketDates.filter((date) => endOfUtcDay(date).getTime() >= latestUnclear),
  );
}

/** Exported for unit tests. */
export function computeBalanceSeriesFromTxs(
  currentTotal: number,
  txs: { occurredAt: Date; effect: number }[],
  bucketDates: string[],
): BalanceSeriesPoint[] {
  const sorted = [...txs].sort(
    (a, b) => a.occurredAt.getTime() - b.occurredAt.getTime(),
  );
  const points: BalanceSeriesPoint[] = [];
  let futureSum = BigInt(0);
  let idx = sorted.length - 1;

  for (let i = bucketDates.length - 1; i >= 0; i--) {
    const d = bucketDates[i]!;
    const cutoff = endOfUtcDay(d);
    while (idx >= 0 && sorted[idx]!.occurredAt.getTime() > cutoff.getTime()) {
      futureSum += BigInt(checkedMinor(sorted[idx]!.effect, "stored"));
      idx--;
    }
    points.unshift({ date: d, totalMinor: checkedMinor(BigInt(currentTotal) - futureSum, "stored") });
  }

  return points;
}

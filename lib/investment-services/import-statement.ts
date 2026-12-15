import { createHash } from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  investmentInstrument,
  investmentStatementSource,
  investmentTradeJournal,
} from "@/db/schema/investment";
import {
  moneyAccount,
  moneyTransaction,
  moneyTransactionInvestment,
} from "@/db/schema/money";
import {
  detectStatementPlatformAndFormat,
  defaultContractSizeForSymbol,
  type InferredInstrumentKind,
  type NormalizedCashMoveRow,
  type NormalizedPositionRow,
  type NormalizedTradeRow,
  type StatementParseResult,
  type StatementPlatform,
} from "@/lib/investment-statement-parsers";
import { activityDateToOccurredAt } from "@/lib/money-investment-activity";
import { withMoneyLedger } from "@/lib/money-ledger";
import { checkedMinor } from "@/lib/money-minor";
import { MoneyServiceError } from "@/lib/money-service-error";
import { applyBalanceDeltaAfterLock, lockAccountsSorted } from "@/lib/money-account-balance";
import { parseMajorToMinor } from "@/lib/format-money";
import { assertWorkspaceAppAccess } from "@/lib/workspace-app-access";
import { signedPnlToLedger } from "@/lib/investment-realized-pnl";
import {
  investmentImportCommitBodySchema, statementCashMoveSchema, statementPositionSchema, statementTradeSchema,
} from "@/lib/validators/investment";
import type { z } from "zod";
import { defaultYahooSymbol } from "@/lib/investment-yahoo";

export type StatementImportPreviewResponse = {
  parseResult: StatementParseResult;
  symbolsSummary: {
    symbol: string;
    kind: string;
    exists: boolean;
    instrumentId?: string;
    contractSize: string;
    tradesCount: number;
    positionsCount: number;
  }[];
  availableAccounts: {
    id: string;
    name: string;
    currency: string;
    type: string;
  }[];
  duplicateTradeIds: string[];
  duplicatePositionIds: string[];
  duplicateCashMoveIds: string[];
  missingExternalIdCount: number;
};

type SourceRowType = "trade" | "position" | "cash";
type StatementSource = { brokerOrPlatform: string; accountNumber: string };
type StatementRows = Pick<CommitInvestmentStatementInput, "trades" | "positions" | "cashMoves">;

function sourceHash(source?: StatementSource | null) {
  const broker = source?.brokerOrPlatform.trim().replace(/\s+/g, " ").toLowerCase();
  const account = source?.accountNumber.trim();
  if (!broker || !account || broker === "ctrader" || [...broker].length > 256 || [...account].length > 256) return null;
  return createHash("sha256").update(JSON.stringify([broker, account])).digest("hex");
}

function detectedStatementSource(parsed: StatementParseResult): StatementSource | undefined {
  const { brokerOrPlatform, accountNumber, reportedBroker } = parsed.account;
  return reportedBroker && accountNumber ? { brokerOrPlatform, accountNumber } : undefined;
}

function sourceRows(input: StatementRows) {
  return [
    ...(input.trades ?? []).map((row) => ({ type: "trade" as const, id: row.externalId?.trim() })),
    ...(input.positions ?? []).map((row) => ({ type: "position" as const, id: row.externalId?.trim() })),
    ...(input.cashMoves ?? []).map((row) => ({ type: "cash" as const, id: row.externalId?.trim() })),
  ];
}

function rowKey(type: string, id: string) {
  return `${type}:${id}`;
}

async function recordedSourceRows(workspaceId: string, hash: string | null, rows: ReturnType<typeof sourceRows>) {
  const ids = [...new Set(rows.flatMap((row) => row.id ? [row.id] : []))];
  if (!hash || !ids.length) return new Set<string>();
  const known = await db.select({ type: investmentStatementSource.rowType, id: investmentStatementSource.externalId })
    .from(investmentStatementSource).where(and(
      eq(investmentStatementSource.workspaceId, workspaceId),
      eq(investmentStatementSource.platform, "ctrader"),
      eq(investmentStatementSource.sourceHash, hash),
      inArray(investmentStatementSource.externalId, ids),
    ));
  return new Set(known.map(({ type, id }) => rowKey(type, id)));
}

function statementExclusions(input: CommitInvestmentStatementInput, rows: ReturnType<typeof sourceRows>) {
  if (input.excludedRows && input.excludedExternalIds) throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
  if (input.excludedRows) return new Set(input.excludedRows.map(({ type, externalId }) => rowKey(type, externalId.trim())));
  const result = new Set<string>();
  if (!input.excludedExternalIds?.length) return result;
  const typesById = new Map<string, Set<SourceRowType>>();
  for (const row of rows) {
    if (!row.id) continue;
    const types = typesById.get(row.id) ?? new Set<SourceRowType>();
    types.add(row.type);
    typesById.set(row.id, types);
  }
  for (const id of input.excludedExternalIds) {
    const types = typesById.get(id.trim());
    if (types?.size !== 1) throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
    result.add(rowKey([...types][0], id.trim()));
  }
  return result;
}

export function prepareInvestmentCommitInput(
  body: z.output<typeof investmentImportCommitBodySchema>,
  browser: boolean,
): CommitInvestmentStatementInput {
  if (browser && (!body.content?.trim() || !body.platform || body.trades || body.positions || body.cashMoves)) {
    throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
  }
  let result: CommitInvestmentStatementInput = body;
  if (body.content) {
    if (!body.platform || body.trades || body.positions || body.cashMoves) throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
    const parsed = detectStatementPlatformAndFormat(body.content, body.platform);
    if (parsed.platform !== body.platform || parsed.errors.length) throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
    const source = detectedStatementSource(parsed);
    if (body.source && sourceHash(body.source) !== sourceHash(source)) throw new MoneyServiceError("BAD_REQUEST", "MISSING_SOURCE");
    const trades = statementTradeSchema.array().safeParse(parsed.closedTrades);
    const positions = statementPositionSchema.array().safeParse(parsed.openPositions);
    const cashMoves = statementCashMoveSchema.array().safeParse(parsed.cashMoves);
    if (!trades.success || !positions.success || !cashMoves.success ||
        trades.data.length + positions.data.length + cashMoves.data.length > 10000) {
      throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
    }
    result = { ...body, source, trades: trades.data, positions: positions.data, cashMoves: cashMoves.data };
  }
  validateSourceAndRows(result);
  return result;
}

function validateSourceAndRows(input: CommitInvestmentStatementInput) {
  const rows = sourceRows(input);
  const hasIds = rows.some((row) => row.id);
  if (!input.platform && (hasIds || input.source)) throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
  const hash = input.platform === "ctrader" ? sourceHash(input.source) : null;
  if (hasIds && input.platform === "ctrader" && !hash) throw new MoneyServiceError("BAD_REQUEST", "MISSING_SOURCE");
  return { rows, hash, exclusions: statementExclusions(input, rows) };
}

export async function previewInvestmentStatement(
  workspaceId: string,
  content: string,
  platform?: StatementPlatform,
): Promise<StatementImportPreviewResponse> {
  const parseResult = detectStatementPlatformAndFormat(content, platform);

  // 1. Fetch existing instruments in workspace
  const existingInstruments = await db
    .select({
      id: investmentInstrument.id,
      symbol: investmentInstrument.symbol,
      kind: investmentInstrument.kind,
      contractSize: investmentInstrument.contractSize,
    })
    .from(investmentInstrument)
    .where(eq(investmentInstrument.workspaceId, workspaceId));

  const instrumentMap = new Map<string, typeof existingInstruments[number]>();
  for (const inst of existingInstruments) {
    instrumentMap.set(inst.symbol.toUpperCase(), inst);
  }

  // 2. Fetch available investment money accounts
  const accounts = await db
    .select({
      id: moneyAccount.id,
      name: moneyAccount.name,
      currency: moneyAccount.currency,
      type: moneyAccount.type,
    })
    .from(moneyAccount)
    .where(eq(moneyAccount.workspaceId, workspaceId));

  // 3. Summarize symbols used
  const symbolStats = new Map<
    string,
    {
      symbol: string;
      kind: string;
      tradesCount: number;
      positionsCount: number;
    }
  >();

  for (const t of parseResult.closedTrades) {
    const sym = t.symbol.toUpperCase();
    const cur = symbolStats.get(sym) ?? {
      symbol: sym,
      kind: t.kind,
      tradesCount: 0,
      positionsCount: 0,
    };
    cur.tradesCount++;
    symbolStats.set(sym, cur);
  }

  for (const p of parseResult.openPositions) {
    const sym = p.symbol.toUpperCase();
    const cur = symbolStats.get(sym) ?? {
      symbol: sym,
      kind: p.kind,
      tradesCount: 0,
      positionsCount: 0,
    };
    cur.positionsCount++;
    symbolStats.set(sym, cur);
  }

  const symbolsSummary = Array.from(symbolStats.values()).map((s) => {
    const existing = instrumentMap.get(s.symbol);
    return {
      symbol: s.symbol,
      kind: existing?.kind ?? s.kind,
      exists: Boolean(existing),
      instrumentId: existing?.id,
      contractSize:
        existing?.contractSize ??
        defaultContractSizeForSymbol(s.symbol, s.kind as InferredInstrumentKind),
      tradesCount: s.tradesCount,
      positionsCount: s.positionsCount,
    };
  });

  const entries = sourceRows({ trades: parseResult.closedTrades, positions: parseResult.openPositions, cashMoves: parseResult.cashMoves });
  const known = await recordedSourceRows(workspaceId, sourceHash(detectedStatementSource(parseResult)), entries);
  const seen = new Set<string>();
  const duplicates = { trade: new Set<string>(), position: new Set<string>(), cash: new Set<string>() };
  if (parseResult.platform === "ctrader") {
    for (const { type, id } of entries) {
      if (!id) continue;
      const key = rowKey(type, id);
      if (known.has(key) || seen.has(key)) duplicates[type].add(id);
      seen.add(key);
    }
    parseResult.warnings.push("Only previously recorded source IDs can be detected. Older imports may need review.");
  } else {
    const previous = await db.select({ notes: investmentTradeJournal.notes })
      .from(investmentTradeJournal).where(eq(investmentTradeJournal.workspaceId, workspaceId))
      .orderBy(desc(investmentTradeJournal.createdAt)).limit(5000);
    const noteTokens = new Set(previous.flatMap(({ notes }) => notes?.split(/[^\w-]+/) ?? []));
    for (const { type, id } of entries) {
      if (type !== "cash" && id && noteTokens.has(id)) duplicates[type].add(id);
    }
  }

  return {
    parseResult,
    symbolsSummary,
    availableAccounts: accounts,
    duplicateTradeIds: [...duplicates.trade],
    duplicatePositionIds: [...duplicates.position],
    duplicateCashMoveIds: [...duplicates.cash],
    missingExternalIdCount: entries.filter((row) => !row.id).length,
  };
}

export type CommitInvestmentStatementInput = {
  platform?: StatementPlatform;
  source?: StatementSource;
  moneyAccountId?: string;
  autoCreateMissingInstruments?: boolean;
  skipDuplicates?: boolean;
  trades?: NormalizedTradeRow[];
  positions?: NormalizedPositionRow[];
  cashMoves?: NormalizedCashMoveRow[];
  excludedExternalIds?: string[];
  excludedRows?: Array<{ type: SourceRowType; externalId: string }>;
};

export async function commitInvestmentStatement(
  workspaceId: string,
  userSub: string,
  input: CommitInvestmentStatementInput,
) {
  if (!await assertWorkspaceAppAccess(userSub, workspaceId, "money")) {
    throw new MoneyServiceError("FORBIDDEN", "FORBIDDEN");
  }
  const { rows, hash, exclusions } = validateSourceAndRows(input);
  return withMoneyLedger(workspaceId, async ({ tx: ledgerTx, workspaces }) => {
    if (!await assertWorkspaceAppAccess(userSub, workspaceId, "money")) {
      throw new MoneyServiceError("FORBIDDEN", "FORBIDDEN");
    }
    const {
      moneyAccountId: explicitAccountId,
      autoCreateMissingInstruments = true,
      skipDuplicates = true,
      trades: allTrades = [],
      positions: allPositions = [],
      cashMoves: allCashMoves = [],
    } = input;

    const recorded = await recordedSourceRows(workspaceId, hash, rows);
    const seen = new Set<string>();
    const skippedDuplicates = { trade: 0, position: 0, cash: 0 };
    function eligible(type: SourceRowType, externalId?: string) {
      const id = externalId?.trim();
      if (!id) return true;
      const key = rowKey(type, id);
      if (exclusions.has(key)) return false;
      if (input.platform === "ctrader" && (recorded.has(key) || seen.has(key))) {
        skippedDuplicates[type]++;
        return false;
      }
      seen.add(key);
      return true;
    }
    const trades = allTrades.filter((row) => eligible("trade", row.externalId));
    const positions = allPositions.filter((row) => eligible("position", row.externalId));
    const cashMoves = allCashMoves.filter((row) => eligible("cash", row.externalId));

    async function record(type: SourceRowType, externalId?: string) {
      const id = externalId?.trim();
      if (!hash || !id) return;
      await ledgerTx.insert(investmentStatementSource).values({
        workspaceId, platform: "ctrader", sourceHash: hash, rowType: type, externalId: id,
      });
    }

    // 1. Resolve or verify default money account
    let targetAccountId = explicitAccountId;
    let targetAccountType: string | null = null;
    if (!targetAccountId) {
      const [acc] = await db
        .select({ id: moneyAccount.id, type: moneyAccount.type })
        .from(moneyAccount)
        .where(
          and(
            eq(moneyAccount.workspaceId, workspaceId),
            eq(moneyAccount.type, "investment"),
          ),
        )
        .limit(1);
      if (acc) {
        targetAccountId = acc.id;
        targetAccountType = acc.type;
      } else {
        const [anyAcc] = await db
          .select({ id: moneyAccount.id, type: moneyAccount.type })
          .from(moneyAccount)
          .where(eq(moneyAccount.workspaceId, workspaceId))
          .limit(1);
        if (!anyAcc) throw new Error("No money account found in workspace.");
        targetAccountId = anyAcc.id;
        targetAccountType = anyAcc.type;
      }
    } else {
      const [acc] = await db
        .select({ type: moneyAccount.type })
        .from(moneyAccount)
        .where(and(eq(moneyAccount.id, targetAccountId), eq(moneyAccount.workspaceId, workspaceId)))
        .limit(1);
      targetAccountType = acc?.type ?? null;
    }

    if (!targetAccountId || !targetAccountType) throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
    await lockAccountsSorted(ledgerTx, workspaceId, [targetAccountId]);
    const [target] = await ledgerTx.select({ currency: moneyAccount.currency }).from(moneyAccount)
      .where(and(eq(moneyAccount.id, targetAccountId), eq(moneyAccount.workspaceId, workspaceId)));
    const workspaceCurrency = workspaces.get(workspaceId.toLowerCase())!.defaultCurrency;
    if ((workspaceCurrency && workspaceCurrency !== target.currency) ||
        [...trades, ...positions, ...cashMoves].some((entry) => entry.currency !== target.currency)) {
      throw new MoneyServiceError("CONFLICT", "MIXED_CURRENCY");
    }

    // 2. Fetch or create instruments
    const allSymbols = new Set<string>();
    const symbolKindMap = new Map<string, InferredInstrumentKind>();

    for (const t of trades) {
      allSymbols.add(t.symbol.toUpperCase());
      symbolKindMap.set(t.symbol.toUpperCase(), t.kind);
    }
    for (const p of positions) {
      allSymbols.add(p.symbol.toUpperCase());
      symbolKindMap.set(p.symbol.toUpperCase(), p.kind);
    }

    const existingList = await db
      .select({
        id: investmentInstrument.id,
        symbol: investmentInstrument.symbol,
        moneyAccountId: investmentInstrument.moneyAccountId,
      })
      .from(investmentInstrument)
      .where(eq(investmentInstrument.workspaceId, workspaceId));

    const instrumentBySymbol = new Map<string, string>();
    for (const item of existingList) {
      instrumentBySymbol.set(item.symbol.toUpperCase(), item.id);
    }

    let createdInstrumentsCount = 0;
    if (autoCreateMissingInstruments) {
      for (const sym of allSymbols) {
        if (!instrumentBySymbol.has(sym)) {
          const kind = symbolKindMap.get(sym) ?? "fx";
          const contractSize = defaultContractSizeForSymbol(sym, kind);
          const [inserted] = await db
            .insert(investmentInstrument)
            .values({
              workspaceId,
              symbol: sym,
              name: sym,
              kind,
              currency: target.currency,
              contractSize,
              yahooSymbol: defaultYahooSymbol(kind, sym, target.currency),
              moneyAccountId: targetAccountId,
            })
            .returning({ id: investmentInstrument.id });

          if (inserted) {
            instrumentBySymbol.set(sym, inserted.id);
            createdInstrumentsCount++;
          }
        }
      }
    }

    // Duplicate check set if skipDuplicates is true
    const existingTradeExtIds = new Set<string>();
    const existingPosExtIds = new Set<string>();
    if (skipDuplicates && input.platform !== "ctrader") {
      const existingJournal = await db
        .select({ notes: investmentTradeJournal.notes, status: investmentTradeJournal.status })
        .from(investmentTradeJournal)
        .where(eq(investmentTradeJournal.workspaceId, workspaceId))
        .orderBy(desc(investmentTradeJournal.createdAt))
        .limit(5000);
      for (const j of existingJournal) {
        if (!j.notes) continue;
        const match = j.notes.match(/\b(DID\d+|PID\d+|\d+)\b/);
        if (match && match[1]) {
          if (j.status === "open") {
            existingPosExtIds.add(match[1]);
          } else {
            existingTradeExtIds.add(match[1]);
          }
        }
      }
    }

    const isTradeDuplicate = (extId?: string): boolean => {
      if (!extId) return false;
      return existingTradeExtIds.has(extId);
    };

    const isPositionDuplicate = (extId?: string): boolean => {
      if (!extId) return false;
      return existingPosExtIds.has(extId);
    };

    let importedTradesCount = 0;
    let importedPositionsCount = 0;
    let importedCashMovesCount = 0;

    // 4. Import closed trades
    for (const trade of trades) {
      if (skipDuplicates && isTradeDuplicate(trade.externalId)) continue;

      const instrumentId = instrumentBySymbol.get(trade.symbol.toUpperCase());
      if (!instrumentId) continue;

      const net = checkedMinor(trade.netPnlMinor);
      const ledger = signedPnlToLedger(net);
      const occurredAt = activityDateToOccurredAt(trade.activityDate);

      // Insert money transaction for realized P&L
      const [tx] = await db
        .insert(moneyTransaction)
        .values({
          workspaceId,
          accountId: targetAccountId,
          kind: ledger.kind,
          amountMinor: ledger.amountMinor,
          occurredAt,
          notes: trade.notes ?? `Trade P&L ${trade.symbol} (${trade.externalId})`,
          createdBySub: userSub,
          balanceApplied: true,
        })
        .returning();

      if (!tx) throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
      await applyBalanceDeltaAfterLock(ledgerTx, workspaceId, targetAccountId, net);

      await db.insert(moneyTransactionInvestment).values({
        transactionId: tx.id,
        instrumentId,
        activityType: trade.side,
        quantity: "0",
        unitPriceMinor: parseMajorToMinor(trade.openPrice || "0", trade.currency),
        openPrice: trade.openPrice,
        stopLoss: trade.stopLoss ?? null,
        takeProfit: trade.takeProfit ?? null,
      });

      await db.insert(investmentTradeJournal).values({
        workspaceId,
        instrumentId,
        moneyAccountId: targetAccountId,
        activityType: trade.side,
        quantity: trade.quantity || "1",
        openPrice: trade.openPrice || "0",
        closePrice: trade.closePrice || "0",
        stopLoss: trade.stopLoss ?? null,
        takeProfit: trade.takeProfit ?? null,
        commissionMinor: Math.abs(trade.commissionMinor || 0),
        closeFeeMinor: Math.abs(trade.swapMinor || 0),
        activityDate: trade.activityDate,
        status: "closed",
        closedAt: occurredAt,
        realizedPnlMinor: net,
        closedTransactionId: tx.id,
        notes: trade.notes ?? `cTrader ${trade.externalId}`,
        createdBySub: userSub,
      });

      await record("trade", trade.externalId);
      importedTradesCount++;
    }

    // 5. Import open positions
    for (const pos of positions) {
      if (skipDuplicates && isPositionDuplicate(pos.externalId)) continue;

      const instrumentId = instrumentBySymbol.get(pos.symbol.toUpperCase());
      if (!instrumentId) continue;

      await db.insert(investmentTradeJournal).values({
        workspaceId,
        instrumentId,
        moneyAccountId: targetAccountId,
        activityType: pos.side,
        quantity: pos.quantity || "1",
        openPrice: pos.openPrice || "0",
        stopLoss: pos.stopLoss ?? null,
        takeProfit: pos.takeProfit ?? null,
        commissionMinor: Math.abs(pos.commissionMinor || 0),
        activityDate: pos.activityDate,
        status: "open",
        notes: pos.notes ?? `cTrader open position ${pos.externalId}`,
        createdBySub: userSub,
      });

      await record("position", pos.externalId);
      importedPositionsCount++;
    }

    // 6. Import cash moves (deposits/withdrawals)
    for (const move of cashMoves) {
      if (move.externalId && skipDuplicates && isTradeDuplicate(move.externalId)) continue;

      const amount = checkedMinor(move.amountMinor);
      const signed = move.type === "deposit" ? Math.abs(amount)
        : move.type === "withdraw" || move.type === "fee" ? -Math.abs(amount) : amount;
      const ledger = signedPnlToLedger(signed);
      const isDeposit = ledger.kind === "income";
      const occurredAt = activityDateToOccurredAt(move.activityDate);

      const [tx] = await db
        .insert(moneyTransaction)
        .values({
          workspaceId,
          accountId: targetAccountId,
          kind: ledger.kind,
          amountMinor: ledger.amountMinor,
          occurredAt,
          notes: move.notes ?? `${isDeposit ? "Deposit" : "Withdrawal"} (${move.externalId ?? ""})`,
          createdBySub: userSub,
          balanceApplied: true,
        })
        .returning();

      if (!tx) throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
      await applyBalanceDeltaAfterLock(ledgerTx, workspaceId, targetAccountId, signed);
      await record("cash", move.externalId);
      importedCashMovesCount++;
    }

    return {
      importedTradesCount,
      importedPositionsCount,
      importedCashMovesCount,
      createdInstrumentsCount,
      skippedDuplicates,
    };
  });
}

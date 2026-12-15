import { sql } from "drizzle-orm";
import {
  check,
  doublePrecision,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { workspace } from "./workspace";
import { safeMinor } from "./safe-minor";

export const investmentInstrumentKindEnum = pgEnum("investment_instrument_kind", [
  "stocks",
  "coins",
  "fx",
  "commodities",
]);

export const investmentInstrument = pgTable(
  "investment_instrument",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    kind: investmentInstrumentKindEnum("kind").notNull(),
    name: text("name").notNull(),
    currency: text("currency").notNull().default("USD"),
    symbol: text("symbol").notNull(),
    yahooSymbol: text("yahoo_symbol"),
    quoteRefreshAfter: timestamp("quote_refresh_after", { withTimezone: true }),
    quoteHistoryThrough: text("quote_history_through"),
    contractSize: numeric("contract_size", { precision: 24, scale: 8 })
      .notNull()
      .default("1"),
    archived: integer("archived").notNull().default(0),
    moneyAccountId: uuid("money_account_id"),
    incomeCategoryId: uuid("income_category_id"),
    expenseCategoryId: uuid("expense_category_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("investment_instrument_workspace_idx").on(t.workspaceId),
    index("investment_instrument_quote_refresh_idx")
      .on(t.quoteRefreshAfter.asc().nullsFirst(), t.id)
      .where(sql`${t.archived} = 0`),
  ],
);

export const investmentQuote = pgTable(
  "investment_quote",
  {
    instrumentId: uuid("instrument_id")
      .primaryKey()
      .references(() => investmentInstrument.id, { onDelete: "cascade" }),
    priceMinor: safeMinor("price_minor").notNull(),
    asOf: timestamp("as_of", { withTimezone: true }).notNull(),
    source: text("source").notNull().default("yahoo"),
  },
);

export const investmentQuoteDaily = pgTable(
  "investment_quote_daily",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    instrumentId: uuid("instrument_id")
      .notNull()
      .references(() => investmentInstrument.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
    closePriceMinor: safeMinor("close_price_minor").notNull(),
  },
  (t) => [
    uniqueIndex("investment_quote_daily_instrument_date_uq").on(
      t.instrumentId,
      t.date,
    ),
    index("investment_quote_daily_instrument_idx").on(t.instrumentId),
  ],
);

export const investmentFxQuote = pgTable(
  "investment_fx_quote",
  {
    fromCurrency: text("from_currency").notNull(),
    toCurrency: text("to_currency").notNull(),
    rate: doublePrecision("rate").notNull(),
    asOf: timestamp("as_of", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.fromCurrency, t.toCurrency] })],
);

export const investmentTradeJournalStatusEnum = pgEnum(
  "investment_trade_journal_status",
  ["open", "closed"],
);

export const investmentTradeJournalTypeEnum = pgEnum(
  "investment_trade_journal_type",
  ["buy", "sell"],
);

export const investmentTradeJournal = pgTable(
  "investment_trade_journal",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    instrumentId: uuid("instrument_id")
      .notNull()
      .references(() => investmentInstrument.id, { onDelete: "restrict" }),
    moneyAccountId: uuid("money_account_id").notNull(),
    categoryId: uuid("category_id"),
    activityType: investmentTradeJournalTypeEnum("activity_type").notNull(),
    quantity: numeric("quantity", { precision: 24, scale: 8 }).notNull(),
    openPrice: numeric("open_price", { precision: 24, scale: 8 }).notNull(),
    stopLoss: numeric("stop_loss", { precision: 24, scale: 8 }),
    takeProfit: numeric("take_profit", { precision: 24, scale: 8 }),
    commissionMinor: safeMinor("commission_minor")
      .notNull()
      .default(0),
    activityDate: text("activity_date").notNull(),
    notes: text("notes"),
    status: investmentTradeJournalStatusEnum("status").notNull().default("open"),
    closePrice: numeric("close_price", { precision: 24, scale: 8 }),
    closeFeeMinor: safeMinor("close_fee_minor"),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    realizedPnlMinor: safeMinor("realized_pnl_minor"),
    closedTransactionId: uuid("closed_transaction_id"),
    createdBySub: text("created_by_sub").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("investment_trade_journal_workspace_status_idx").on(
      t.workspaceId,
      t.status,
    ),
    index("investment_trade_journal_instrument_idx").on(t.instrumentId),
  ],
);

export const investmentStatementSource = pgTable("investment_statement_source", {
  workspaceId: uuid("workspace_id").notNull().references(() => workspace.id, { onDelete: "cascade" }),
  platform: text("platform").$type<"ctrader">().notNull(),
  sourceHash: text("source_hash").notNull(),
  rowType: text("row_type").$type<"trade" | "position" | "cash">().notNull(),
  externalId: text("external_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  primaryKey({ name: "investment_statement_source_pkey", columns: [t.workspaceId, t.platform, t.sourceHash, t.rowType, t.externalId] }),
  check("investment_statement_source_platform_ck", sql`${t.platform} = 'ctrader'`),
  check("investment_statement_source_hash_ck", sql`${t.sourceHash} ~ '^[a-f0-9]{64}$'`),
  check("investment_statement_source_type_ck", sql`${t.rowType} IN ('trade', 'position', 'cash')`),
  check("investment_statement_source_external_id_ck", sql`${t.externalId} = btrim(${t.externalId}) AND length(${t.externalId}) BETWEEN 1 AND 256`),
]).enableRLS();

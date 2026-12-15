import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { investmentInstrument } from "./investment";
import { workspace } from "./workspace";
import { safeMinor } from "./safe-minor";

export const moneyAccountTypeEnum = pgEnum("money_account_type", [
  "checking",
  "savings",
  "cash",
  "credit",
  "loan",
  "investment",
  "other",
]);

export const moneyTransactionKindEnum = pgEnum("money_transaction_kind", [
  "expense",
  "income",
  "transfer",
]);

/** Investment activity subtype stored on unified money transactions. */
export const moneyInvestmentActivityTypeEnum = pgEnum(
  "money_investment_activity_type",
  ["buy", "sell", "dividend", "fee", "adjustment", "deposit", "withdraw"],
);

export const moneyCategoryKindEnum = pgEnum("money_category_kind", [
  "expense",
  "income",
]);

export const moneyCadenceEnum = pgEnum("money_cadence", [
  "every_5_minutes",
  "daily",
  "weekly",
  "biweekly",
  "monthly",
  "quarterly",
  "yearly",
]);

export const moneyBudgetScopeEnum = pgEnum("money_budget_scope", [
  "workspace",
  "category",
  "account",
  "tag",
]);

export const moneyAccount = pgTable(
  "money_account",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: moneyAccountTypeEnum("type").notNull().default("checking"),
    currency: text("currency").notNull().default("USD"),
    institution: text("institution"),
    /** Opening balance at account creation. Null keeps legacy history unresolved. */
    openingBalanceMinor: safeMinor("opening_balance_minor"),
    /** Cached current balance from posted transactions and explicit adjustments. */
    balanceMinor: safeMinor("balance_minor")
      .notNull()
      .default(0),
    sortOrder: integer("sort_order").notNull().default(0),
    archived: boolean("archived").notNull().default(false),
    /**
     * Stable key for seeded system accounts (credit/savings/investment/loan).
     * When set, the account cannot be archived; identity survives renames.
     */
    systemKey: text("system_key"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("money_account_workspace_idx").on(t.workspaceId),
    unique("money_account_workspace_id_uq").on(t.workspaceId, t.id),
    uniqueIndex("money_account_workspace_system_key_uq")
      .on(t.workspaceId, t.systemKey)
      .where(sql`${t.systemKey} IS NOT NULL`),
  ],
);

export const moneyCategory = pgTable(
  "money_category",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Immutable after creation. Parent must share the same kind. */
    kind: moneyCategoryKindEnum("kind").notNull(),
    parentId: uuid("parent_id"),
    archived: boolean("archived").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("money_category_workspace_idx").on(t.workspaceId),
    index("money_category_workspace_kind_idx").on(t.workspaceId, t.kind),
    index("money_category_parent_idx").on(t.parentId),
  ],
);

export const moneyTag = pgTable(
  "money_tag",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    color: text("color"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("money_tag_workspace_idx").on(t.workspaceId),
    uniqueIndex("money_tag_workspace_name_uq").on(t.workspaceId, t.name),
  ],
);

export const moneyMerchant = pgTable(
  "money_merchant",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    normalizedName: text("normalized_name"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("money_merchant_workspace_idx").on(t.workspaceId)],
);

export const moneyRecurrentTemplate = pgTable(
  "money_recurrent_template",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    cadence: moneyCadenceEnum("cadence").notNull().default("monthly"),
    nextRunAt: timestamp("next_run_at", { withTimezone: true }).notNull(),
    template: jsonb("template").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("money_recurrent_workspace_idx").on(t.workspaceId),
    index("money_recurrent_active_next_run_idx").on(t.active, t.nextRunAt),
  ],
);

export const moneyTransaction = pgTable(
  "money_transaction",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => moneyAccount.id, { onDelete: "restrict" }),
    kind: moneyTransactionKindEnum("kind").notNull().default("expense"),
    /** Absolute amount in minor units (e.g. cents); kind determines sign interpretation in UI */
    amountMinor: safeMinor("amount_minor").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    categoryId: uuid("category_id").references(() => moneyCategory.id, {
      onDelete: "set null",
    }),
    merchantId: uuid("merchant_id").references(() => moneyMerchant.id, {
      onDelete: "set null",
    }),
    notes: text("notes"),
    createdBySub: text("created_by_sub").notNull(),
    transferPairId: uuid("transfer_pair_id"),
    transferDirection: text("transfer_direction").$type<"out" | "in">(),
    balanceApplied: boolean("balance_applied"),
    recurrenceSourceId: uuid("recurrence_source_id").references(
      () => moneyRecurrentTemplate.id,
      { onDelete: "set null" },
    ),
    /** Original scheduled slot. Editing occurredAt does not change this value. */
    recurrenceScheduledAt: timestamp("recurrence_scheduled_at", { withTimezone: true }),
    excludeFromAnalyticsAndBudget: boolean("exclude_from_analytics_and_budget")
      .notNull()
      .default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("money_tx_workspace_occurred_idx").on(t.workspaceId, t.occurredAt),
    index("money_tx_workspace_kind_occurred_idx").on(
      t.workspaceId,
      t.kind,
      t.occurredAt,
    ),
    index("money_tx_workspace_category_occurred_idx").on(
      t.workspaceId,
      t.categoryId,
      t.occurredAt,
    ),
    index("money_tx_workspace_merchant_occurred_idx").on(
      t.workspaceId,
      t.merchantId,
      t.occurredAt,
    ),
    index("money_tx_workspace_account_occurred_idx").on(
      t.workspaceId,
      t.accountId,
      t.occurredAt,
    ),
    index("money_tx_workspace_recurrence_occurred_idx").on(
      t.workspaceId,
      t.recurrenceSourceId,
      t.occurredAt,
    ),
    uniqueIndex("money_tx_recurrence_slot_uq")
      .on(t.workspaceId, t.recurrenceSourceId, t.recurrenceScheduledAt)
      .where(sql`${t.recurrenceSourceId} IS NOT NULL AND ${t.recurrenceScheduledAt} IS NOT NULL`),
    index("money_tx_workspace_transfer_pair_idx")
      .on(t.workspaceId, t.transferPairId)
      .where(sql`${t.transferPairId} IS NOT NULL`),
    index("money_transaction_workspace_occurred_id_idx").on(
      t.workspaceId,
      t.occurredAt.desc(),
      t.id.desc(),
    ),
    index("money_tx_account_idx").on(t.accountId),
    check("money_tx_transfer_direction_ck", sql`${t.transferDirection} IS NULL OR (
      ${t.kind} = 'transfer' AND ${t.transferPairId} IS NOT NULL AND ${t.transferDirection} IN ('out', 'in')
    )`),
    check("money_tx_balance_applied_ck", sql`${t.balanceApplied} IS DISTINCT FROM false`),
    uniqueIndex("money_tx_transfer_direction_uq").on(t.workspaceId, t.transferPairId, t.transferDirection)
      .where(sql`${t.transferDirection} IS NOT NULL`),
  ],
);

export const moneyTransactionInvestment = pgTable(
  "money_transaction_investment",
  {
    transactionId: uuid("transaction_id")
      .primaryKey()
      .references(() => moneyTransaction.id, { onDelete: "cascade" }),
    instrumentId: uuid("instrument_id")
      .notNull()
      .references(() => investmentInstrument.id, { onDelete: "restrict" }),
    activityType: moneyInvestmentActivityTypeEnum("activity_type").notNull(),
    quantity: numeric("quantity", { precision: 24, scale: 8 }),
    unitPriceMinor: safeMinor("unit_price_minor"),
    openPrice: numeric("open_price", { precision: 24, scale: 8 }),
    stopLoss: numeric("stop_loss", { precision: 24, scale: 8 }),
    takeProfit: numeric("take_profit", { precision: 24, scale: 8 }),
  },
  (t) => [
    index("money_tx_investment_instrument_idx").on(t.instrumentId),
    index("money_tx_investment_type_idx").on(t.activityType),
  ],
);

export const moneyTransactionTag = pgTable(
  "money_transaction_tag",
  {
    transactionId: uuid("transaction_id")
      .notNull()
      .references(() => moneyTransaction.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => moneyTag.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.transactionId, t.tagId] }),
    index("money_transaction_tag_tag_tx_idx").on(t.tagId, t.transactionId),
  ],
);

export const moneyRule = pgTable(
  "money_rule",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Immutable after creation. setCategoryId in `action` must share this kind. */
    kind: moneyCategoryKindEnum("kind").notNull(),
    priority: integer("priority").notNull().default(0),
    match: jsonb("match").notNull(),
    action: jsonb("action").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("money_rule_workspace_idx").on(t.workspaceId),
    index("money_rule_workspace_kind_idx").on(t.workspaceId, t.kind),
    index("money_rule_priority_idx").on(t.workspaceId, t.priority),
  ],
);

export const moneyBudget = pgTable(
  "money_budget",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    scopeType: moneyBudgetScopeEnum("scope_type").notNull(),
    /** Null only when scopeType is workspace; otherwise category, account, or tag id. */
    scopeId: uuid("scope_id"),
    limitAmountMinor: safeMinor("limit_amount_minor").notNull(),
    currency: text("currency").notNull().default("USD"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("money_budget_workspace_idx").on(t.workspaceId),
    index("money_budget_workspace_scope_idx").on(t.workspaceId, t.scopeType),
    check(
      "money_budget_scope_id_ck",
      sql`(${t.scopeType} = 'workspace' AND ${t.scopeId} IS NULL) OR (${t.scopeType} <> 'workspace' AND ${t.scopeId} IS NOT NULL)`,
    ),
    uniqueIndex("money_budget_workspace_one_uq")
      .on(t.workspaceId)
      .where(sql`${t.scopeType} = 'workspace'`),
    uniqueIndex("money_budget_scope_entity_uq")
      .on(t.workspaceId, t.scopeType, t.scopeId)
      .where(sql`${t.scopeType} <> 'workspace'`),
  ],
);

export const moneyBalanceAdjustment = pgTable("money_balance_adjustment", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspace.id, { onDelete: "cascade" }),
  accountId: uuid("account_id").notNull(),
  beforeMinor: safeMinor("before_minor").notNull(),
  deltaMinor: safeMinor("delta_minor").notNull(),
  afterMinor: safeMinor("after_minor").notNull(),
  createdBySub: text("created_by_sub").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  source: text("source").$type<"manual" | "import">().notNull(),
}, (t) => [
  foreignKey({
    name: "money_balance_adjustment_account_fk",
    columns: [t.workspaceId, t.accountId],
    foreignColumns: [moneyAccount.workspaceId, moneyAccount.id],
  }).onDelete("restrict"),
  index("money_balance_adjustment_account_idx").on(t.workspaceId, t.accountId, t.createdAt),
  check("money_balance_adjustment_source_ck", sql`${t.source} IN ('manual', 'import')`),
  check("money_balance_adjustment_amounts_ck", sql`
    ${t.beforeMinor} BETWEEN -9007199254740991 AND 9007199254740991 AND
    ${t.deltaMinor} BETWEEN -9007199254740991 AND 9007199254740991 AND
    ${t.afterMinor} BETWEEN -9007199254740991 AND 9007199254740991 AND
    ${t.deltaMinor} <> 0 AND ${t.afterMinor}::numeric = ${t.beforeMinor}::numeric + ${t.deltaMinor}::numeric
  `),
]).enableRLS();

export const moneyCreateRequest = pgTable("money_create_request", {
  workspaceId: uuid("workspace_id").notNull().references(() => workspace.id, { onDelete: "cascade" }),
  userSub: text("user_sub").notNull(),
  clientRequestId: text("client_request_id").notNull(),
  requestHash: text("request_hash").notNull(),
  transactionId: uuid("transaction_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  primaryKey({ name: "money_create_request_pkey", columns: [t.workspaceId, t.userSub, t.clientRequestId] }),
  check("money_create_request_key_ck", sql`${t.clientRequestId} = btrim(${t.clientRequestId}) AND length(${t.clientRequestId}) BETWEEN 1 AND 128`),
  check("money_create_request_hash_ck", sql`${t.requestHash} ~ '^[a-f0-9]{64}$'`),
]).enableRLS();

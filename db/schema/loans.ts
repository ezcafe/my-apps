import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { moneyAccount, moneyCategory, moneyTransaction } from "./money";
import { workspace } from "./workspace";

export const loanCalculationMethodEnum = pgEnum("loan_calculation_method", [
  "nominal_monthly",
  "sc_vn_calculator",
  "sc_vn_actual_365",
]);

export const loanStatusEnum = pgEnum("loan_status", [
  "active",
  "paid_off",
  "cancelled",
]);

export const loanPayStatusEnum = pgEnum("loan_pay_status", [
  "pending",
  "paid",
  "skipped",
]);

export const loan = pgTable(
  "loan",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    currency: text("currency").notNull().default("USD"),
    principalMinor: bigint("principal_minor", { mode: "number" }).notNull(),
    annualRateBps: integer("annual_rate_bps").notNull(),
    termMonths: integer("term_months").notNull(),
    startDate: text("start_date").notNull(),
    dueDayOfMonth: integer("due_day_of_month").notNull(),
    paymentMinor: bigint("payment_minor", { mode: "number" }).notNull(),
    calculationMethod: loanCalculationMethodEnum("calculation_method")
      .notNull()
      .default("sc_vn_actual_365"),
    initialRateMonths: integer("initial_rate_months"),
    rateAfterInitialBps: integer("rate_after_initial_bps"),
    paymentAfterRateChangeMinor: bigint("payment_after_rate_change_minor", {
      mode: "number",
    }),
    collateralValueMinor: bigint("collateral_value_minor", { mode: "number" }),
    moneyAccountId: uuid("money_account_id").references(() => moneyAccount.id, {
      onDelete: "set null",
    }),
    moneyCategoryId: uuid("money_category_id").references(() => moneyCategory.id, {
      onDelete: "set null",
    }),
    status: loanStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("loan_workspace_idx").on(t.workspaceId),
    check(
      "loan_due_day_ck",
      sql`${t.dueDayOfMonth} >= 1 AND ${t.dueDayOfMonth} <= 28`,
    ),
    check("loan_term_ck", sql`${t.termMonths} >= 1`),
    check("loan_principal_ck", sql`${t.principalMinor} > 0`),
  ],
);

export const loanScheduleInstallment = pgTable(
  "loan_schedule_installment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    loanId: uuid("loan_id")
      .notNull()
      .references(() => loan.id, { onDelete: "cascade" }),
    installmentNumber: integer("installment_number").notNull(),
    dueDate: text("due_date").notNull(),
    paymentMinor: bigint("payment_minor", { mode: "number" }).notNull(),
    principalMinor: bigint("principal_minor", { mode: "number" }).notNull(),
    interestMinor: bigint("interest_minor", { mode: "number" }).notNull(),
    balanceAfterMinor: bigint("balance_after_minor", { mode: "number" }).notNull(),
  },
  (t) => [
    uniqueIndex("loan_schedule_installment_loan_num_uq").on(
      t.loanId,
      t.installmentNumber,
    ),
    index("loan_schedule_installment_loan_number_idx").on(
      t.loanId,
      t.installmentNumber,
    ),
    index("loan_schedule_installment_due_idx").on(t.dueDate),
  ],
);

export const loanInstallmentStatus = pgTable(
  "loan_installment_status",
  {
    scheduleInstallmentId: uuid("schedule_installment_id")
      .primaryKey()
      .references(() => loanScheduleInstallment.id, { onDelete: "cascade" }),
    status: loanPayStatusEnum("status").notNull().default("pending"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    moneyTransactionId: uuid("money_transaction_id").references(
      () => moneyTransaction.id,
      { onDelete: "set null" },
    ),
    paidWithoutTransaction: boolean("paid_without_transaction")
      .notNull()
      .default(false),
    lastNotifiedAt: timestamp("last_notified_at", { withTimezone: true }),
  },
  (t) => [index("loan_installment_status_pending_idx").on(t.status)],
);

export const loanPushSubscription = pgTable(
  "loan_push_subscription",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userSub: text("user_sub").notNull(),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    uniqueIndex("loan_push_subscription_user_endpoint_uq").on(
      t.userSub,
      t.endpoint,
    ),
    index("loan_push_subscription_user_idx").on(t.userSub),
  ],
);

export const loanReminderDelivery = pgTable(
  "loan_reminder_delivery",
  {
    scheduleInstallmentId: uuid("schedule_installment_id")
      .notNull()
      .references(() => loanScheduleInstallment.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id")
      .notNull()
      .references(() => loanPushSubscription.id, { onDelete: "cascade" }),
    notificationDay: date("notification_day").notNull(),
    status: text("status", { enum: ["pending", "sent", "terminal"] })
      .notNull()
      .default("pending"),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
    leaseToken: uuid("lease_token"),
    leaseUntil: timestamp("lease_until", { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.notificationDay, t.scheduleInstallmentId, t.subscriptionId] }),
    index("loan_reminder_delivery_claim_idx")
      .on(t.notificationDay, t.nextAttemptAt, t.scheduleInstallmentId, t.subscriptionId)
      .where(sql`${t.status} = 'pending'`),
    index("loan_reminder_delivery_installment_idx").on(t.scheduleInstallmentId),
    index("loan_reminder_delivery_subscription_idx").on(t.subscriptionId),
    check("loan_reminder_delivery_status_ck", sql`${t.status} IN ('pending', 'sent', 'terminal')`),
    check("loan_reminder_delivery_attempts_ck", sql`${t.attempts} BETWEEN 0 AND 4`),
    check("loan_reminder_delivery_lease_ck", sql`(${t.leaseToken} IS NULL) = (${t.leaseUntil} IS NULL)`),
  ],
);

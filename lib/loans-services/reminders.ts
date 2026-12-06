import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db, withBypassRls } from "@/db";
import { deliverLoanDuePush, type LoanPushOutcome } from "@/lib/loans-push-server";

export type DueReminderRow = {
  scheduleInstallmentId: string;
  userSub: string;
  loanName: string;
  paymentMinor: number;
  currency: string;
  dueDate: string;
  loanId: string;
};

type DeliveryClaim = {
  scheduleInstallmentId: string;
  subscriptionId: string;
  notificationDay: string;
  leaseToken: string;
  attempts: number;
};

type EligibleDelivery = DueReminderRow & {
  endpoint: string;
  p256dh: string;
  auth: string;
};

type DeliveryStatus = "pending" | "sent" | "terminal";

const RETRY_MINUTES = [5, 15, 30] as const;
const LEASE_MINUTES = 5;
const DELIVERY_CONCURRENCY = 10;

function zonedWallTime(date: Date, formatter: Intl.DateTimeFormat): number {
  const parts = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, value]));
  return Date.UTC(
    Number(parts.year), Number(parts.month) - 1, Number(parts.day),
    Number(parts.hour), Number(parts.minute), Number(parts.second),
  );
}

/** The 08:00 local window may end at UTC midnight before the local day ends. */
export function getLoanReminderDay(now: Date, timeZone: string): string | null {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  const local = new Date(zonedWallTime(now, formatter));
  local.setUTCHours(8, 0, 0, 0);
  const wallStart = local.getTime();
  let start = wallStart;
  // Resolve the offset at the window start, including a nearby DST change.
  for (let pass = 0; pass < 2; pass += 1) {
    start += wallStart - zonedWallTime(new Date(start), formatter);
  }
  if (now.getTime() < start) return null;
  const today = now.toISOString().slice(0, 10);
  return new Date(start).toISOString().startsWith(today) ? today : null;
}

const eligibleLoan = sql`
  l.status = 'active'
  AND installment_status.status = 'pending'
  AND (member.role = 'owner' OR w.kind = 'personal' OR EXISTS (
    SELECT 1 FROM workspace_member_app grant_row
    WHERE grant_row.workspace_id = l.workspace_id
      AND grant_row.user_sub = member.user_sub
      AND grant_row.app_key = 'money'
  ))
`;

async function prepareDeliveries(notificationDay: string, now: Date): Promise<DeliveryClaim[]> {
  const leaseToken = randomUUID();
  const leaseUntil = new Date(now.getTime() + LEASE_MINUTES * 60_000);

  return withBypassRls(async () => {
    await db.execute(sql`
      DELETE FROM loan_reminder_delivery
      WHERE (notification_day, schedule_installment_id, subscription_id) IN (
        SELECT notification_day, schedule_installment_id, subscription_id
        FROM loan_reminder_delivery
        WHERE notification_day < ${notificationDay}::date - 7
        ORDER BY notification_day, schedule_installment_id, subscription_id
        LIMIT 200
        FOR UPDATE SKIP LOCKED
      )
    `);
    await db.execute(sql`
      INSERT INTO loan_reminder_delivery
        (notification_day, schedule_installment_id, subscription_id, next_attempt_at)
      SELECT ${notificationDay}::date, schedule.id, subscription.id, ${now.toISOString()}::timestamptz
      FROM loan_installment_status installment_status
      JOIN loan_schedule_installment schedule ON schedule.id = installment_status.schedule_installment_id
      JOIN loan l ON l.id = schedule.loan_id
      JOIN workspace w ON w.id = l.workspace_id
      JOIN workspace_member member ON member.workspace_id = l.workspace_id
      JOIN loan_push_subscription subscription ON subscription.user_sub = member.user_sub
      WHERE ${eligibleLoan}
        AND schedule.due_date <= ${notificationDay}
        AND (installment_status.last_notified_at IS NULL
          OR (installment_status.last_notified_at AT TIME ZONE 'UTC')::date < ${notificationDay}::date)
        AND NOT EXISTS (
          SELECT 1 FROM loan_reminder_delivery delivery
          WHERE delivery.notification_day = ${notificationDay}::date
            AND delivery.schedule_installment_id = schedule.id
            AND delivery.subscription_id = subscription.id
        )
      ORDER BY schedule.due_date, schedule.id, subscription.id
      LIMIT 200
      ON CONFLICT DO NOTHING
    `);

    const result = await db.execute<DeliveryClaim>(sql`
      WITH due AS (
        SELECT notification_day, schedule_installment_id, subscription_id
        FROM loan_reminder_delivery
        WHERE notification_day = ${notificationDay}::date AND status = 'pending'
          AND attempts < 4
          AND next_attempt_at <= ${now.toISOString()}::timestamptz
          AND (lease_until IS NULL OR lease_until <= ${now.toISOString()}::timestamptz)
        ORDER BY next_attempt_at, schedule_installment_id, subscription_id
        LIMIT 50
        FOR UPDATE SKIP LOCKED
      )
      UPDATE loan_reminder_delivery delivery
      SET lease_token = ${leaseToken}::uuid,
          lease_until = ${leaseUntil.toISOString()}::timestamptz,
          attempts = delivery.attempts + 1
      FROM due
      WHERE (delivery.notification_day, delivery.schedule_installment_id, delivery.subscription_id)
        = (due.notification_day, due.schedule_installment_id, due.subscription_id)
      RETURNING delivery.schedule_installment_id AS "scheduleInstallmentId",
        delivery.subscription_id AS "subscriptionId",
        delivery.notification_day::text AS "notificationDay",
        delivery.lease_token AS "leaseToken",
        delivery.attempts
    `);
    return Array.from(result);
  });
}

function currentLease(claim: DeliveryClaim, now: Date) {
  return sql`
    delivery.notification_day = ${claim.notificationDay}::date
    AND delivery.schedule_installment_id = ${claim.scheduleInstallmentId}::uuid
    AND delivery.subscription_id = ${claim.subscriptionId}::uuid
    AND delivery.lease_token = ${claim.leaseToken}::uuid
    AND delivery.lease_until > ${now.toISOString()}::timestamptz
    AND delivery.status = 'pending'
  `;
}

async function loadEligibleDelivery(claim: DeliveryClaim, now: Date): Promise<EligibleDelivery | null> {
  const result = await withBypassRls(() => db.execute<EligibleDelivery>(sql`
    SELECT schedule.id AS "scheduleInstallmentId",
      subscription.user_sub AS "userSub",
      l.name AS "loanName",
      schedule.payment_minor AS "paymentMinor",
      l.currency,
      schedule.due_date AS "dueDate",
      l.id AS "loanId",
      subscription.endpoint,
      subscription.p256dh,
      subscription.auth
    FROM loan_reminder_delivery delivery
    JOIN loan_schedule_installment schedule ON schedule.id = delivery.schedule_installment_id
    JOIN loan_installment_status installment_status ON installment_status.schedule_installment_id = schedule.id
    JOIN loan l ON l.id = schedule.loan_id
    JOIN workspace w ON w.id = l.workspace_id
    JOIN loan_push_subscription subscription ON subscription.id = delivery.subscription_id
    JOIN workspace_member member
      ON member.workspace_id = l.workspace_id AND member.user_sub = subscription.user_sub
    WHERE ${currentLease(claim, now)}
      AND ${eligibleLoan}
      AND schedule.due_date <= ${claim.notificationDay}
  `));
  const row = result[0];
  return row ? { ...row, paymentMinor: Number(row.paymentMinor) } : null;
}

async function completeDelivery(
  claim: DeliveryClaim,
  status: DeliveryStatus,
  nextAttemptAt: Date | null,
  now: Date,
): Promise<boolean> {
  const result = await withBypassRls(() => db.execute(sql`
    UPDATE loan_reminder_delivery delivery
    SET status = ${status},
        next_attempt_at = COALESCE(${nextAttemptAt?.toISOString() ?? null}::timestamptz, next_attempt_at),
        lease_token = NULL,
        lease_until = NULL
    WHERE ${currentLease(claim, now)}
    RETURNING 1
  `));
  return result.length > 0;
}

type TickDeps = {
  clock: () => Date;
  timeZone: string;
  prepare: typeof prepareDeliveries;
  load: typeof loadEligibleDelivery;
  send: (row: EligibleDelivery) => Promise<LoanPushOutcome>;
  complete: typeof completeDelivery;
};

export async function runLoanReminderTick({
  clock = () => new Date(),
  timeZone = process.env.LOAN_REMINDER_TIME_ZONE?.trim() || "UTC",
  prepare = prepareDeliveries,
  load = loadEligibleDelivery,
  send = (row) => deliverLoanDuePush(row, row),
  complete = completeDelivery,
}: Partial<TickDeps> = {}) {
  const start = clock();
  const notificationDay = getLoanReminderDay(start, timeZone);
  const result = { dueCount: 0, installmentsMarked: 0, pushSent: 0, pushFailed: 0 };
  if (!notificationDay) return result;

  const claims = await prepare(notificationDay, start);
  result.dueCount = new Set(claims.map((claim) => claim.scheduleInstallmentId)).size;
  const marked = new Set<string>();

  for (let i = 0; i < claims.length; i += DELIVERY_CONCURRENCY) {
    const batch = await Promise.allSettled(claims.slice(i, i + DELIVERY_CONCURRENCY).map(async (claim) => {
      const row = await load(claim, clock());
      if (getLoanReminderDay(clock(), timeZone) !== notificationDay) return;

      const outcome = row ? await send(row) : "terminal";
      const completedAt = clock();
      const retryMinutes = outcome === "retry" ? RETRY_MINUTES[claim.attempts - 1] : undefined;
      const retryAt = retryMinutes === undefined ? null : new Date(completedAt.getTime() + retryMinutes * 60_000);
      const nextAttemptAt = retryAt && getLoanReminderDay(retryAt, timeZone) === notificationDay ? retryAt : null;
      const saved = await complete(
        claim,
        nextAttemptAt ? "pending" : outcome === "sent" ? "sent" : "terminal",
        nextAttemptAt,
        completedAt,
      );
      if (outcome === "sent") {
        result.pushSent += 1;
        if (saved) marked.add(claim.scheduleInstallmentId);
      } else if (row) {
        result.pushFailed += 1;
      }
    }));
    const failed = batch.find((delivery) => delivery.status === "rejected");
    if (failed) throw failed.reason;
  }
  result.installmentsMarked = marked.size;
  return result;
}

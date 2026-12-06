import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import postgres from "postgres";
import { isDbTransactionBound } from "@/db";
import { runLoanReminderTick } from "@/lib/loans-services/reminders";

const databaseUrl = process.env.LOAN_REMINDER_TEST_DATABASE_URL;
const skip = !databaseUrl || !process.env.DATABASE_MAINTENANCE_URL
  ? "Requires an empty disposable migrated PostgreSQL database and maintenance login"
  : false;

test("loan reminder workers claim bounded batches, retry only the failed endpoint, and preserve prior delivery state", { skip }, async () => {
  const admin = postgres(databaseUrl!, { max: 1, prepare: false });
  const workspaceId = randomUUID();
  const owner = randomUUID();
  const member = randomUUID();
  const ownerEndpoint = "https://fcm.googleapis.com/wp/owner-test";
  const memberEndpoint = "https://fcm.googleapis.com/wp/member-test";
  const secondEndpoint = "https://updates.push.services.mozilla.com/wpush/second-owner-test";

  try {
    await admin.begin(async (tx) => {
      await tx`INSERT INTO workspace (id, name, kind)
        VALUES (${workspaceId}, 'Reminder regression', 'shared')`;
      await tx`INSERT INTO workspace_member (workspace_id, user_sub, role)
        VALUES (${workspaceId}, ${owner}, 'owner'), (${workspaceId}, ${member}, 'member')`;
      await tx`INSERT INTO workspace_member_app (workspace_id, user_sub, app_key)
        VALUES (${workspaceId}, ${member}, 'baby')`;
      await tx`INSERT INTO loan_push_subscription (user_sub, endpoint, p256dh, auth)
        VALUES (${owner}, ${ownerEndpoint}, 'test', 'test'),
          (${owner}, ${secondEndpoint}, 'test', 'test'),
          (${member}, ${memberEndpoint}, 'test', 'test')`;

      const [loan] = await tx<{ id: string }[]>`
        INSERT INTO loan (
          workspace_id, name, principal_minor, annual_rate_bps, term_months,
          start_date, due_day_of_month, payment_minor
        ) VALUES (${workspaceId}, 'Test loan', 5400, 0, 54, '2026-12-01', 5, 100)
        RETURNING id
      `;
      await tx`
        WITH created AS (
          INSERT INTO loan_schedule_installment (loan_id, installment_number, due_date, payment_minor,
            principal_minor, interest_minor, balance_after_minor)
          SELECT ${loan.id}::uuid, n, '2026-12-05', 100, 100, 0, 5400 - 100 * n
          FROM generate_series(1, 27) n
          RETURNING id, installment_number
        )
        INSERT INTO loan_installment_status (schedule_installment_id, last_notified_at)
        SELECT id, CASE WHEN installment_number = 27 THEN '2026-12-06T07:30Z'::timestamptz END
        FROM created
      `;
    });

    let now = new Date("2026-12-06T08:00:00Z");
    let retryKey: string | null = null;
    const attempts = new Map<string, number>();
    const tick = (credentialEndpointToRetry = ownerEndpoint) => runLoanReminderTick({
      timeZone: "UTC",
      clock: () => now,
      send: async (row) => {
        assert.equal(isDbTransactionBound(), false);
        assert.equal(row.userSub, owner);
        const key = `${row.scheduleInstallmentId}|${row.endpoint}`;
        attempts.set(key, (attempts.get(key) ?? 0) + 1);
        if (!retryKey && row.endpoint === credentialEndpointToRetry) {
          retryKey = key;
          return "retry";
        }
        return "sent";
      },
    });

    const first = await tick();
    assert.equal(first.pushSent, 49);
    assert.equal(first.pushFailed, 1);
    assert.equal(attempts.size, 50);

    now = new Date("2026-12-06T08:05:00Z");
    const later = await Promise.all([tick(), tick()]);
    assert.equal(later.reduce((sum, result) => sum + result.pushSent, 0), 3);
    assert.equal(later.reduce((sum, result) => sum + result.pushFailed, 0), 0);
    assert.equal(attempts.size, 52);
    assert.ok(retryKey);
    assert.equal(attempts.get(retryKey), 2);
    assert.equal([...attempts.values()].filter((count) => count > 1).length, 1);

    now = new Date("2026-12-06T08:10:00Z");
    assert.deepEqual(await tick(), { dueCount: 0, installmentsMarked: 0, pushSent: 0, pushFailed: 0 });
    const rows = await admin<{ count: number }[]>`
      SELECT count(*)::int AS count FROM loan_reminder_delivery delivery
      JOIN loan_schedule_installment schedule ON schedule.id = delivery.schedule_installment_id
      JOIN loan ON loan.id = schedule.loan_id
      WHERE loan.workspace_id = ${workspaceId} AND delivery.status = 'sent'
    `;
    assert.equal(rows[0]?.count, 52);

    // If a send outlives its lease, the replacement worker owns the acknowledgement.
    await admin`DELETE FROM loan_push_subscription WHERE user_sub = ${owner} AND endpoint = ${secondEndpoint}`;
    await admin`
      UPDATE loan_installment_status status
      SET last_notified_at = '2026-12-07T07:30Z'::timestamptz
      FROM loan_schedule_installment schedule
      JOIN loan ON loan.id = schedule.loan_id
      WHERE loan.workspace_id = ${workspaceId} AND schedule.id = status.schedule_installment_id
        AND schedule.installment_number > 1
    `;
    let releaseFirstSend!: () => void;
    const firstSendHold = new Promise<void>((resolve) => { releaseFirstSend = resolve; });
    let firstSendStarted!: () => void;
    const firstSendSignal = new Promise<void>((resolve) => { firstSendStarted = resolve; });
    const originalWorker = runLoanReminderTick({
      timeZone: "UTC",
      clock: () => new Date("2026-12-07T08:00:00Z"),
      send: async () => {
        firstSendStarted();
        await firstSendHold;
        return "sent";
      },
    });
    let replacementResult: Awaited<ReturnType<typeof runLoanReminderTick>>;
    try {
      await Promise.race([
        firstSendSignal,
        originalWorker.then(() => assert.fail("expected the original worker to claim a delivery")),
      ]);
      replacementResult = await runLoanReminderTick({
        timeZone: "UTC",
        clock: () => new Date("2026-12-07T08:05:00Z"),
        send: async () => "sent",
      });
    } finally {
      releaseFirstSend();
    }
    assert.equal(replacementResult.installmentsMarked, 1);
    const staleResult = await originalWorker;
    assert.equal(staleResult.pushSent, 1);
    assert.equal(staleResult.installmentsMarked, 0);
  } finally {
    try {
      await admin`DELETE FROM workspace WHERE id = ${workspaceId}`;
      await admin`DELETE FROM loan_push_subscription WHERE user_sub IN (${owner}, ${member})`;
    } finally {
      await admin.end();
    }
  }
});

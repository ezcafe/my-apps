import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as reminders from "@/lib/loans-services/reminders";

const claim = {
  scheduleInstallmentId: "installment-1",
  subscriptionId: "subscription-1",
  notificationDay: "2026-12-06",
  leaseToken: "lease-1",
  attempts: 1,
};
const now = new Date("2026-12-06T08:00:00Z");
const eligible = {
  scheduleInstallmentId: "installment-1",
  userSub: "user-1",
  loanId: "loan-1",
  loanName: "Home",
  paymentMinor: 2500,
  currency: "USD",
  dueDate: "2026-12-06",
  endpoint: "https://fcm.googleapis.com/wp/example",
  p256dh: "public",
  auth: "auth",
};

describe("loan reminder ticks", () => {
  it("keeps the scheduler's 08:00 start and stops at the UTC day boundary", () => {
    assert.equal(reminders.getLoanReminderDay(new Date("2026-12-06T07:55:00Z"), "UTC"), null);
    assert.equal(reminders.getLoanReminderDay(now, "UTC"), "2026-12-06");
    assert.equal(reminders.getLoanReminderDay(new Date("2026-12-06T14:00:00Z"), "America/New_York"), "2026-12-06");
    assert.equal(reminders.getLoanReminderDay(new Date("2026-12-07T00:00:00Z"), "America/New_York"), null);
    assert.equal(reminders.getLoanReminderDay(new Date("2026-12-07T01:00:00Z"), "Pacific/Auckland"), null);
  });

  it("acknowledges each endpoint separately, retries transient failures, and omits stale successes", async () => {
    const retryClaim = { ...claim, scheduleInstallmentId: "installment-2" };
    const revokedClaim = { ...claim, scheduleInstallmentId: "installment-3" };
    const completed: Array<{ id: string; status: string; nextAttemptAt: Date | null }> = [];
    const result = await reminders.runLoanReminderTick({
      clock: () => now,
      timeZone: "UTC",
      prepare: async () => [claim, retryClaim, revokedClaim],
      load: async (row) => {
        if (row === revokedClaim) return null;
        return { ...eligible, scheduleInstallmentId: row.scheduleInstallmentId };
      },
      send: async (row) => row.scheduleInstallmentId === "installment-1" ? "sent" : "retry",
      complete: async (row, status, nextAttemptAt) => {
        completed.push({ id: row.scheduleInstallmentId, status, nextAttemptAt });
        return status !== "sent";
      },
    });
    assert.deepEqual(result, { dueCount: 3, installmentsMarked: 0, pushSent: 1, pushFailed: 1 });
    assert.deepEqual(completed.sort((a, b) => a.id.localeCompare(b.id)), [
      { id: "installment-1", status: "sent", nextAttemptAt: null },
      { id: "installment-2", status: "pending", nextAttemptAt: new Date("2026-12-06T08:05:00Z") },
      { id: "installment-3", status: "terminal", nextAttemptAt: null },
    ]);
  });

  it("does not claim work outside the configured window", async () => {
    const result = await reminders.runLoanReminderTick({
      clock: () => new Date("2026-12-06T07:55:00Z"),
      timeZone: "UTC",
      prepare: async () => assert.fail("unexpected claim"),
      load: async () => assert.fail("unexpected lookup"),
      send: async () => assert.fail("unexpected send"),
      complete: async () => assert.fail("unexpected acknowledgement"),
    });
    assert.deepEqual(result, { dueCount: 0, installmentsMarked: 0, pushSent: 0, pushFailed: 0 });
  });
});

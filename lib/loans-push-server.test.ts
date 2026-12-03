import assert from "node:assert/strict";
import { createECDH, randomBytes } from "node:crypto";
import { afterEach, describe, it } from "node:test";
import * as webpush from "web-push";
import { formatMinor } from "@/lib/format-money";
import { sendLoanDuePush, type LoanPushDeps } from "@/lib/loans-push-server";
import type { DueReminderRow } from "@/lib/loans-services/reminders";

const ENV_KEYS = [
  "VAPID_PUBLIC_KEY",
  "VAPID_PRIVATE_KEY",
  "VAPID_SUBJECT",
] as const;

const originalEnv = Object.fromEntries(
  ENV_KEYS.map((key) => [key, process.env[key]]),
) as Record<(typeof ENV_KEYS)[number], string | undefined>;

function restoreVapidEnv() {
  for (const key of ENV_KEYS) {
    const prev = originalEnv[key];
    if (prev === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = prev;
    }
  }
}

function makeReminder(overrides: Partial<DueReminderRow> = {}): DueReminderRow {
  return {
    scheduleInstallmentId: "inst-1",
    userSub: "user-1",
    loanName: "Home Loan",
    paymentMinor: 125_000,
    currency: "USD",
    dueDate: "2026-12-02",
    loanId: "loan-1",
    ...overrides,
  };
}

describe("loans-push-server & web-push@4.0.0 ESM", () => {
  afterEach(() => {
    restoreVapidEnv();
  });

  it("loads web-push@4.0.0 ESM exports, exercises VAPID/request generation, and imports sendLoanDuePush cleanly", () => {
    assert.equal(typeof webpush.generateVAPIDKeys, "function");
    assert.equal(typeof webpush.generateRequestDetails, "function");
    assert.equal(typeof webpush.setVapidDetails, "function");
    assert.equal(typeof webpush.sendNotification, "function");
    assert.equal(typeof sendLoanDuePush, "function");

    const vapidKeys = webpush.generateVAPIDKeys();
    assert.ok(vapidKeys.publicKey.length > 0);
    assert.ok(vapidKeys.privateKey.length > 0);

    const ecdh = createECDH("prime256v1");
    ecdh.generateKeys();
    const p256dh = ecdh.getPublicKey().toString("base64url");
    const auth = randomBytes(16).toString("base64url");

    const details = webpush.generateRequestDetails(
      {
        endpoint: "https://push.example.test/sub/123",
        keys: { p256dh, auth },
      },
      JSON.stringify({ title: "Test", body: "Hello" }),
      {
        vapidDetails: {
          subject: "mailto:test@example.com",
          publicKey: vapidKeys.publicKey,
          privateKey: vapidKeys.privateKey,
        },
      },
    );

    assert.equal(details.method, "POST");
    assert.equal(details.endpoint, "https://push.example.test/sub/123");
    assert.equal(typeof details.headers.Authorization, "string");
    assert.ok(details.headers.Authorization.length > 0);
  });

  it("sendLoanDuePush returns zeros without fetching subscriptions when VAPID env vars are missing", async () => {
    delete process.env.VAPID_PUBLIC_KEY;
    delete process.env.VAPID_PRIVATE_KEY;
    delete process.env.VAPID_SUBJECT;

    let setVapidCalls = 0;
    let listSubCalls = 0;
    const deps: LoanPushDeps = {
      setVapidDetails: () => {
        setVapidCalls += 1;
      },
      sendNotification: async () => ({
        statusCode: 201,
        body: "",
        headers: {},
      }),
      listSubscriptions: async () => {
        listSubCalls += 1;
        return [];
      },
    };

    const missingResult = await sendLoanDuePush(makeReminder(), deps);
    assert.deepEqual(missingResult, { sent: 0, failed: 0 });
    assert.equal(setVapidCalls, 0);
    assert.equal(listSubCalls, 0);

    process.env.VAPID_PUBLIC_KEY = "   ";
    process.env.VAPID_PRIVATE_KEY = "priv";
    process.env.VAPID_SUBJECT = "mailto:loans@example.com";

    const blankResult = await sendLoanDuePush(makeReminder(), deps);
    assert.deepEqual(blankResult, { sent: 0, failed: 0 });
    assert.equal(setVapidCalls, 0);
    assert.equal(listSubCalls, 0);
  });

  it("sendLoanDuePush configures VAPID and returns zeros when user has no subscriptions", async () => {
    process.env.VAPID_PUBLIC_KEY = "  pub-key  ";
    process.env.VAPID_PRIVATE_KEY = "  priv-key  ";
    process.env.VAPID_SUBJECT = "  mailto:loans@example.com  ";

    const vapidCalls: Array<[string, string, string]> = [];
    const listSubArgs: string[] = [];
    let sendCalls = 0;

    const deps: LoanPushDeps = {
      setVapidDetails: (subject, publicKey, privateKey) => {
        vapidCalls.push([subject, publicKey, privateKey]);
      },
      sendNotification: async () => {
        sendCalls += 1;
        return { statusCode: 201, body: "", headers: {} };
      },
      listSubscriptions: async (userSub) => {
        listSubArgs.push(userSub);
        return [];
      },
    };

    const result = await sendLoanDuePush(makeReminder(), deps);
    assert.deepEqual(result, { sent: 0, failed: 0 });
    assert.deepEqual(vapidCalls, [
      ["mailto:loans@example.com", "pub-key", "priv-key"],
    ]);
    assert.deepEqual(listSubArgs, ["user-1"]);
    assert.equal(sendCalls, 0);
  });

  it("sendLoanDuePush formats JSON payload and tallies sent and failed counts", async () => {
    process.env.VAPID_PUBLIC_KEY = "pub-key";
    process.env.VAPID_PRIVATE_KEY = "priv-key";
    process.env.VAPID_SUBJECT = "mailto:loans@example.com";

    const reminder = makeReminder();
    const sentPayloads: Array<{
      subscription: webpush.PushSubscription;
      payload: string | Buffer | null | undefined;
    }> = [];

    const deps: LoanPushDeps = {
      setVapidDetails: () => {},
      listSubscriptions: async () => [
        {
          id: "sub-1",
          userSub: "user-1",
          endpoint: "https://push.example.test/ok",
          p256dh: "p256dh-1",
          auth: "auth-1",
          createdAt: new Date("2026-12-01T00:00:00Z"),
        },
        {
          id: "sub-2",
          userSub: "user-1",
          endpoint: "https://push.example.test/fail",
          p256dh: "p256dh-2",
          auth: "auth-2",
          createdAt: new Date("2026-12-01T00:00:00Z"),
        },
      ],
      sendNotification: async (subscription, payload) => {
        sentPayloads.push({ subscription, payload });
        if (subscription.endpoint.endsWith("/fail")) {
          throw new Error("410 Gone");
        }
        return { statusCode: 201, body: "", headers: {} };
      },
    };

    const result = await sendLoanDuePush(reminder, deps);
    assert.deepEqual(result, { sent: 1, failed: 1 });
    assert.equal(sentPayloads.length, 2);

    const expectedPayload = JSON.stringify({
      title: "Loan payment due",
      body: `Home Loan · ${formatMinor(125_000, "USD")} due 2026-12-02`,
      url: "/loans/loan-1",
    });

    assert.deepEqual(sentPayloads[0], {
      subscription: {
        endpoint: "https://push.example.test/ok",
        keys: { p256dh: "p256dh-1", auth: "auth-1" },
      },
      payload: expectedPayload,
    });
    assert.deepEqual(sentPayloads[1], {
      subscription: {
        endpoint: "https://push.example.test/fail",
        keys: { p256dh: "p256dh-2", auth: "auth-2" },
      },
      payload: expectedPayload,
    });
  });
});

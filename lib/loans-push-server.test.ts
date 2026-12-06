import assert from "node:assert/strict";
import { createECDH, randomBytes } from "node:crypto";
import { afterEach, describe, it } from "node:test";
import * as webpush from "web-push";
import { formatMinor } from "@/lib/format-money";
import * as push from "@/lib/loans-push-server";
import {
  loanPushSubscriptionDeleteSchema,
  loanPushSubscriptionSaveSchema,
} from "@/lib/validators/loans";

const reminder = {
  scheduleInstallmentId: "inst-1",
  userSub: "user-1",
  loanName: "Home Loan",
  paymentMinor: 125_000,
  currency: "USD",
  dueDate: "2026-12-02",
  loanId: "loan-1",
};

function subscription(endpoint: string) {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  return {
    endpoint,
    p256dh: ecdh.getPublicKey().toString("base64url"),
    auth: randomBytes(16).toString("base64url"),
  };
}

const provider = "https://fcm.googleapis.com/wp/example";
const unapproved = "https://notifications.example.test/subscription";

describe("loan push provider policy", () => {
  const env = ["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"] as const;
  const originalEnv = env.map((key) => process.env[key]);

  afterEach(() => {
    env.forEach((key, i) => {
      const previous = originalEnv[i];
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  });

  function configureVapid() {
    const { publicKey, privateKey } = webpush.generateVAPIDKeys();
    process.env.VAPID_PUBLIC_KEY = publicKey;
    process.env.VAPID_PRIVATE_KEY = privateKey;
    process.env.VAPID_SUBJECT = "mailto:loans@example.com";
  }

  it("validates supported providers on save and allows deleting an older subscription", () => {
    for (const endpoint of [
      provider,
      "https://updates.push.services.mozilla.com/wpush/example",
      "https://web.push.apple.com/example",
    ]) {
      assert.ok(loanPushSubscriptionSaveSchema.safeParse(subscription(endpoint)).success);
    }
    for (const endpoint of [
      unapproved,
      "http://fcm.googleapis.com/wp/example",
      "https://fcm.googleapis.com:8443/wp/example",
      "https://user@fcm.googleapis.com/wp/example",
      "https://fcm.googleapis.com/wp/example#fragment",
    ]) {
      assert.equal(loanPushSubscriptionSaveSchema.safeParse(subscription(endpoint)).success, false);
    }
    assert.ok(loanPushSubscriptionDeleteSchema.safeParse({ endpoint: unapproved }).success);
  });

  it("never calls transport for an unapproved stored subscription", async () => {
    configureVapid();
    const outcome = await push.deliverLoanDuePush(
      reminder,
      subscription(unapproved),
      async () => assert.fail("unexpected push request"),
    );
    assert.equal(outcome, "terminal");
  });

  it("sends an encrypted payload with VAPID, a request deadline, and redirects disabled", async () => {
    configureVapid();
    const outcome = await push.deliverLoanDuePush(reminder, subscription(provider), async (url, options) => {
      assert.equal(url, provider);
      assert.equal(options?.method, "POST");
      assert.equal(options?.redirect, "manual");
      assert.ok(options?.signal instanceof AbortSignal);
      const headers = new Headers(options?.headers);
      assert.ok(headers.get("authorization")?.startsWith("vapid "));
      assert.equal(headers.get("content-encoding"), "aes128gcm");
      assert.ok(options?.body instanceof Uint8Array);
      const raw = Buffer.from(options.body).toString();
      assert.equal(raw.includes(formatMinor(reminder.paymentMinor, reminder.currency)), false);
      return new Response(null, { status: 201 });
    });
    assert.equal(outcome, "sent");
  });

  it("treats provider redirects and removed subscriptions as terminal and transient failures as retryable", async () => {
    configureVapid();
    for (const status of [302, 404, 410, 413, 429, 503]) {
      const outcome = await push.deliverLoanDuePush(reminder, subscription(provider), async () =>
        new Response(null, { status }),
      );
      assert.equal(outcome, status === 429 || status === 503 ? "retry" : "terminal");
    }
  });

  it("leaves a delivery retryable when VAPID is missing and does not call transport", async () => {
    for (const key of env) delete process.env[key];
    const outcome = await push.deliverLoanDuePush(
      reminder,
      subscription(provider),
      async () => assert.fail("unexpected push request"),
    );
    assert.equal(outcome, "retry");
  });
});

import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { gotoAppPath, hasAuthStorage } from "./helpers/shell";

test("Loans settings blocks unsupported browser subscriptions and saves an approved provider", async ({ page }) => {
  test.skip(!hasAuthStorage(), "Requires an authenticated disposable test workspace");
  test.skip(!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim(), "Set the local app's test VAPID public key");
  test.setTimeout(180_000);

  const approved = `https://fcm.googleapis.com/wp/test-${randomUUID()}`;
  await page.addInitScript(({ approvedEndpoint }) => {
    let subscriptions = 0;
    let current: { endpoint: string; toJSON: () => PushSubscriptionJSON; unsubscribe: () => Promise<boolean> } | null = null;
    const registration = {
      pushManager: {
        getSubscription: async () => current,
        subscribe: async () => {
          const endpoint = subscriptions++ === 0 ? "https://notifications.example.test/subscription" : approvedEndpoint;
          const subscription = {
            endpoint,
            toJSON: () => ({
              endpoint,
              keys: { p256dh: "stub-public-key", auth: "stub-auth" },
            }),
            unsubscribe: async () => {
              current = null;
              return true;
            },
          };
          if (endpoint === approvedEndpoint) current = subscription;
          return subscription;
        },
      },
    };
    Object.defineProperties(Notification, {
      permission: { value: "granted" },
      requestPermission: { value: async () => "granted" },
    });
    Object.defineProperties(navigator.serviceWorker, {
      register: { value: async () => registration },
      getRegistration: { value: async () => registration },
    });
  }, { approvedEndpoint: approved });

  await gotoAppPath(page, "/loans/settings");
  await expect(page.getByText("Allowed", { exact: true })).toBeVisible();
  const enable = page.getByRole("button", { name: "Enable browser notifications" });
  await enable.click();
  await expect(page.getByText("Could not enable notifications", { exact: true })).toBeVisible();

  try {
    await enable.click();
    await expect(page.getByText("Browser notifications enabled", { exact: true })).toBeVisible();
  } finally {
    await page.getByRole("button", { name: "Remove subscription" }).click();
    await expect(page.getByText("Push subscription removed", { exact: true })).toBeVisible();
  }
});

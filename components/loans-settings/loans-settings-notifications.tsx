"use client";

import Link from "next/link";
import { toUserFacingMessage } from "@/lib/user-facing-error";
import { useEffect, useState } from "react";
import { useNotify } from "@/components/notification-provider";
import { SettingsSection } from "@/components/settings/settings-section";
import { Button } from "@/components/ui/button";
import {
  registerLoansServiceWorker,
  subscribeLoansPush,
  unsubscribeLoansPush,
} from "@/lib/loans-push-client";
import { FinanceSettings, FINANCE_ACTION, FINANCE_ROW, FINANCE_ROW_LIST } from "@/components/finance-page-layout";

function readNotificationPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

function notificationPermissionLabel(
  permission: NotificationPermission | "unsupported",
): string {
  switch (permission) {
    case "granted":
      return "Allowed";
    case "denied":
      return "Blocked";
    case "default":
      return "Not asked yet";
    case "unsupported":
      return "Not supported in this browser";
  }
}

export function LoansSettingsNotifications() {
  const notify = useNotify();
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    () => readNotificationPermission(),
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void registerLoansServiceWorker();
  }, []);

  async function enablePush() {
    setBusy(true);
    try {
      const ok = await subscribeLoansPush();
      setPermission(
        typeof Notification !== "undefined" ? Notification.permission : "unsupported",
      );
      if (ok) {
        notify.success("Browser notifications enabled");
      } else {
        notify.warning(
          "Notifications not enabled",
          "Allow notifications in your browser settings, then try again.",
        );
      }
    } catch (e) {
      notify.error(
        "Could not enable notifications",
        toUserFacingMessage(e),
      );
    } finally {
      setBusy(false);
    }
  }

  async function disablePush() {
    setBusy(true);
    try {
      await unsubscribeLoansPush();
      notify.success("Push subscription removed");
    } catch (e) {
      notify.error(
        "Could not disable",
        toUserFacingMessage(e),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <FinanceSettings>
      <SettingsSection
        id="loans-settings-notifications"
        title="Payment reminders"
        description="In-app banners and toasts appear on the Loans overview when an installment is due. Enable browser notifications to get alerts when the app is in the background."
      >
        <div className={FINANCE_ROW_LIST}>
          <p className={`${FINANCE_ROW} text-sm text-muted`}>
            Notification status
            <span className="font-medium text-foreground">
              {notificationPermissionLabel(permission)}
            </span>
          </p>
          <div className={FINANCE_ROW}>
            <Button type="button" variant="primary" onClick={enablePush} disabled={busy}>
              Enable browser notifications
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={disablePush}
              disabled={busy}
            >
              Remove subscription
            </Button>
          </div>
        </div>
      </SettingsSection>
      <SettingsSection
        id="loans-settings-import-export"
        title="Import / Export"
        description="CSV import and download for loans and installment schedules. Push subscriptions are never exported."
      >
        <div
          className={`${FINANCE_ROW} text-sm`}
          aria-label="Loans export all and import all"
        >
          <span className="font-medium text-foreground">All data</span>
          <span className="flex flex-wrap gap-3">
            <Link
              href="/loans/import/all"
              className={FINANCE_ACTION}
            >
              Import all
            </Link>
            <a
              href="/api/loans/export/all"
              download
              className={FINANCE_ACTION}
            >
              Export all
            </a>
          </span>
        </div>
        <ul
          role="list"
          className={`${FINANCE_ROW_LIST} text-sm`}
          aria-label="Loans import and export"
        >
          {(
            [
              ["loans", "Loans"],
              ["installments", "Installments"],
            ] as const
          ).map(([kind, label]) => (
            <li
              key={kind}
              className={FINANCE_ROW}
            >
              <span className="font-medium text-foreground">{label}</span>
              <span className="flex flex-wrap gap-3">
                <a
                  href={`/loans/import/${kind}`}
                  className={FINANCE_ACTION}
                >
                  Import
                </a>
                <a
                  href={`/api/loans/export/${kind}`}
                  className={FINANCE_ACTION}
                >
                  Export
                </a>
              </span>
            </li>
          ))}
        </ul>
      </SettingsSection>
    </FinanceSettings>
  );
}

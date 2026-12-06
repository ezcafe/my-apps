import * as webpush from "web-push";
import { formatMinor } from "@/lib/format-money";
import { isLoanPushEndpointAllowed } from "@/lib/loan-push-endpoint";
import type { DueReminderRow } from "@/lib/loans-services/reminders";

type LoanPushSubscription = { endpoint: string; p256dh: string; auth: string };
export type LoanPushOutcome = "sent" | "retry" | "terminal";

export async function deliverLoanDuePush(
  reminder: DueReminderRow,
  subscription: LoanPushSubscription,
  transport: typeof fetch = fetch,
): Promise<LoanPushOutcome> {
  if (!isLoanPushEndpointAllowed(subscription.endpoint)) return "terminal";

  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim();
  if (!publicKey || !privateKey || !subject) return "retry";

  const body = `${reminder.loanName} · ${formatMinor(reminder.paymentMinor, reminder.currency)} due ${reminder.dueDate}`;
  const payload = JSON.stringify({
    title: "Loan payment due",
    body,
    url: `/loans/${reminder.loanId}`,
  });

  let details: ReturnType<typeof webpush.generateRequestDetails>;
  try {
    details = webpush.generateRequestDetails(
      {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      },
      payload,
      { vapidDetails: { publicKey, privateKey, subject } },
    );
  } catch {
    return "terminal";
  }

  try {
    const response = await transport(details.endpoint, {
      method: details.method,
      headers: details.headers,
      body: details.body ? Uint8Array.from(details.body) : null,
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
    await response.body?.cancel().catch(() => {});
    if (response.ok) return "sent";
    if (response.status === 408 || response.status === 429 || response.status >= 500) {
      return "retry";
    }
    return "terminal";
  } catch {
    return "retry";
  }
}

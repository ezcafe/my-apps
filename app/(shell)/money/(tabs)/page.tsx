import { parseMoneyHomeView } from "@/lib/money-home-url";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { MoneyCommandCenter } from "@/components/money-command-center";
import { moneyLedgerSsrIncludeSummary } from "@/lib/money-ledger-list-options";
import { MONEY_LEDGER_SPENDING } from "@/lib/money-ledger-presets";
import { auth } from "@/auth";
import { getQueryClient } from "@/lib/get-query-client";
import { prefetchMoneyLedger } from "@/lib/money-ssr-prefetch";

export default async function MoneyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [session, search] = await Promise.all([auth(), searchParams]);
  const single = (key: string) => {
    const value = search[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const filters = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (value === undefined || ["view", "edit", "returnTo", "kind", "instrumentId"].includes(key)) continue;
    for (const item of typeof value === "string" ? [value] : value) filters.append(key, item);
  }
  const location = {
    view: parseMoneyHomeView(single("view")),
    edit: single("edit"),
    returnTo: single("returnTo"),
    kind: single("kind"),
    instrumentId: single("instrumentId"),
    filterQuery: filters.toString(),
  };
  const userSub = session?.user?.id;
  const queryClient = getQueryClient();
  if (userSub && !location.view) {
    await prefetchMoneyLedger(queryClient, MONEY_LEDGER_SPENDING, userSub, {
      includeSummary: moneyLedgerSsrIncludeSummary(),
    });
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <MoneyCommandCenter
        key={JSON.stringify(location)}
        userSub={userSub}
        authenticated={Boolean(userSub)}
        location={location}
      />
    </HydrationBoundary>
  );
}

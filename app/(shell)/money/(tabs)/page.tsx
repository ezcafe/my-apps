import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { MoneyCommandCenter } from "@/components/money-command-center";
import { moneyLedgerSsrIncludeSummary } from "@/lib/money-ledger-list-options";
import { MONEY_LEDGER_SPENDING } from "@/lib/money-ledger-presets";
import { auth } from "@/auth";
import { getQueryClient } from "@/lib/get-query-client";
import { prefetchMoneyLedger } from "@/lib/money-ssr-prefetch";

export default async function MoneyPage() {
  const session = await auth();
  const userSub = session?.user?.id;
  const queryClient = getQueryClient();
  if (userSub) {
    await prefetchMoneyLedger(queryClient, MONEY_LEDGER_SPENDING, userSub, {
      includeSummary: moneyLedgerSsrIncludeSummary(),
    });
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <MoneyCommandCenter userSub={userSub} authenticated={Boolean(userSub)} />
    </HydrationBoundary>
  );
}

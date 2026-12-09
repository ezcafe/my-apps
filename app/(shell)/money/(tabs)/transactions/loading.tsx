"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { MoneyTransactionStreamSkeleton } from "@/components/money-analytics-skeleton";
import { moneyLedgerPage } from "@/lib/money-statement";
import { MONEY_CONTENT_PAGE } from "@/lib/money-content-layout";

function LedgerLoading() {
  const params = useSearchParams();
  const edit = Boolean(params?.get("edit"));
  return <MoneyTransactionStreamSkeleton showFilters={!edit} showScopeCaption={!edit} showPaging={moneyLedgerPage(params?.get("page") ?? null) > 1} />;
}

export default function MoneyTransactionsLoading() {
  return (
    <div className={MONEY_CONTENT_PAGE}>
      <Suspense fallback={<MoneyTransactionStreamSkeleton showFilters={false} />}>
        <LedgerLoading />
      </Suspense>
    </div>
  );
}

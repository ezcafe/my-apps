"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { MoneyTransactionStreamSkeleton } from "@/components/money-analytics-skeleton";
import { MONEY_CONTENT_PAGE } from "@/lib/money-content-layout";

function LedgerLoading() {
  const edit = Boolean(useSearchParams()?.get("edit"));
  return <MoneyTransactionStreamSkeleton showFilters={!edit} showScopeCaption={!edit} />;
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

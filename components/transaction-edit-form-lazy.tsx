"use client";

import dynamic from "next/dynamic";
import { loadTransactionEditForm } from "@/components/transaction-edit-form-load";
import { Skeleton } from "@/components/ui/skeleton";

const TransactionEditForm = dynamic(loadTransactionEditForm, {
  ssr: false,
  loading: () => (
    <div
      className="mx-auto min-w-0 max-w-2xl space-y-4"
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading transaction"
    >
      <div className="divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface">
        <div className="space-y-2 p-4">
          <Skeleton className="h-4 w-12 rounded-[var(--radius-sm)]" />
          <div className="flex gap-2">
            <Skeleton className="h-8 w-20 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-8 w-20 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-8 w-24 rounded-[var(--radius-sm)]" />
          </div>
        </div>
        <div className="space-y-2 p-4">
          <Skeleton className="h-4 w-16 rounded-[var(--radius-sm)]" />
          <Skeleton className="h-12 w-full rounded-[var(--radius-md)]" />
        </div>
        <div className="space-y-2 p-4">
          <Skeleton className="h-4 w-20 rounded-[var(--radius-sm)]" />
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-8 w-24 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-8 w-24 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-8 w-28 rounded-[var(--radius-sm)]" />
          </div>
        </div>
        <div className="space-y-2 p-4">
          <Skeleton className="h-4 w-16 rounded-[var(--radius-sm)]" />
          <Skeleton className="h-24 w-full rounded-[var(--radius-md)]" />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-32 rounded-[var(--radius-md)]" />
        <Skeleton className="h-9 w-20 rounded-[var(--radius-md)]" />
      </div>
    </div>
  ),
});

export function TransactionEditFormLazy({
  transactionId,
  returnTo,
}: {
  transactionId: string;
  returnTo?: string | null;
}) {
  return (
    <TransactionEditForm transactionId={transactionId} returnTo={returnTo} />
  );
}

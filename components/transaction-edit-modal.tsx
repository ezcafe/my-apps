"use client";

import dynamic from "next/dynamic";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import {
  loadTransactionEditForm,
  preloadTransactionEditForm,
} from "@/components/transaction-edit-form-load";
import { Modal } from "@/components/ui/modal";
import { MoneyRowPickerSkeleton } from "@/components/money-dashboard-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { moneyFormLookupsQueryOptions } from "@/lib/money-query-options";
import { useWorkspaceCurrency } from "@/components/money-workspace-provider";

const TransactionEditForm = dynamic(loadTransactionEditForm, {
  ssr: false,
  loading: () => (
    <div className="space-y-4">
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
        <div className="p-4"><MoneyRowPickerSkeleton appearance="filter" legend="Category" /></div>
        <div className="p-4"><MoneyRowPickerSkeleton appearance="filter" legend="Account" required /></div>
        <div className="grid gap-1.5 p-4">
          <Skeleton className="h-4 w-12 rounded-[var(--radius-sm)]" />
          <Skeleton className="h-11 w-full rounded-[var(--radius-md)]" />
        </div>
        <div className="p-4"><MoneyRowPickerSkeleton appearance="filter" legend="Merchant" /></div>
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

export function TransactionEditModal({
  open,
  transactionId,
  onClose,
  onSaved,
}: {
  open: boolean;
  transactionId: string | null;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const queryClient = useQueryClient();
  const { workspaceReady } = useWorkspaceCurrency();
  const labelledBy = "transaction-edit-modal-title";

  useEffect(() => {
    if (!workspaceReady) return;
    void queryClient.prefetchQuery(moneyFormLookupsQueryOptions());
    preloadTransactionEditForm();
  }, [queryClient, workspaceReady]);

  return (
    <Modal
      open={open && transactionId != null}
      onClose={onClose}
      bare
      labelledBy={labelledBy}
      className="w-[min(100vw-2rem,42rem)] max-h-[calc(100dvh-2rem)] p-0"
    >
      {transactionId ? (
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 py-4">
          <h2 id={labelledBy} className="sr-only">
            Edit transaction
          </h2>
          <TransactionEditForm
            transactionId={transactionId}
            variant="modal"
            onClose={onClose}
            onSaved={onSaved}
          />
        </div>
      ) : null}
    </Modal>
  );
}

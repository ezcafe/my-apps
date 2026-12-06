"use client";

import dynamic from "next/dynamic";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import {
  loadTransactionEditForm,
  preloadTransactionEditForm,
} from "@/components/transaction-edit-form-load";
import { Modal } from "@/components/ui/modal";
import { MoneyQuickAddSkeleton } from "@/components/money-analytics-skeleton";
import { moneyFormLookupsQueryOptions } from "@/lib/money-query-options";
import { useWorkspaceCurrency } from "@/components/money-workspace-provider";

const TransactionEditForm = dynamic(loadTransactionEditForm, {
  ssr: false,
  loading: () => <MoneyQuickAddSkeleton editing />,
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

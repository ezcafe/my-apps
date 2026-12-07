"use client";

import dynamic from "next/dynamic";
import { MoneyQuickAddSkeleton } from "@/components/money-analytics-skeleton";
import { loadTransactionEditForm } from "@/components/transaction-edit-form-load";

const TransactionEditForm = dynamic(loadTransactionEditForm, {
  ssr: false,
  loading: () => <MoneyQuickAddSkeleton editing showDelete />,
});

export function TransactionEditFormLazy({
  transactionId,
  onClose,
  onDelete,
}: {
  transactionId: string;
  onClose: () => void;
  onDelete: () => void;
}) {
  return (
    <TransactionEditForm
      transactionId={transactionId}
      variant="inline"
      onClose={onClose}
      onDelete={onDelete}
    />
  );
}

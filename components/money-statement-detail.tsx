"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClassName } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TransactionEditForm } from "@/components/transaction-edit-form";
import { useWorkspaceCurrency } from "@/components/money-workspace-provider";
import { moneyAnalyticsChartLookupsQueryOptions, moneyTransactionQueryOptions } from "@/lib/money-query-options";
import { formatCompactMinor, formatMinor } from "@/lib/format-money";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { cn } from "@/lib/cn";

const layout = cn(SHELL_FULL_SPAN, "money-foldable-safe mx-auto grid w-full max-w-4xl gap-6 @container");

export function MoneyStatementDetail({ id, returnTo }: { id: string; returnTo: string }) {
  const [editing, setEditing] = useState(false);
  const { workspaceId, workspaceReady, defaultCurrency } = useWorkspaceCurrency();
  const workspace = workspaceId ?? "";
  const enabled = workspaceReady && Boolean(workspace);
  const transaction = useQuery({ ...moneyTransactionQueryOptions(workspace, id), enabled });
  const lookups = useQuery({ ...moneyAnalyticsChartLookupsQueryOptions(workspace), enabled });
  const row = transaction.data;
  const back = <Link href={returnTo} className={buttonClassName({ variant: "ghost", className: "w-fit" })}>← Back to activity</Link>;
  if (!enabled || transaction.isPending || (row && lookups.isPending)) return <MoneyStatementDetailSkeleton />;
  if (!row) return <section className={layout}><Alert variant="error" title="Transaction unavailable" />{back}</section>;

  if (editing) {
    return (
      <section className={layout} aria-label="Edit transaction">
        <TransactionEditForm
          transactionId={id}
          variant="detail"
          returnTo={returnTo}
          onClose={() => setEditing(false)}
          onSaved={() => setEditing(false)}
        />
      </section>
    );
  }

  const account = lookups.data?.moneyAccounts.find(({ id }) => id === row.accountId);
  const category = lookups.data?.moneyCategories.find(({ id }) => id === row.categoryId);
  const accountCurrency = account?.currency ?? defaultCurrency;
  const amount = formatCompactMinor(row.amountMinor, accountCurrency);
  const sign = row.kind === "expense" ? "−" : row.kind === "income" ? "+" : "";
  return (
    <section className={layout} aria-label="Transaction details">
      <div className="grid gap-3">
        <p
          title={formatMinor(row.amountMinor, accountCurrency)}
          className="text-[clamp(2.625rem,10cqi,6rem)] font-light leading-none tracking-tight [overflow-wrap:anywhere]"
        >
          {sign}{amount}
        </p>
        {row.notes ? <p>{row.notes}</p> : null}
      </div>
      <dl>
        {[
          ["Date", new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(row.occurredAt))],
          ["Account", account?.name ?? "—"],
          ["Category", category?.name ?? "—"],
        ].map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-t border-border py-3">
          <dt className="text-muted">{label}</dt><dd>{value}</dd>
        </div>)}
      </dl>
      <div className="flex flex-wrap gap-2">
        {back}
        <Button type="button" variant="secondary" onClick={() => setEditing(true)}>Edit</Button>
      </div>
    </section>
  );
}

export function MoneyStatementDetailSkeleton() {
  return <section className={layout} role="status" aria-label="Loading transaction">
    <div className="grid gap-3">
      <Skeleton className="h-[clamp(2.625rem,10cqi,6rem)] w-2/3 rounded-[var(--radius-sm)]" />
      <Skeleton className="h-5 w-40 rounded-[var(--radius-sm)]" />
    </div>
    <div>{["date", "account", "category"].map((key) => <div key={key} className="flex h-12 items-center justify-between border-t border-border">
      <Skeleton className="h-4 w-20 rounded-[var(--radius-sm)]" />
      <Skeleton className="h-4 w-24 rounded-[var(--radius-sm)]" />
    </div>)}</div>
    <Skeleton className="h-11 w-40 rounded-[var(--radius-sm)]" />
  </section>;
}

"use client";

import { useRef, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMinor, getCurrencyFractionDigits } from "@/lib/format-money";
import { moneyAnalyticsSummaryQueryOptions } from "@/lib/money-query-options";

const amountStyle = "min-w-0 break-all text-[clamp(2.625rem,13cqi,7rem)] leading-none font-light tracking-[-0.065em]";

export function MoneyStatementPeriod({ from, to, onChange }: { from: string; to: string; onChange: (month: string) => void }) {
  const disclosure = useRef<HTMLDetailsElement>(null);
  const monthButton = useRef<HTMLElement>(null);
  const month = from.slice(0, 7);
  const monthLabel = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(from));
  function close() {
    if (disclosure.current) disclosure.current.open = false;
    monthButton.current?.focus();
  }
  return (
    <div className="relative flex flex-wrap items-baseline gap-x-1.5">
      <span className="text-muted">Spent in</span>
      <details ref={disclosure} onKeyDown={(event) => { if (event.key === "Escape") close(); }}>
        <summary ref={monthButton} aria-label={`Choose statement month, ${monthLabel}`} className="fx-press flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-medium [&::-webkit-details-marker]:hidden">
          {monthLabel} <span className="text-accent" aria-hidden>⌄</span>
        </summary>
        <div className="absolute inset-s-0 z-20 grid w-max max-w-full gap-2 rounded-[var(--radius-md)] border border-border bg-surface p-4">
          <label className="grid gap-1 text-sm">Statement month
            <input className="min-h-11 rounded-[var(--radius-sm)] border border-border bg-background px-2" type="month" value={month} onChange={(event) => {
              if (!event.target.value) return;
              onChange(event.target.value);
              close();
            }} />
          </label>
          <p className="text-sm text-muted">{from} – {to}</p>
          <p className="text-sm text-muted">Checking, cash and credit activity</p>
        </div>
      </details>
    </div>
  );
}

export function MoneyStatementTotals({ workspaceId, query, currency, ready, hasAccounts, workspaceBudget, budgetLoading }: {
  workspaceId: string; query: string; currency: string; ready: boolean; hasAccounts: boolean;
  workspaceBudget?: { limitAmountMinor: number; currency: string };
  budgetLoading: boolean;
}) {
  const summary = useQuery({
    ...moneyAnalyticsSummaryQueryOptions(workspaceId, query),
    enabled: ready && hasAccounts,
    placeholderData: undefined,
  });
  if (summary.isError && ready && hasAccounts) {
    return <Alert variant="error" title="Could not load totals" description={
      <Button variant="secondary" onClick={() => void summary.refetch()}>Retry</Button>
    } />;
  }
  const stats = summary.data?.moneyAnalyticsSummary.stats;
  if (!ready || budgetLoading || (hasAccounts && !stats)) return <MoneyStatementTotalsSkeleton showBudget={Boolean(workspaceBudget)} />;
  const places = getCurrencyFractionDigits(currency);
  const spent = new Intl.NumberFormat("en-US", { minimumFractionDigits: places, maximumFractionDigits: places })
    .format(Math.abs(hasAccounts ? stats?.expenseMinor ?? 0 : 0) / 10 ** places);
  return (
    <div className="grid gap-3" aria-live="polite">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <p className={amountStyle}>{spent}</p>
        <span className="text-sm font-medium text-muted">{currency}</span>
      </div>
      <div className="text-sm">
        <MoneyStatementMetric label="Income" value={formatMinor(hasAccounts ? stats?.incomeMinor ?? 0 : 0, currency)} />
        {workspaceBudget ? (
          <MoneyStatementMetric label="Budget" value={formatMinor(workspaceBudget.limitAmountMinor, workspaceBudget.currency)} />
        ) : null}
      </div>
    </div>
  );
}

export function MoneyStatementMetric({ label, value }: { label: string; value: ReactNode }) {
  return <p><span className="text-muted">{label} </span>{value}</p>;
}

export function MoneyStatementTotalsSkeleton({ showBudget = false }: { showBudget?: boolean } = {}) {
  return <div className="grid gap-3" aria-hidden>
    <div className={amountStyle}><Skeleton className="inline-block h-[0.74em] w-[min(7ch,100%)] rounded-[var(--radius-sm)]" /></div>
    <div className="grid">
      <Skeleton className="h-5 w-28 max-w-full rounded-[var(--radius-sm)]" />
      {showBudget ? <Skeleton className="h-5 w-28 max-w-full rounded-[var(--radius-sm)]" /> : null}
    </div>
  </div>;
}

export function MoneyStatementRowsSkeleton({ accountRows = false }: { accountRows?: boolean } = {}) {
  const columns = accountRows ? "grid-cols-[minmax(0,1fr)_5rem]" : "grid-cols-[3.25rem_minmax(0,1fr)_5rem]";
  return <div className={accountRows ? undefined : "border-t border-border"} aria-hidden>
    {[0, 1, 2].map((row) => <div key={row} className={`grid min-h-12 items-center gap-3 border-b border-border ${columns}`}>
      {accountRows ? null : <Skeleton className="h-3 w-9 rounded-[var(--radius-sm)]" />}
      <Skeleton className="h-4 w-24 max-w-full rounded-[var(--radius-sm)]" />
      <Skeleton className="h-4 w-16 justify-self-end rounded-[var(--radius-sm)]" />
    </div>)}
  </div>;
}

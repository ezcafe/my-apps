"use client";

import { useRef, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { MoneyChipSelect } from "@/components/money-chip-select";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { MONEY_RECORD_HEADER, MONEY_RECORD_LIST, MONEY_RECORD_ROW, MONEY_RECORD_SURFACE } from "@/lib/money-record-styles";
import {
  MONEY_STATEMENT_COLUMNS,
  MONEY_STATEMENT_DIVIDER,
  moneyStatementMonth,
  moneyStatementMonthChoices,
} from "@/lib/money-statement";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCompactMinor, formatMinor } from "@/lib/format-money";
import { moneyAnalyticsSummaryQueryOptions } from "@/lib/money-query-options";

const amountStyle = "min-w-0 break-all text-[clamp(2.625rem,13cqi,7rem)] leading-none font-light tracking-[-0.065em]";

export function MoneyStatementPeriod({
  from, to, onChange, label = "Spent", scope = "Checking, cash and credit activity",
}: {
  from: string;
  to: string;
  onChange?: (month: string) => void;
  label?: string;
  scope?: string;
}) {
  const disclosure = useRef<HTMLDetailsElement>(null);
  const monthButton = useRef<HTMLElement>(null);
  const month = from.slice(0, 7);
  const monthLabel = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(from));
  const monthRange = moneyStatementMonth(month);
  const isMonth = from === monthRange.fromDate && to === monthRange.toDate;
  const periodLabel = onChange || isMonth
    ? monthLabel
    : new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" })
        .formatRange(new Date(from), new Date(to));
  const choices = onChange ? moneyStatementMonthChoices(month) : [];
  function close() {
    if (disclosure.current) disclosure.current.open = false;
    monthButton.current?.focus();
  }
  return (
    <div className="relative flex flex-wrap items-baseline gap-x-1.5">
      <span className="text-muted">{label} in</span>
      <details ref={disclosure} onKeyDown={(event) => { if (event.key === "Escape") close(); }}>
        <summary ref={monthButton} aria-label={onChange ? `Choose statement month, ${monthLabel}` : `${label} period, ${periodLabel}`} className="fx-press flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-medium [&::-webkit-details-marker]:hidden">
          {periodLabel} <span className="text-accent" aria-hidden>⌄</span>
        </summary>
        <div
          className={
            onChange
              ? "absolute inset-s-0 z-20 grid w-[min(24rem,100%)] gap-3 rounded-[var(--radius-md)] border border-border bg-surface p-4"
              : "absolute inset-s-0 z-20 grid w-max max-w-full gap-2 rounded-[var(--radius-md)] border border-border bg-surface p-4"
          }
        >
          {onChange ? (
            <div className="grid min-w-0 gap-2">
              <p className="text-sm font-medium">Statement month</p>
              <MoneyChipSelect
                aria-label="Statement month"
                items={choices}
                value={month}
                onSelect={(next) => {
                  onChange(next);
                  close();
                }}
                required
              />
            </div>
          ) : null}
          <p className="text-sm text-muted">{from} – {to}</p>
          <p className="text-sm text-muted">{scope}</p>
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
  return (
    <MoneyStatementFigures amountMinor={Math.abs(hasAccounts ? stats?.expenseMinor ?? 0 : 0)} currency={currency}>
      <MoneyStatementMetric
        label="Income"
        value={
          <span title={formatMinor(hasAccounts ? stats?.incomeMinor ?? 0 : 0, currency)}>
            {formatCompactMinor(hasAccounts ? stats?.incomeMinor ?? 0 : 0, currency)}
          </span>
        }
      />
      {workspaceBudget ? (
        <MoneyStatementMetric
          label="Budget"
          value={
            <span title={formatMinor(workspaceBudget.limitAmountMinor, workspaceBudget.currency)}>
              {formatCompactMinor(workspaceBudget.limitAmountMinor, workspaceBudget.currency)}
            </span>
          }
        />
      ) : null}
    </MoneyStatementFigures>
  );
}

export function MoneyStatementFigures({ amountMinor, currency, children }: {
  amountMinor: number;
  currency: string;
  children: ReactNode;
}) {
  const amount = formatCompactMinor(amountMinor, currency);
  return (
    <div className="grid min-w-0 gap-3" aria-live="polite">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <p className={amountStyle} title={formatMinor(amountMinor, currency)}>{amount}</p>
      </div>
      <div className="text-sm">{children}</div>
    </div>
  );
}

export function MoneyStatementMetric({ label, value }: { label: string; value: ReactNode }) {
  return <p><span className="text-muted">{label} </span>{value}</p>;
}

export function MoneyStatementTotalsSkeleton({ showBudget = false, metricCount = showBudget ? 2 : 1 }: { showBudget?: boolean; metricCount?: number } = {}) {
  return <div className="grid gap-3" aria-hidden>
    <div className={amountStyle}><Skeleton className="block h-[1em] w-[min(7ch,100%)] rounded-[var(--radius-sm)]" /></div>
    <div className="grid">
      {Array.from({ length: metricCount }, (_, index) => (
        <Skeleton key={index} className="h-5 w-28 max-w-full rounded-[var(--radius-sm)]" />
      ))}
    </div>
  </div>;
}

export function MoneyStatementRowsSkeleton({ accountRows = false, label }: { accountRows?: boolean; label?: string } = {}) {
  if (accountRows) {
    return (
      <div role={label ? "status" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
        {[0, 1, 2].map((row) => (
          <div key={row} className={`grid min-h-12 items-center gap-3 ${MONEY_STATEMENT_DIVIDER} grid-cols-[minmax(0,1fr)_5rem]`}>
            <Skeleton className="h-4 w-24 max-w-full rounded-[var(--radius-sm)]" />
            <Skeleton className="h-4 w-16 max-w-full justify-self-end rounded-[var(--radius-sm)]" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="grid min-w-0 grid-cols-1 gap-6" role={label ? "status" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {[0, 1].map((g) => (
        <div key={g} className={MONEY_RECORD_SURFACE}>
          <div className={MONEY_RECORD_HEADER}>
            <Skeleton className="h-4 w-16 rounded-[var(--radius-sm)]" />
          </div>
          <div className={MONEY_RECORD_LIST}>
            {[0, 1, 2].map((row) => (
              <div key={row} className={`grid min-h-12 items-center gap-3 ${MONEY_RECORD_ROW} ${MONEY_STATEMENT_COLUMNS}`}>
                <Skeleton className="h-4 w-11 rounded-[var(--radius-sm)]" />
                <Skeleton className="h-4 w-24 max-w-full rounded-[var(--radius-sm)]" />
                <Skeleton className="h-4 w-16 max-w-full justify-self-end rounded-[var(--radius-sm)]" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

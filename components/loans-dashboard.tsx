"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LoansDueBanner } from "@/components/loans-due-banner";
import {
  LoansHomeFilters,
  LoansHomeTable,
  LoansHomeTableHeader,
  LoansHomeTableRow,
  type LoanFilter,
} from "@/components/loans-home-table";
import { LoansInsightsStats } from "@/components/loans-insights-stats";
import { LoansOverviewPageSkeleton } from "@/components/loans-page-skeleton";
import { useLoansWorkspace } from "@/components/loans-workspace-provider";
import {
  MoneyEmptyState,
  MoneyQueryErrorAlert,
} from "@/components/money-feedback";
import { formatStatementDate } from "@/lib/money-statement";
import { formatCompactMinor, formatMinor } from "@/lib/format-money";
import { loansInsightsDefaultRange } from "@/lib/money-first-load-filters";
import { MoneyStatusEmphasis, MoneyStatusStrip } from "@/lib/money-status-strip";
import { daysUntilDue, isDueSoon, isOverdue } from "@/lib/loans-due";
import { getLoansTodayIso } from "@/lib/loans-today";
import {
  loansInsightsAtfQueryOptions,
  loansListQueryOptions,
  type LoanListItem,
} from "@/lib/loans-query-options";

function matchesFilter(
  loan: LoanListItem,
  filter: LoanFilter,
  todayIso: string,
): boolean {
  switch (filter) {
    case "overdue":
      return isOverdue(loan, todayIso);
    case "due_soon":
      return isDueSoon(loan, todayIso);
    case "active":
      return loan.status !== "paid_off";
    case "paid_off":
      return loan.status === "paid_off";
    default:
      return true;
  }
}

function sortByNextDue(a: LoanListItem, b: LoanListItem, todayIso: string): number {
  if (a.status === "paid_off" && b.status !== "paid_off") return 1;
  if (b.status === "paid_off" && a.status !== "paid_off") return -1;
  if (!a.nextDueDate && !b.nextDueDate) return a.name.localeCompare(b.name);
  if (!a.nextDueDate) return 1;
  if (!b.nextDueDate) return -1;
  const dayDiff =
    daysUntilDue(a.nextDueDate, todayIso) - daysUntilDue(b.nextDueDate, todayIso);
  if (dayDiff !== 0) return dayDiff;
  return a.name.localeCompare(b.name);
}

function statusLabel(loan: LoanListItem, todayIso: string): string {
  if (loan.status === "paid_off") return "Paid off";
  if (isOverdue(loan, todayIso)) return "Overdue";
  if (isDueSoon(loan, todayIso)) return "Due soon";
  return "Active";
}

export function LoansDashboard() {
  const { workspaceReady, defaultCurrency, dueCount } = useLoansWorkspace();
  const pageDefault = useMemo(() => loansInsightsDefaultRange(), []);
  const listQuery = useQuery({
    ...loansListQueryOptions(),
    enabled: workspaceReady,
  });
  const atfQuery = useQuery({
    ...loansInsightsAtfQueryOptions(pageDefault.from, pageDefault.to),
    enabled: workspaceReady,
  });
  const todayIso = getLoansTodayIso();
  const [filter, setFilter] = useState<LoanFilter>("all");
  const currency = defaultCurrency ?? "USD";

  const filteredLoans = useMemo(() => {
    if (!listQuery.data) return [];
    return listQuery.data
      .filter((loan) => matchesFilter(loan, filter, todayIso))
      .sort((a, b) => sortByNextDue(a, b, todayIso));
  }, [filter, listQuery.data, todayIso]);

  const overdueLoanCount = useMemo(() => {
    if (!listQuery.data) return 0;
    return listQuery.data.filter((loan) => isOverdue(loan, todayIso)).length;
  }, [listQuery.data, todayIso]);

  const dueSoonLoanCount = useMemo(() => {
    if (!listQuery.data) return 0;
    return listQuery.data.filter(
      (loan) => isDueSoon(loan, todayIso) && !isOverdue(loan, todayIso),
    ).length;
  }, [listQuery.data, todayIso]);

  const showStatusStrip =
    overdueLoanCount > 0 || dueSoonLoanCount > 0 || dueCount > 0;

  const loading =
    !workspaceReady ||
    (listQuery.isLoading && !listQuery.data) ||
    (atfQuery.isLoading && !atfQuery.data);

  if (loading) {
    return <LoansOverviewPageSkeleton />;
  }

  return (
    <div className="min-w-0 space-y-6">
      <LoansDueBanner />

      {atfQuery.isError ? (
        <MoneyQueryErrorAlert
          title="Couldn't load summary"
          error={atfQuery.error}
          onRetry={() => void atfQuery.refetch()}
        />
      ) : null}

      {atfQuery.data && atfQuery.data.summary.loanCount > 0 ? (
        <section aria-label="Loans summary">
          <LoansInsightsStats
            atf={atfQuery.data}
            currency={currency}
            showPeriodCaption={false}
            showActiveLoansCaption={false}
            variant="page"
            overdueCount={overdueLoanCount}
          />
        </section>
      ) : null}

      {showStatusStrip ? (
        <MoneyStatusStrip>
          {overdueLoanCount > 0 ? (
            <>
              <MoneyStatusEmphasis>{overdueLoanCount}</MoneyStatusEmphasis>{" "}
              {overdueLoanCount === 1 ? "loan overdue" : "loans overdue"}
            </>
          ) : null}
          {overdueLoanCount > 0 && (dueSoonLoanCount > 0 || dueCount > 0)
            ? " · "
            : null}
          {dueSoonLoanCount > 0 ? (
            <>
              <MoneyStatusEmphasis>{dueSoonLoanCount}</MoneyStatusEmphasis>{" "}
              {dueSoonLoanCount === 1 ? "loan due soon" : "loans due soon"}
            </>
          ) : null}
          {dueSoonLoanCount > 0 && dueCount > 0 ? " · " : null}
          {dueCount > 0 ? (
            <>
              <MoneyStatusEmphasis>{dueCount}</MoneyStatusEmphasis>{" "}
              {dueCount === 1
                ? "installment due or overdue"
                : "installments due or overdue"}
            </>
          ) : null}
        </MoneyStatusStrip>
      ) : null}

      {listQuery.isError ? (
        <MoneyQueryErrorAlert
          title="Couldn't load loans"
          error={listQuery.error}
          onRetry={() => void listQuery.refetch()}
        />
      ) : null}

      {listQuery.isSuccess && listQuery.data.length === 0 ? (
        <MoneyEmptyState
          icon="loan"
          accentChartIndex={6}
          title="No active loans yet"
          description="Create a loan to track payments, due dates, and payoff progress in one place."
          minHeightClass="min-h-[200px]"
          primaryAction={{
            href: "/loans/new",
            label: "Create your first loan",
          }}
        />
      ) : null}

      {listQuery.isSuccess && listQuery.data.length > 0 ? (
        <section aria-label="Loan list" className="grid min-w-0">
          <LoansHomeTableHeader>
            <LoansHomeFilters selected={filter} onSelect={setFilter} />
          </LoansHomeTableHeader>

          {filteredLoans.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">
              No loans match this filter.
            </p>
          ) : (
            <LoansHomeTable>
              {filteredLoans.map((loan) => {
                const due = loan.status === "paid_off" ? null : loan.nextDueDate;
                return (
                  <LoansHomeTableRow
                    key={loan.id}
                    cells={[
                      <Link key="name" href={`/loans/${loan.id}`}>
                        {loan.name}
                      </Link>,
                      <span key="due" className="text-sm text-muted">
                        {due ? <time dateTime={due}>{formatStatementDate(due)}</time> : "—"}
                      </span>,
                      `${loan.percentComplete.toFixed(1)}%`,
                      <span key="payment" title={formatMinor(loan.paymentMinor, loan.currency)}>
                        {formatCompactMinor(loan.paymentMinor, loan.currency)}
                      </span>,
                      <span key="remaining" title={formatMinor(loan.remainingMinor, loan.currency)}>
                        {formatCompactMinor(loan.remainingMinor, loan.currency)}
                      </span>,
                      <span key="status" className="text-sm text-muted">{statusLabel(loan, todayIso)}</span>,
                    ]}
                  />
                );
              })}
            </LoansHomeTable>
          )}
        </section>
      ) : null}
    </div>
  );
}

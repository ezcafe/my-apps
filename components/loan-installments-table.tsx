"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnalyticsEmptyState } from "@/components/analytics-empty-state";
import { Button } from "@/components/ui/button";
import {
  LOAN_DETAIL_SCHEDULE_COLUMNS,
  LOAN_DETAIL_SCHEDULE_FILTER_GROUP,
  LOAN_DETAIL_SCHEDULE_FILTERS,
  LOAN_DETAIL_SCHEDULE_SECTION,
  LOAN_DETAIL_SCHEDULE_TABLE,
  LOAN_DETAIL_SECTION_HEADER,
  LOAN_DETAIL_SECTION_HEADING,
} from "@/components/loan-detail-layout";
import { LoanInstallmentsRowsSkeleton } from "@/components/loan-detail-skeleton";
import { LoanStatementTable, LoanStatementTableRow } from "@/components/loans-home-table";
import { cn } from "@/lib/cn";
import { MoneyPickerCheck } from "@/components/money-filter-chrome";
import { moneyCompactChipCls } from "@/lib/money-quick-pick-chip-cls";
import { formatCompactMinor, formatMinor } from "@/lib/format-money";
import { useFormatDate } from "@/lib/format-date";
import { loanInstallmentsFilterToStatus } from "@/lib/loans-installment-filter-map";
import {
  loansInstallmentsQueryOptions,
  type LoanDetail,
  type LoansInstallmentListItem,
} from "@/lib/loans-query-options";

type Filter = (typeof LOAN_DETAIL_SCHEDULE_FILTERS)[number]["value"];

const PAGE_SIZE = 50;

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function isOverdue(row: Pick<LoansInstallmentListItem, "status" | "dueDate">): boolean {
  return row.status === "pending" && row.dueDate < todayIso();
}

function statusLabel(row: Pick<LoansInstallmentListItem, "status" | "dueDate">): string {
  if (row.status === "paid") return "Paid";
  if (row.status === "skipped") return "Skipped";
  if (isOverdue(row)) return "Overdue";
  return "Pending";
}

function emptyCopy(filter: Filter): { title: string; description: string } {
  if (filter === "paid") {
    return {
      title: "No paid installments yet",
      description: "Payments you record will show up here.",
    };
  }
  if (filter === "upcoming") {
    return {
      title: "No upcoming payments",
      description: "This loan may already be paid off.",
    };
  }
  return {
    title: "No installments on this loan",
    description: "The payment schedule is empty.",
  };
}

export function LoanInstallmentsTable({
  loan,
  nextPendingId,
}: {
  loan: Pick<LoanDetail, "id" | "currency">;
  nextPendingId: string | null;
}) {
  const { formatDate } = useFormatDate();
  const [filter, setFilter] = useState<Filter>("upcoming");
  const pageKey = `${loan.id}:${filter}`;
  const [pageState, setPageState] = useState({
    key: pageKey,
    cursor: null as string | null,
  });
  if (pageState.key !== pageKey) {
    setPageState({ key: pageKey, cursor: null });
  }

  const status = loanInstallmentsFilterToStatus(filter);
  const listQuery = useQuery({
    ...loansInstallmentsQueryOptions({
      loanId: loan.id,
      status,
      limit: PAGE_SIZE,
      cursor: pageState.cursor ?? undefined,
    }),
  });

  const rows = listQuery.data?.items;
  const nextCursor = rows?.length === PAGE_SIZE ? listQuery.data?.nextCursor : null;

  /** Multi-year views must keep the year — omitYearIfCurrent hides e.g. 2026 next to 2025/2027. */
  const multiYearView = useMemo(() => {
    const years = new Set(rows?.map((row) => row.dueDate.slice(0, 4)));
    return years.size > 1;
  }, [rows]);

  function formatDueDate(dueDate: string): string {
    return formatDate(
      dueDate,
      multiYearView ? undefined : { omitYearIfCurrent: true },
    );
  }

  function onFilterChange(next: Filter) {
    setFilter(next);
  }

  function onNextPage() {
    if (!nextCursor) return;
    setPageState({ key: pageKey, cursor: nextCursor });
  }

  const empty = emptyCopy(filter);
  const showLoading = listQuery.isPending;

  function renderRow(row: LoansInstallmentListItem) {
    return (
      <LoanStatementTableRow
        key={row.scheduleInstallmentId}
        columns={LOAN_DETAIL_SCHEDULE_COLUMNS}
        current={row.scheduleInstallmentId === nextPendingId}
        cells={[
          row.installmentNumber,
          <time key="due" dateTime={row.dueDate} className="text-sm text-muted">
            {formatDueDate(row.dueDate)}
          </time>,
          <span key="payment" title={formatMinor(row.paymentMinor, loan.currency)}>
            {formatCompactMinor(row.paymentMinor, loan.currency)}
          </span>,
          <span key="interest" title={formatMinor(row.interestMinor, loan.currency)}>
            {formatCompactMinor(row.interestMinor, loan.currency)}
          </span>,
          <span key="principal" title={formatMinor(row.principalMinor, loan.currency)}>
            {formatCompactMinor(row.principalMinor, loan.currency)}
          </span>,
          <span key="balance" title={formatMinor(row.balanceAfterMinor, loan.currency)}>
            {formatCompactMinor(row.balanceAfterMinor, loan.currency)}
          </span>,
          <span key="status" className="text-sm text-muted">
            {statusLabel(row)}
            {row.paidWithoutTransaction && row.status === "paid" ? (
              <> · <span>No ledger entry</span></>
            ) : null}
          </span>,
        ]}
      />
    );
  }

  return (
    <section
      aria-labelledby="loan-installments-heading"
      className={LOAN_DETAIL_SCHEDULE_SECTION}
    >
      <div className={LOAN_DETAIL_SECTION_HEADER}>
        <h2 id="loan-installments-heading" className={LOAN_DETAIL_SECTION_HEADING}>
          Payment schedule
        </h2>
        <div
          className={LOAN_DETAIL_SCHEDULE_FILTER_GROUP}
          role="radiogroup"
          aria-label="Filter installments"
        >
          {LOAN_DETAIL_SCHEDULE_FILTERS.map(({ value, label }) => {
            const active = filter === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                onClick={() => onFilterChange(value)}
                className={cn(moneyCompactChipCls(active), "gap-2")}
                aria-checked={active}
              >
                <MoneyPickerCheck selected={active} compact />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {showLoading ? (
        <LoanInstallmentsRowsSkeleton />
      ) : !rows?.length ? (
        <AnalyticsEmptyState
          icon="loan"
          title={empty.title}
          description={empty.description}
          minHeightClass="min-h-[220px]"
        />
      ) : (
        <>
          <LoanStatementTable {...LOAN_DETAIL_SCHEDULE_TABLE}>
            {rows.map(renderRow)}
          </LoanStatementTable>
          {nextCursor ? (
            <div className="mt-3">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onNextPage}
                disabled={listQuery.isFetching}
              >
                Next
              </Button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

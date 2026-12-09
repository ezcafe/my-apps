import {
  STATEMENT_SUMMARY_AMOUNT,
  STATEMENT_SUMMARY_FRAME,
  STATEMENT_SUMMARY_STACK,
} from "@/components/feature-statement-summary";
import {
  LOAN_DETAIL_PAYMENT_COPY,
  LOAN_DETAIL_PAYMENT_ROW,
  LOAN_DETAIL_PAYOFF_CHART,
  LOAN_DETAIL_PAYOFF_SECTION,
  LOAN_DETAIL_SCHEDULE_COLUMNS,
  LOAN_DETAIL_SCHEDULE_FILTER_GROUP,
  LOAN_DETAIL_SCHEDULE_FILTERS,
  LOAN_DETAIL_SCHEDULE_SECTION,
  LOAN_DETAIL_SCHEDULE_TABLE,
  LOAN_DETAIL_SECTION_HEADER,
  LOAN_DETAIL_SECTION_HEADING,
  LoanDetailLayout,
} from "@/components/loan-detail-layout";
import { Skeleton } from "@/components/ui/skeleton";
import { LoanStatementTable, LoanStatementTableRow } from "@/components/loans-home-table";
import { cn } from "@/lib/cn";
import { moneyCompactChipCls } from "@/lib/money-quick-pick-chip-cls";

const LEGEND_GRID_COMPACT_SKELETON =
  "grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto] gap-2 md:grid-rows-1 md:[grid-template-columns:minmax(0,5.5rem)_minmax(0,1fr)] md:gap-3";

function LoanDetailStatsSkeleton() {
  return (
    <div className={STATEMENT_SUMMARY_FRAME} aria-hidden>
      <div className="min-w-0">
        <Skeleton className="h-5 w-32 rounded-[var(--radius-sm)]" />
        <div className={STATEMENT_SUMMARY_AMOUNT}>
          <Skeleton className="block h-[1em] w-[min(9ch,100%)] rounded-[var(--radius-sm)]" />
        </div>
      </div>
      <div className={STATEMENT_SUMMARY_STACK}>
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-5 w-52 max-w-full rounded-[var(--radius-sm)]" />
        ))}
      </div>
      <Skeleton className="h-5 w-72 max-w-full rounded-[var(--radius-sm)]" />
    </div>
  );
}

function LoanDetailNextPaymentSkeleton() {
  return (
    <div className={LOAN_DETAIL_PAYMENT_ROW} aria-hidden>
      <div className={LOAN_DETAIL_PAYMENT_COPY}>
        <Skeleton className="h-5 w-80 max-w-full rounded-[var(--radius-sm)]" />
      </div>
      <div className="flex max-w-full flex-wrap items-center gap-2">
        <Skeleton className="h-12 w-52 max-w-full rounded-[var(--radius-md)]" />
        <Skeleton className="size-10 rounded-[var(--radius-sm)]" />
      </div>
    </div>
  );
}

export function LoanDetailChartAreaSkeleton() {
  return (
    <div className={LEGEND_GRID_COMPACT_SKELETON} aria-hidden>
      <Skeleton className="order-2 h-12 w-full rounded-[var(--radius-sm)] md:order-1 md:h-full md:min-h-0" />
      <Skeleton className="order-1 h-full min-h-0 w-full rounded-[var(--radius-sm)] md:order-2" />
    </div>
  );
}

function LoanDetailChartSkeleton() {
  return (
    <div className={LOAN_DETAIL_PAYOFF_SECTION} aria-hidden>
      <div className={LOAN_DETAIL_SECTION_HEADING}>
        <Skeleton className="h-6 w-40 rounded-[var(--radius-sm)]" />
      </div>
      <Skeleton className="mb-3 h-5 w-80 max-w-full rounded-[var(--radius-sm)]" />
      <div className={LOAN_DETAIL_PAYOFF_CHART}>
        <LoanDetailChartAreaSkeleton />
      </div>
    </div>
  );
}

function LoanDetailTableSkeleton() {
  return (
    <section className={LOAN_DETAIL_SCHEDULE_SECTION}>
      <div className={LOAN_DETAIL_SECTION_HEADER} aria-hidden>
        <div className={LOAN_DETAIL_SECTION_HEADING}>
          <Skeleton className="h-6 w-40 rounded-[var(--radius-sm)]" />
        </div>
        <div className={LOAN_DETAIL_SCHEDULE_FILTER_GROUP}>
          {LOAN_DETAIL_SCHEDULE_FILTERS.map(({ value, label }) => (
            <Skeleton
              key={value}
              className={cn(moneyCompactChipCls(false), "gap-2 border-transparent bg-transparent")}
            >
              <span className="size-3.5 shrink-0" />
              <span className="invisible">{label}</span>
            </Skeleton>
          ))}
        </div>
      </div>
      <LoanInstallmentsRowsSkeleton />
    </section>
  );
}

export function LoanInstallmentsRowsSkeleton() {
  const cell = <Skeleton className="h-4 w-full max-w-16 rounded-[var(--radius-sm)]" />;

  return (
    <div role="status" aria-busy="true" aria-label="Loading installments">
      <LoanStatementTable {...LOAN_DETAIL_SCHEDULE_TABLE} loading>
        {Array.from({ length: 6 }, (_, index) => (
          <LoanStatementTableRow
            key={index}
            columns={LOAN_DETAIL_SCHEDULE_COLUMNS}
            cells={LOAN_DETAIL_SCHEDULE_COLUMNS.map(() => cell)}
          />
        ))}
      </LoanStatementTable>
    </div>
  );
}

export function LoanDetailPageSkeleton() {
  return (
    <LoanDetailLayout
      summary={<LoanDetailStatsSkeleton />}
      payment={<LoanDetailNextPaymentSkeleton />}
      payoff={<LoanDetailChartSkeleton />}
      schedule={<LoanDetailTableSkeleton />}
      loading
    />
  );
}

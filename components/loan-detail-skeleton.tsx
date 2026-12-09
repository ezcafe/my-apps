import {
  STATEMENT_SUMMARY_AMOUNT,
  STATEMENT_SUMMARY_FRAME,
  STATEMENT_SUMMARY_SECONDARY,
} from "@/components/feature-statement-summary";
import { LOAN_STATEMENT_MOBILE_LIST, LOAN_STATEMENT_MOBILE_ROW } from "@/lib/loan-statement-layout";
import {
  CHART_CARD_HEIGHT_TALL,
  CHART_CARD_LAYOUT,
} from "@/components/analytics-chart-layout";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { cn } from "@/lib/cn";
import { MoneyQuickPickGroupSkeleton } from "@/components/money-dashboard-skeleton";

const LOAN_DETAIL_GRID_CLASS = cn(
  SHELL_FULL_SPAN,
  "grid w-full grid-cols-2 gap-y-6 md:grid-cols-6 lg:grid-cols-12",
);

const LEGEND_GRID_COMPACT_SKELETON =
  "grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto] gap-2 md:grid-rows-1 md:[grid-template-columns:minmax(0,5.5rem)_minmax(0,1fr)] md:gap-3";

function LoanDetailStatsSkeleton() {
  return (
    <div className="col-span-2 grid gap-3 md:col-span-6 lg:col-span-12 fx-fade-in">
      <Skeleton className="h-4 w-72 max-w-full rounded-[var(--radius-sm)]" />
      <div className={STATEMENT_SUMMARY_FRAME} aria-hidden>
        <div className="min-w-0">
          <Skeleton className="h-5 w-32 rounded-[var(--radius-sm)]" />
          <div className={STATEMENT_SUMMARY_AMOUNT}>
            <Skeleton className="block h-[1em] w-[min(9ch,100%)] rounded-[var(--radius-sm)]" />
          </div>
          <Skeleton className="mt-1 h-5 w-32 rounded-[var(--radius-sm)]" />
        </div>
        <div className={STATEMENT_SUMMARY_SECONDARY}>
          {[0, 1, 2].map((index) => (
            <div key={index} className="min-w-0">
              <Skeleton className="h-5 w-24 max-w-full rounded-[var(--radius-sm)]" />
              <Skeleton className="mt-1 h-6 w-16 max-w-full rounded-[var(--radius-sm)]" />
              <Skeleton className="mt-1 h-5 w-28 max-w-full rounded-[var(--radius-sm)]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function LoanDetailNextPaymentSkeleton() {
  return (
    <div className="col-span-full min-w-0 border-b border-border pb-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Skeleton className="h-6 w-36 rounded-[var(--radius-sm)]" />
          <Skeleton className="mt-2 h-4 w-52 max-w-full rounded-[var(--radius-sm)]" />
        </div>
        <Skeleton className="h-8 w-28 rounded-[var(--radius-sm)] sm:h-9" />
      </div>
      <div className="mt-4">
        <Skeleton className="h-12 w-64 max-w-full rounded-[var(--radius-md)]" />
      </div>
    </div>
  );
}

function LoanDetailChartSkeleton() {
  return (
    <div
      className={`col-span-2 w-full min-w-0 rounded-[var(--radius-md)] border border-border bg-surface p-4 md:col-span-6 lg:col-span-12 ${CHART_CARD_LAYOUT} ${CHART_CARD_HEIGHT_TALL}`}
    >
      <Skeleton className="mb-2 h-6 w-40 rounded-[var(--radius-sm)]" />
      <Skeleton className="mb-2 h-4 w-64 max-w-full rounded-[var(--radius-sm)]" />
      <div className={LEGEND_GRID_COMPACT_SKELETON}>
        <Skeleton className="order-2 h-12 w-full rounded-[var(--radius-sm)] md:order-1 md:h-full md:min-h-0" />
        <Skeleton className="order-1 h-full min-h-0 w-full rounded-[var(--radius-sm)] md:order-2" />
      </div>
    </div>
  );
}

function LoanDetailTableSkeleton() {
  return (
    <section className="@container col-span-2 w-full min-w-0 md:col-span-6 lg:col-span-12">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Skeleton className="h-6 w-40 rounded-[var(--radius-sm)]" />
          <Skeleton className="mt-2 h-4 w-56 max-w-full rounded-[var(--radius-sm)]" />
        </div>
        <MoneyQuickPickGroupSkeleton widths={["w-12", "w-20", "w-12"]} />
      </div>
      <LoanInstallmentsRowsSkeleton />
    </section>
  );
}

export function LoanInstallmentsRowsSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading installments">
      <div className="hidden @md:block">
        <Table maxHeight="min(28rem, 60dvh)">
          <TableHeader>
            <TableRow>
              {Array.from({ length: 7 }, (_, index) => (
                <TableHead key={`loan-table-head-${index}`}>
                  <Skeleton className="h-4 w-full rounded-[var(--radius-sm)]" />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 6 }, (_, rowIndex) => (
              <TableRow key={`loan-table-row-${rowIndex}`}>
                {Array.from({ length: 7 }, (_, colIndex) => (
                  <TableCell
                    key={`loan-table-row-${rowIndex}-col-${colIndex}`}
                  >
                    <Skeleton className="h-4 w-full rounded-[var(--radius-sm)]" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className={LOAN_STATEMENT_MOBILE_LIST}>
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={`loan-mobile-row-${index}`}
            className={LOAN_STATEMENT_MOBILE_ROW}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <Skeleton className="h-5 w-24 rounded-[var(--radius-sm)]" />
                  <Skeleton className="mt-1 h-4 w-12 rounded-[var(--radius-sm)]" />
                </div>
                <Skeleton className="h-4 w-16 shrink-0 rounded-[var(--radius-sm)]" />
              </div>
              <Skeleton className="mt-2 h-5 w-16 rounded-[var(--radius-sm)]" />
              <Skeleton className="mt-2 h-4 w-48 max-w-full rounded-[var(--radius-sm)]" />
              <Skeleton className="mt-1 h-4 w-40 max-w-full rounded-[var(--radius-sm)]" />
            </div>
          </div>
        ))}
      </div>
      <Skeleton className="mt-3 h-10 w-28 rounded-[var(--radius-sm)]" />
    </div>
  );
}

export function LoanDetailPageSkeleton() {
  return (
    <div
      className={LOAN_DETAIL_GRID_CLASS}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading loan"
    >
      <LoanDetailStatsSkeleton />
      <LoanDetailNextPaymentSkeleton />
      <LoanDetailTableSkeleton />
      <LoanDetailChartSkeleton />
    </div>
  );
}

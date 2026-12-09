import { FeatureStatementSummarySkeleton } from "@/components/feature-statement-summary";
import {
  MoneyLedgerPageSkeleton,
} from "@/components/money-analytics-skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SHELL_DASHBOARD_STACK, SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";

export const INVESTMENT_SNAPSHOT_GRID =
  "grid min-w-0 gap-6 grid-cols-[repeat(auto-fit,minmax(min(100%,24rem),1fr))]";

export function InvestmentSnapshotRowsSkeleton({ columns }: { columns: number }) {
  return (
    <Table aria-hidden>
      <TableHeader>
        <TableRow>
          {Array.from({ length: columns }, (_, index) => (
            <TableHead key={index} freeze={index === 0 ? "leading" : undefined}>
              <Skeleton className="h-4 w-14 rounded-[var(--radius-sm)]" />
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: 3 }, (_, row) => (
          <TableRow key={row}>
            {Array.from({ length: columns }, (_, index) => (
              <TableCell key={index} freeze={index === 0 ? "leading" : undefined}>
                <Skeleton className={cn(
                  "w-14 rounded-[var(--radius-sm)]",
                  index === columns - 1 ? "h-9" : "h-4",
                )} />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function InvestmentTableSectionSkeleton({
  titleWidthClass,
  columns,
}: {
  titleWidthClass: string;
  columns: number;
}) {
  return (
    <section className="w-full min-w-0" aria-hidden>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Skeleton
          className={cn("h-6 rounded-[var(--radius-sm)]", titleWidthClass)}
        />
      </div>
      <InvestmentSnapshotRowsSkeleton columns={columns} />
    </section>
  );
}

export function InvestmentPortfolioSnapshotSkeleton() {
  return (
    <section
      aria-label="Portfolio snapshot"
      className={INVESTMENT_SNAPSHOT_GRID}
    >
      <InvestmentTableSectionSkeleton titleWidthClass="w-24" columns={5} />
      <InvestmentTableSectionSkeleton titleWidthClass="w-36" columns={8} />
    </section>
  );
}

export function MoneyInvestmentsPageSkeleton() {
  return (
    <div
      className={cn(SHELL_FULL_SPAN, SHELL_DASHBOARD_STACK)}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading investments"
    >
      <FeatureStatementSummarySkeleton />
      <div className="min-w-0 space-y-3">
        <Skeleton className="h-7 w-20 rounded-[var(--radius-sm)]" />
        <MoneyLedgerPageSkeleton section showChart={false} />
      </div>
      <InvestmentPortfolioSnapshotSkeleton />
    </div>
  );
}

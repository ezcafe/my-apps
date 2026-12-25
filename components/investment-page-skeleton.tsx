import { MoneyStatementRowsSkeleton, MoneyStatementTotalsSkeleton } from "@/components/money-statement";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";

export const INVESTMENT_STATEMENT_LAYOUT = cn(
  SHELL_FULL_SPAN,
  "money-foldable-safe mx-auto grid w-full max-w-4xl min-w-0 gap-12 @container",
);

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

export function InvestmentStatementSummarySkeleton() {
  return (
    <div className="grid gap-2" role="status" aria-label="Loading summary" aria-busy="true">
      <div className="flex min-h-11 items-center">
        <Skeleton className="h-5 w-48 max-w-full rounded-[var(--radius-sm)]" />
      </div>
      <MoneyStatementTotalsSkeleton metricCount={3} />
    </div>
  );
}

export function MoneyInvestmentsPageSkeleton() {
  return (
    <div
      className={INVESTMENT_STATEMENT_LAYOUT}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading investments"
    >
      <InvestmentStatementSummarySkeleton />
      <div className="@container min-w-0">
        <div className="flex min-h-11 items-center">
          <Skeleton className="h-7 w-20 rounded-[var(--radius-sm)]" />
        </div>
        <MoneyStatementRowsSkeleton label="Loading transactions" />
      </div>
    </div>
  );
}

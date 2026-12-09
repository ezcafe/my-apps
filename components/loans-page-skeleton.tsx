import { FeatureStatementSummarySkeleton } from "@/components/feature-statement-summary";
import {
  LoansHomeFilters,
  LoansHomeTable,
  LoansHomeTableHeader,
  LoansHomeTableRow,
} from "@/components/loans-home-table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  StatusStripSkeleton,
} from "@/components/money-analytics-skeleton";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { cn } from "@/lib/cn";

export function LoansOverviewPageSkeleton() {
  const cell = <Skeleton className="h-4 w-full max-w-16 rounded-[var(--radius-sm)]" />;

  return (
    <div
      className={cn(SHELL_FULL_SPAN, "w-full min-w-0 space-y-6")}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading loans"
    >
      <FeatureStatementSummarySkeleton stackedMetrics />
      <StatusStripSkeleton />
      <div className="grid min-w-0" aria-hidden inert>
        <LoansHomeTableHeader>
          <LoansHomeFilters />
        </LoansHomeTableHeader>
        <LoansHomeTable>
          {[0, 1, 2].map((row) => (
            <LoansHomeTableRow key={row} cells={[cell, cell, cell, cell, cell, cell]} />
          ))}
        </LoansHomeTable>
      </div>
    </div>
  );
}

import { FeatureStatementSummarySkeleton } from "@/components/feature-statement-summary";
import { MoneyListSkeleton } from "@/components/money-feedback";
import {
  StatusStripSkeleton,
} from "@/components/money-analytics-skeleton";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { cn } from "@/lib/cn";

export function LoansOverviewPageSkeleton() {
  return (
    <div
      className={cn(SHELL_FULL_SPAN, "w-full min-w-0 space-y-4")}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading loans"
    >
      <FeatureStatementSummarySkeleton />
      <StatusStripSkeleton />
      <MoneyListSkeleton variant="loansTable" />
    </div>
  );
}

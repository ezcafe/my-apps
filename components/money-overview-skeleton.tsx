import {
  MoneyHairlineSummaryStripSkeleton,
  MoneyTransactionStreamSkeleton,
} from "@/components/money-analytics-skeleton";
import { SHELL_DASHBOARD_STACK, SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { cn } from "@/lib/cn";

/** Lightweight dashboard shell while overview data loads. */
export function MoneyOverviewSkeleton({
  className,
}: {
  className?: string;
}) {
  return (
    <div
      className={cn(SHELL_FULL_SPAN, SHELL_DASHBOARD_STACK, className)}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading overview"
    >
      <MoneyHairlineSummaryStripSkeleton />
      <MoneyTransactionStreamSkeleton />
    </div>
  );
}

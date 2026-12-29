import { MoneyTransactionStreamSkeleton } from "@/components/money-analytics-skeleton";
import { MoneyStatementTotalsSkeleton } from "@/components/money-statement";
import { Skeleton } from "@/components/ui/skeleton";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { cn } from "@/lib/cn";

export default function MoneyTabsLoading() {
  return (
    <div className={cn(SHELL_FULL_SPAN, "money-foldable-safe mx-auto grid w-full max-w-4xl gap-12 @container")} role="status" aria-label="Loading Spending">
      <div className="grid gap-2">
        <div className="flex h-11 items-center"><Skeleton className="h-4 w-40 rounded-[var(--radius-sm)]" /></div>
        <MoneyStatementTotalsSkeleton />
      </div>
      <div>
        <div className="flex h-11 items-center justify-between"><Skeleton className="h-5 w-20 rounded-[var(--radius-sm)]" /><Skeleton className="h-4 w-14 rounded-[var(--radius-sm)]" /></div>
        <MoneyTransactionStreamSkeleton compact showFilters={false} groupCount={1} />
      </div>
    </div>
  );
}

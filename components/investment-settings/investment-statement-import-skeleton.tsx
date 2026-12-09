import { FINANCE_ROW_LIST } from "@/components/finance-page-layout";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { MoneyQuickPickGroupSkeleton } from "@/components/money-dashboard-skeleton";

const PLATFORM_COUNT = 3;
const IMPORT_STEP_WIDTHS = ["w-16", "w-16", "w-24", "w-12"] as const;

/** Mirrors `InvestmentStatementImportWizard` initial step chrome for zero CLS. */
export function InvestmentStatementImportSkeleton({
  className,
}: {
  className?: string;
}) {
  return (
    <div
      className={cn(SHELL_FULL_SPAN, "w-full max-w-4xl min-w-0", className)}
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading statement import wizard"
    >
      <nav aria-hidden className="space-y-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-24 rounded-[var(--radius-sm)]" />
          <Skeleton className="h-4 w-16 rounded-[var(--radius-sm)]" />
        </div>
        <Skeleton className="h-2 w-full rounded-full" />
        <Skeleton className="h-4 w-64 max-w-full rounded-[var(--radius-sm)]" />
        <MoneyQuickPickGroupSkeleton widths={[...IMPORT_STEP_WIDTHS]} />
      </nav>

      <div className="mt-8 max-w-2xl">
        <Skeleton className="h-7 w-44 rounded-[var(--radius-sm)]" />
        <Skeleton className="mt-1 h-5 w-80 max-w-full rounded-[var(--radius-sm)]" />
        <ul
          className={cn("mt-4", FINANCE_ROW_LIST)}
          aria-hidden
        >
          {Array.from({ length: PLATFORM_COUNT }, (_, i) => (
            <li
              key={`import-platform-${i}`}
              className="flex min-w-0 items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0">
                <Skeleton className="h-5 w-24 rounded-[var(--radius-sm)]" />
                <Skeleton className="mt-1 h-5 w-64 max-w-full rounded-[var(--radius-sm)]" />
              </div>
              <Skeleton className="size-5 shrink-0 rounded-[var(--radius-sm)]" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

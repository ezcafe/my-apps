import { FINANCE_FORM_LAYOUT, FINANCE_FORM_SECTION } from "@/components/finance-page-layout";
import { MoneyQuickPickGroupSkeleton } from "@/components/money-dashboard-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";

export default function LoansImportKindLoading() {
  return (
    <div className={`${SHELL_FULL_SPAN} ${FINANCE_FORM_LAYOUT}`} role="status" aria-label="Loading loan CSV import">
      <div className="space-y-1">
        <Skeleton className="h-5 w-72 max-w-full rounded-[var(--radius-sm)]" />
        <Skeleton className="h-9 w-24 rounded-[var(--radius-sm)]" />
      </div>
      <div className="space-y-3">
        <div className="flex justify-between">
          <Skeleton className="h-5 w-24 rounded-[var(--radius-sm)]" />
          <Skeleton className="h-5 w-16 rounded-[var(--radius-sm)]" />
        </div>
        <Skeleton className="h-2 w-full rounded-full" />
        <Skeleton className="h-5 w-64 max-w-full rounded-[var(--radius-sm)]" />
        <MoneyQuickPickGroupSkeleton widths={["w-16", "w-16", "w-14"]} />
      </div>
      <div className={FINANCE_FORM_SECTION}>
        <Skeleton className="h-5 w-20 rounded-[var(--radius-sm)]" />
        <Skeleton className="h-12 w-full rounded-[var(--radius-md)]" />
      </div>
    </div>
  );
}

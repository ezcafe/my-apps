import { FINANCE_FORM_LAYOUT, FINANCE_FORM_SECTION } from "@/components/finance-page-layout";
import { MoneyFilterPickerSkeleton, MoneyQuickPickGroupSkeleton } from "@/components/money-dashboard-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";

export default function Loading() {
  return (
    <div className={`${SHELL_FULL_SPAN} ${FINANCE_FORM_LAYOUT}`} role="status" aria-label="Loading instrument form">
      <div className="space-y-2">
        <Skeleton className="h-5 w-16 rounded-[var(--radius-sm)]" />
        <Skeleton className="h-14 w-full rounded-[var(--radius-md)]" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-5 w-10 rounded-[var(--radius-sm)]" />
        <MoneyQuickPickGroupSkeleton widths={["w-16", "w-16", "w-20", "w-16"]} />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-5 w-24 rounded-[var(--radius-sm)]" />
        <Skeleton className="h-12 w-full rounded-[var(--radius-md)]" />
        <Skeleton className="h-5 w-72 max-w-full rounded-[var(--radius-sm)]" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-5 w-20 rounded-[var(--radius-sm)]" />
        <MoneyQuickPickGroupSkeleton widths={["w-12", "w-12", "w-12", "w-12"]} />
      </div>
      <div className={FINANCE_FORM_SECTION}>
        <Skeleton className="h-7 w-32 rounded-[var(--radius-sm)]" />
        <MoneyFilterPickerSkeleton legend="Account" required />
        <MoneyFilterPickerSkeleton legend="Profit category" required />
        <MoneyFilterPickerSkeleton legend="Loss category" required />
      </div>
      <div className={FINANCE_FORM_SECTION}>
        <Skeleton className="h-5 w-28 rounded-[var(--radius-sm)]" />
      </div>
      <Skeleton className="h-11 w-36 rounded-[var(--radius-md)]" />
    </div>
  );
}

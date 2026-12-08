import { MoneyWidgetFiltersButtonSkeleton } from "@/components/money-analytics-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { MONEY_CONTENT_PAGE } from "@/lib/money-content-layout";
import { cn } from "@/lib/cn";

export default function MoneySettingsLoading() {
  return <div className={cn(MONEY_CONTENT_PAGE, "grid gap-6")} role="status" aria-label="Loading Money settings">
    <MoneyWidgetFiltersButtonSkeleton />
    {[4, 3, 3, 2].map((rows, section) => (
      <div key={section} className="border-t border-border">
        <div className="border-b border-border px-4 py-2"><Skeleton className="h-5 w-36 rounded-[var(--radius-sm)]" /></div>
        {Array.from({ length: rows }, (_, row) => <div key={row} className="flex min-h-11 items-center border-b border-border px-4">
          <Skeleton className="h-4 w-28 rounded-[var(--radius-sm)]" />
        </div>)}
      </div>
    ))}
  </div>;
}

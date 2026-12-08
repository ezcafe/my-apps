import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";

export default function MoneyEntryLoading() {
  return <div className={cn(SHELL_FULL_SPAN, "money-foldable-safe mx-auto grid w-full max-w-4xl gap-6 @container")} role="status" aria-label="Loading entry">
    <div className="grid gap-2">
      <Skeleton className="h-5 w-20 rounded-[var(--radius-sm)]" />
      <Skeleton className="h-[clamp(2.625rem,10cqi,6rem)] w-32 rounded-[var(--radius-sm)]" />
    </div>
    <div className="grid gap-2">
      <Skeleton className="h-5 w-24 rounded-[var(--radius-sm)]" />
      <Skeleton className="h-11 rounded-[var(--radius-md)]" />
    </div>
    <div className="grid gap-4 border-t border-border pt-4">
      <div className="flex flex-wrap gap-2">
        {[0, 1, 2, 3, 4].map((slot) => <Skeleton key={slot} className="h-11 w-20 rounded-[var(--radius-sm)]" />)}
      </div>
      <Skeleton className="h-11 rounded-[var(--radius-md)]" />
    </div>
  </div>;
}

import { MONEY_RECORD_HEADER, MONEY_RECORD_ROW, MONEY_RECORD_SURFACE } from "@/lib/money-record-styles";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { MONEY_CONTENT_PAGE } from "@/lib/money-content-layout";
import { MoneyQuickPickGroupSkeleton } from "@/components/money-dashboard-skeleton";

const IMPORT_KIND_COUNT = 8;
const IMPORT_STEP_WIDTHS = ["w-24", "w-16", "w-12", "w-16"] as const;

/** Mirrors `MoneyCsvImportWizard` type-step chrome while the chunk loads. */
export function MoneyCsvImportWizardSkeleton({
  className,
}: {
  className?: string;
}) {
  return (
    <div
      className={cn(MONEY_CONTENT_PAGE, className)}
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading import wizard"
    >
      <nav aria-hidden className="space-y-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-24 rounded-[var(--radius-sm)]" />
          <Skeleton className="h-4 w-20 rounded-[var(--radius-sm)]" />
        </div>
        <Skeleton className="h-2 w-full rounded-full" />
        <Skeleton className="h-5 w-72 max-w-full rounded-[var(--radius-sm)]" />
        <MoneyQuickPickGroupSkeleton widths={[...IMPORT_STEP_WIDTHS]} />
      </nav>

      <div className="mt-8">
        <div className={MONEY_RECORD_HEADER}><Skeleton className="h-5 w-40 rounded-[var(--radius-sm)]" /></div>
        <Skeleton className="mt-1 h-5 w-72 max-w-full rounded-[var(--radius-sm)]" />
        <ul
          className={cn(MONEY_RECORD_SURFACE, "mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-px bg-border")}
          aria-hidden
        >
          {Array.from({ length: IMPORT_KIND_COUNT }, (_, i) => (
            <li
              key={`import-kind-${i}`}
              className={cn(MONEY_RECORD_ROW, "flex min-w-0 items-center gap-x-3 bg-surface")}
            >
              <Skeleton className="h-5 w-28 flex-1 rounded-[var(--radius-sm)]" />
              <Skeleton className="size-5 shrink-0 rounded-[var(--radius-sm)]" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

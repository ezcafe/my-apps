import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { MoneyQuickPickGroupSkeleton } from "@/components/money-dashboard-skeleton";
import { StatusStripSkeleton } from "@/components/money-analytics-skeleton";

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
      className={cn(SHELL_FULL_SPAN, "@container money-foldable-safe mx-auto w-full max-w-3xl min-w-0 p-[clamp(0.75rem,2.5cqi,1.25rem)]", className)}
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading import wizard"
    >
      <nav aria-hidden className="space-y-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-24 rounded-[var(--radius-sm)]" />
          <Skeleton className="h-4 w-20 rounded-[var(--radius-sm)]" />
        </div>
        <Skeleton className="h-2 w-full rounded-[var(--radius-sm)]" />
        <MoneyQuickPickGroupSkeleton widths={[...IMPORT_STEP_WIDTHS]} />
      </nav>

      <StatusStripSkeleton className="mt-4" />
      <Skeleton className="mt-2 h-4 w-64 max-w-full rounded-[var(--radius-sm)]" />

      <div className="mt-6">
        <Skeleton className="h-4 w-40 rounded-[var(--radius-sm)]" />
        <Skeleton className="mt-2 h-4 w-72 max-w-full rounded-[var(--radius-sm)]" />
        <ul
          className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-px overflow-hidden rounded-[var(--radius-md)] border border-border bg-border"
          aria-hidden
        >
          {Array.from({ length: IMPORT_KIND_COUNT }, (_, i) => (
            <li
              key={`import-kind-${i}`}
              className="flex min-w-0 items-center gap-x-3 bg-surface px-4 py-5"
            >
              <Skeleton className="h-4 w-28 flex-1 rounded-[var(--radius-sm)]" />
              <Skeleton className="size-5 shrink-0 rounded-[var(--radius-sm)]" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

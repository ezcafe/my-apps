import { InvestmentSnapshotRowsSkeleton } from "@/components/investment-page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export const INSTRUMENT_MOBILE_LIST = "divide-y divide-border border-y border-border @md:hidden";
export const INSTRUMENT_MOBILE_ROW = "min-w-0 py-4";
export const INSTRUMENT_TOOLBAR = "flex flex-wrap items-center justify-between gap-2";

export function InvestmentInstrumentsSkeleton() {
  return (
    <div className="@container space-y-4" role="status" aria-label="Loading instruments">
      <div className={INSTRUMENT_TOOLBAR}>
        <Skeleton className="h-9 w-40 rounded-[var(--radius-sm)]" />
        <Skeleton className="h-11 w-32 rounded-[var(--radius-sm)]" />
      </div>
      <div className="hidden @md:block">
        <InvestmentSnapshotRowsSkeleton columns={6} />
      </div>
      <ul className={INSTRUMENT_MOBILE_LIST} aria-hidden>
        {[0, 1, 2].map((index) => (
          <li key={index} className={INSTRUMENT_MOBILE_ROW}>
            <div className="flex justify-between gap-2">
              <Skeleton className="h-5 w-24 rounded-[var(--radius-sm)]" />
              <Skeleton className="h-5 w-16 rounded-[var(--radius-sm)]" />
            </div>
            <div className="mt-3 space-y-1.5">
              {[0, 1, 2].map((field) => (
                <div key={field} className="flex justify-between gap-2">
                  <Skeleton className="h-5 w-24 rounded-[var(--radius-sm)]" />
                  <Skeleton className="h-5 w-16 rounded-[var(--radius-sm)]" />
                </div>
              ))}
            </div>
            <Skeleton className="mt-3 h-9 w-20 rounded-[var(--radius-sm)]" />
          </li>
        ))}
      </ul>
    </div>
  );
}

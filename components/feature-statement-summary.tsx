import { Skeleton } from "@/components/ui/skeleton";

export const STATEMENT_SUMMARY_FRAME = "@container grid min-w-0 gap-4 border-b border-border pb-4";
export const STATEMENT_SUMMARY_AMOUNT = "mt-1 min-w-0 break-words text-[clamp(2.625rem,9cqi,5rem)] leading-none font-light tracking-[-0.065em]";
export const STATEMENT_SUMMARY_SECONDARY =
  "grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-x-6 gap-y-3";
export const STATEMENT_SUMMARY_STACK = "text-sm";

export function FeatureStatementSummarySkeleton({
  showCaption = false,
  stackedMetrics = false,
}: { showCaption?: boolean; stackedMetrics?: boolean }) {
  return (
    <div className="grid gap-3" role="status" aria-label="Loading summary" aria-busy="true">
      {showCaption ? <Skeleton className="h-5 w-36 rounded-[var(--radius-sm)]" /> : null}
      <div className={STATEMENT_SUMMARY_FRAME} aria-hidden>
        <div>
          <Skeleton className="h-5 w-20 rounded-[var(--radius-sm)]" />
          <div className={STATEMENT_SUMMARY_AMOUNT}>
            <Skeleton className="block h-[1em] w-[min(7ch,100%)] rounded-[var(--radius-sm)]" />
          </div>
        </div>
        {stackedMetrics ? (
          <div className={STATEMENT_SUMMARY_STACK}>
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-5 w-28 max-w-full rounded-[var(--radius-sm)]" />
            ))}
          </div>
        ) : (
          <div className={STATEMENT_SUMMARY_SECONDARY}>
            {[0, 1, 2].map((index) => (
              <div key={index} className="min-w-0">
                <Skeleton className="h-5 w-20 max-w-full rounded-[var(--radius-sm)]" />
                <Skeleton className="mt-1 h-6 w-14 rounded-[var(--radius-sm)]" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

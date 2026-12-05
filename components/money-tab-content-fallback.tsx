import { Skeleton } from "@/components/ui/skeleton";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { cn } from "@/lib/cn";

/** Placeholder while a money tab panel chunk loads (`next/dynamic`). */
export function MoneyTabContentFallback() {
  return (
    <div
      className={cn(SHELL_FULL_SPAN, "@container money-foldable-safe mx-auto w-full max-w-3xl space-y-6 p-[clamp(0.75rem,2.5cqi,1.25rem)]")}
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading settings content"
    >
      <Skeleton className="h-10 w-full rounded-[var(--radius-md)]" />
      <div className="divide-y divide-border">
        <section className="space-y-4 py-6 first:pt-0">
          <div className="space-y-1.5 border-b border-border/70 pb-3">
            <Skeleton className="h-7 w-52 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-4 w-96 max-w-full rounded-[var(--radius-sm)]" />
          </div>
          <ul
            className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-px overflow-hidden rounded-[var(--radius-md)] border border-border bg-border"
            aria-hidden
          >
            {Array.from({ length: 8 }, (_, i) => (
              <li
                key={`settings-link-${i}`}
                className="flex min-w-0 items-center gap-x-3 bg-surface px-4 py-4"
              >
                <Skeleton className="h-4 w-28 flex-1 rounded-[var(--radius-sm)]" />
                <Skeleton className="size-5 shrink-0 rounded-[var(--radius-sm)]" />
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4 py-6 last:pb-0">
          <div className="space-y-1.5 border-b border-border/70 pb-3">
            <Skeleton className="h-7 w-40 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-4 w-80 max-w-full rounded-[var(--radius-sm)]" />
          </div>
          <div className="divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={`settings-check-${i}`} className="flex items-center gap-3 px-3 py-2.5">
                <Skeleton className="size-4 shrink-0 rounded-[var(--radius-sm)]" />
                <Skeleton className="h-4 w-28 rounded-[var(--radius-sm)]" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

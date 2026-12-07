import { Skeleton } from "@/components/ui/skeleton";
import { CoreShellPage } from "@/components/core-shell-page";

export default function SettingsLoading() {
  return (
    <CoreShellPage>
      <div className="mx-auto w-full max-w-3xl space-y-6" aria-busy aria-label="Loading settings">
        <Skeleton className="h-10 w-full rounded-[var(--radius-md)]" />
        <div className="divide-y divide-border">
          {[0, 1, 2].map((i) => (
            <section key={i} className="space-y-4 py-6 first:pt-0 last:pb-0">
              <div className="space-y-1.5 border-b border-border/70 pb-3">
                <Skeleton className="h-7 w-40 rounded-[var(--radius-sm)]" />
                <Skeleton className="h-4 w-64 max-w-full rounded-[var(--radius-sm)]" />
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Skeleton className="h-9 w-24 rounded-[var(--radius-sm)]" />
                <Skeleton className="h-9 w-20 rounded-[var(--radius-sm)]" />
                <Skeleton className="h-9 w-20 rounded-[var(--radius-sm)]" />
              </div>
            </section>
          ))}
        </div>
      </div>
    </CoreShellPage>
  );
}

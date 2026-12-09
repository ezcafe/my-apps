import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";

export const FINANCE_FORM_LAYOUT = "w-full max-w-2xl min-w-0 space-y-6";
export const FINANCE_SETTINGS_LAYOUT = `${SHELL_FULL_SPAN} @container w-full max-w-3xl min-w-0 space-y-8`;
export const FINANCE_ROW_LIST = "divide-y divide-border border-y border-border";
export const FINANCE_ROW = "flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3";
export const FINANCE_ACTION = "inline-flex min-h-11 items-center text-sm font-medium text-accent underline-offset-4 hover:underline";
export const FINANCE_FORM_SECTION = "min-w-0 space-y-4 border-t border-border pt-4";

export function FinanceSettings({ children }: { children: ReactNode }) {
  return <div className={FINANCE_SETTINGS_LAYOUT}>{children}</div>;
}

export function FinanceSettingsSkeleton({ label, rows }: { label: string; rows: number[] }) {
  return (
    <div className={FINANCE_SETTINGS_LAYOUT} role="status" aria-label={label}>
      {rows.map((count, section) => (
        <div key={section} className="space-y-4" aria-hidden>
          <div className="space-y-1 border-b border-border/70 pb-3">
            <Skeleton className="h-7 w-48 max-w-full rounded-[var(--radius-sm)]" />
            <Skeleton className="h-5 w-72 max-w-full rounded-[var(--radius-sm)]" />
          </div>
          <div className={FINANCE_ROW_LIST}>
            {Array.from({ length: count }, (_, row) => (
              <div key={row} className={FINANCE_ROW}>
                <Skeleton className="h-5 w-32 max-w-full rounded-[var(--radius-sm)]" />
                <Skeleton className="h-11 w-24 max-w-full rounded-[var(--radius-sm)]" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

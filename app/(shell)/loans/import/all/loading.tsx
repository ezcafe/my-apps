import { FINANCE_FORM_LAYOUT, FINANCE_FORM_SECTION } from "@/components/finance-page-layout";
import { Skeleton } from "@/components/ui/skeleton";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";

export default function Loading() {
  return (
    <div className={`${SHELL_FULL_SPAN} ${FINANCE_FORM_LAYOUT}`} role="status" aria-label="Loading loan archive import">
      <div className="space-y-2">
        <Skeleton className="h-5 w-80 max-w-full rounded-[var(--radius-sm)]" />
        <Skeleton className="h-5 w-56 max-w-full rounded-[var(--radius-sm)]" />
      </div>
      <div className={FINANCE_FORM_SECTION}>
        <Skeleton className="h-5 w-20 rounded-[var(--radius-sm)]" />
        <Skeleton className="h-12 w-full rounded-[var(--radius-md)]" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-11 w-24 rounded-[var(--radius-md)]" />
        <Skeleton className="h-11 w-36 rounded-[var(--radius-md)]" />
      </div>
    </div>
  );
}

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";

export const TAB_LIST_LAYOUT = "flex min-w-0 flex-wrap gap-1 border-b border-border";
export const TAB_CONTROL_LAYOUT = "-mb-px inline-flex min-h-11 min-w-0 max-w-full items-center border-b-2 px-3 py-2 text-start text-sm font-medium";

export function TabListSkeleton({
  labels,
  className,
}: {
  labels: readonly string[];
  className?: string;
}) {
  return (
    <div className={cn(TAB_LIST_LAYOUT, className)} aria-hidden>
      {labels.map((label) => (
        <div key={label} className={cn(TAB_CONTROL_LAYOUT, "border-transparent")}>
          <Skeleton className="rounded-[var(--radius-sm)] text-transparent">
            {label}
          </Skeleton>
        </div>
      ))}
    </div>
  );
}

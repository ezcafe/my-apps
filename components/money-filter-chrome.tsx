import { IconSwap } from "@/components/ui/icon-swap";
import { cn } from "@/lib/cn";
import { moneyCompactChipCls } from "@/lib/money-quick-pick-chip-cls";

export const moneyFilterTrayCls =
  "overflow-clip rounded-[var(--radius-md)] border border-border bg-background/60 fx-fade-in";
export const moneyFilterTrayHeaderCls =
  "flex items-center justify-between gap-2 border-b border-border bg-surface/95 px-3 py-2 text-sm font-medium";
export const moneyFilterTrayDoneCls =
  "fx-press text-sm font-medium text-muted transition-colors hover:text-foreground";

export function moneyFilterPillCls(active: boolean) {
  return cn(moneyCompactChipCls(active), "max-w-[14rem] shrink-0");
}

export function MoneyPickerCheck({ selected, compact = false }: { selected: boolean; compact?: boolean }) {
  const size = compact ? "size-3.5" : "size-4";
  return (
    <IconSwap
      active={selected}
      activeIcon={
        <svg aria-hidden className={size} viewBox="0 0 16 16" fill="none">
          <path d="m3.5 8 3 3 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      }
      inactiveIcon={<span className={cn("block", size)} />}
    />
  );
}

export function MoneyFilterChevron({
  className,
  open,
}: {
  className?: string;
  open?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden
      className={cn(
        "size-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none",
        open && "rotate-180",
        className,
      )}
    >
      <path
        fillRule="evenodd"
        d="M5.22 7.22a.75.75 0 0 1 1.06 0L10 10.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 8.28a.75.75 0 0 1 0-1.06Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

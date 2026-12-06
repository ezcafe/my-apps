import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";

export const MONEY_FILTER_TRIGGER_LAYOUT =
  "min-h-11 w-fit max-w-full shrink-0 justify-between px-3 py-2";

export function MoneyWidgetFiltersButton({
  expanded,
  onToggle,
  count = 0,
}: {
  expanded: boolean;
  onToggle: () => void;
  count?: number;
}) {
  return (
    <Button
      type="button"
      variant="secondary"
      aria-expanded={expanded}
      onClick={onToggle}
      className={MONEY_FILTER_TRIGGER_LAYOUT}
    >
      <span>Filters &amp; actions</span>
      <span className="inline-flex shrink-0 items-center gap-1">
        {count > 0 ? (
          <span className="rounded-[var(--radius-sm)] bg-accent/15 px-1.5 py-0.5 text-sm font-medium text-foreground">{count}</span>
        ) : null}
        <svg
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0 text-muted transition-transform duration-200 motion-reduce:transition-none",
            expanded && "rotate-180",
          )}
        >
          <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </Button>
  );
}

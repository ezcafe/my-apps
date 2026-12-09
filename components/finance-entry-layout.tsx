import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { moneyCompactChipCls } from "@/lib/money-quick-pick-chip-cls";
import { MoneyFilterChevron, moneyFilterPillCls, moneyFilterTrayCls } from "@/components/money-filter-chrome";
import { Skeleton } from "@/components/ui/skeleton";

export const FINANCE_ENTRY_LAYOUT =
  "money-foldable-safe @container mx-auto grid w-full min-w-0 max-w-4xl grid-cols-1 gap-6";
export const FINANCE_ENTRY_PICKER_ROW = "flex min-w-0 flex-wrap items-start gap-2";
export const FINANCE_ENTRY_PICKERS = `${FINANCE_ENTRY_PICKER_ROW} border-t border-border pt-4`;
export const FINANCE_ENTRY_MORE_PANEL = cn(moneyFilterTrayCls, "grid gap-4 p-3");

export function FinanceEntryPanelButton({
  open,
  panelId,
  more,
  children,
  ...button
}: ComponentProps<"button"> & { open: boolean; panelId: string; more?: boolean }) {
  return (
    <button
      {...button}
      type="button"
      aria-expanded={open}
      aria-controls={open ? panelId : undefined}
      className={more ? moneyFilterPillCls(open) : moneyCompactChipCls(open)}
    >
      {children}
      {more && <MoneyFilterChevron open={open} className="text-muted" />}
    </button>
  );
}

export function FinanceEntryAmount({
  label, currency, ...input
}: ComponentProps<"input"> & { label: string; currency: string | null }) {
  return (
    <label className="grid gap-2 text-sm text-muted">
      <span>{label}</span>
      <span className="flex min-w-0 flex-wrap items-baseline gap-3">
        <input
          placeholder="0"
          {...input}
          className="w-[min(10ch,100%)] bg-transparent text-[clamp(2.625rem,10cqi,6rem)] font-light leading-none tracking-tight text-foreground"
        />
        {currency ? <span aria-hidden>{currency}</span> : null}
      </span>
    </label>
  );
}

export function FinanceEntryAmountSkeleton() {
  return (
    <div className="grid gap-2">
      <Skeleton className="h-5 w-20 rounded-[var(--radius-sm)]" />
      <Skeleton className="h-[clamp(2.625rem,10cqi,6rem)] w-32 rounded-[var(--radius-sm)]" />
    </div>
  );
}

export function FinanceEntryNumber({
  label, suffix, ...input
}: ComponentProps<"input"> & { label: string; suffix?: string }) {
  return (
    <label className={cn(moneyCompactChipCls(false), "w-fit min-w-0 focus-within:outline focus-within:outline-ring")}>
      <span className="whitespace-nowrap text-muted">{label}</span>
      <input
        placeholder="0"
        {...input}
        className="w-14 min-w-0 bg-transparent text-foreground focus:outline-none"
      />
      {suffix && <span aria-hidden>{suffix}</span>}
    </label>
  );
}

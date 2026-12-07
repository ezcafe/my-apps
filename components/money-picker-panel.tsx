import type { ButtonHTMLAttributes, HTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { moneyCompactChipCls, moneyQuickPickChipCls } from "@/lib/money-quick-pick-chip-cls";

export function MoneyPickerPanel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("min-w-0 rounded-[var(--radius-sm)] border border-border bg-muted-surface p-3 text-sm", className)}
      {...props}
    />
  );
}

export function MoneyPickerOption({
  selected,
  compact,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected: boolean; compact?: boolean }) {
  return (
    <button type="button" className={cn(compact ? moneyCompactChipCls(selected) : moneyQuickPickChipCls(selected), className)} {...props} />
  );
}

export function MoneyPickerLabel({
  label,
  description,
  stacked = false,
}: {
  label: string;
  description?: string;
  stacked?: boolean;
}) {
  return (
    <span className="min-w-0 break-words leading-5">
      <span className="text-inherit">{label}</span>
      {description ? (
        <span className={cn("text-[0.875em] font-normal text-muted", stacked && "block")}>
          {stacked ? description : ` · ${description}`}
        </span>
      ) : null}
    </span>
  );
}

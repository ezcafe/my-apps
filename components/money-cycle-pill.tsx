import { cn } from "@/lib/cn";
import { moneyCompactChipCls } from "@/lib/money-quick-pick-chip-cls";

export function MoneyCyclePill({
  label,
  value,
  onClick,
  className,
}: {
  label: string;
  value: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(moneyCompactChipCls(false), className)}
      aria-label={`${label}: ${value}`}
    >
      <span className="capitalize">{value}</span>
    </button>
  );
}

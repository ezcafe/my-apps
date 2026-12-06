"use client";

import { MoneyInlineChips } from "@/components/money-inline-chips";
import type { UsageRankedItem } from "@/lib/money-usage-quick-pick";

export function MoneyChipSelect({
  id,
  "aria-label": ariaLabel,
  className,
  items,
  value,
  onSelect,
  disabled,
  required,
  topThree,
}: {
  id?: string;
  "aria-label": string;
  className?: string;
  items: readonly (UsageRankedItem & { disabled?: boolean })[];
  value: string;
  onSelect: (id: string) => void;
  disabled?: boolean;
  required?: boolean;
  topThree?: boolean;
}) {
  return (
    <div id={id} className="min-w-0">
      <MoneyInlineChips
        className={className}
        ariaLabel={ariaLabel}
        items={items}
        selectedIds={[value]}
        onSelect={(choice) => {
          if (choice !== value) onSelect(choice);
        }}
        disabled={disabled}
        required={required}
        topThree={topThree}
      />
    </div>
  );
}

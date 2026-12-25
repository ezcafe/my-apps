"use client";

import {
  MoneyNLInputBar,
  type MoneyNLInputBarProps,
} from "@/components/money-nl-input-bar";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { formatMoneyEntryAmount } from "@/lib/money-entry-amount";
import { moneyCompactChipCls } from "@/lib/money-quick-pick-chip-cls";
import { appendVndAmountSuffix, type VndAmountSuffix } from "@/lib/vnd-amount-suffix";

const VND_SHORTCUTS: ReadonlyArray<{
  label: string;
  suffix: VndAmountSuffix;
  title: string;
}> = [
  { label: "000", suffix: "000", title: "Add 000" },
  { label: "000.000", suffix: "000000", title: "Add 000.000" },
];

export type MoneyQuickEntryFieldsProps = Omit<
  MoneyNLInputBarProps,
  "statementEntry" | "hideInput" | "pickerAppearance" | "alwaysSearchAccounts"
> & {
  description: string;
  onChangeDescription: (next: string) => void;
  descriptionPlaceholder?: string;
};

export function MoneyQuickEntryFields({
  amountMajor,
  onChangeAmount,
  currency,
  description,
  onChangeDescription,
  descriptionPlaceholder = "Lunch",
  ...barProps
}: MoneyQuickEntryFieldsProps) {
  const isVnd = currency.toUpperCase() === "VND";
  const vndDisabled = appendVndAmountSuffix(amountMajor, "000") === "";

  return (
    <>
      <label className="grid gap-2 text-sm text-muted">
        Amount
        <span className="flex flex-wrap items-baseline gap-3">
          <input
            className="w-[min(10ch,100%)] bg-transparent text-[clamp(2.625rem,10cqi,6rem)] font-light leading-none tracking-tight text-foreground"
            inputMode="decimal"
            value={amountMajor}
            onChange={(event) => onChangeAmount(formatMoneyEntryAmount(event.target.value, currency))}
            placeholder="0"
          />
          <span>{currency}</span>
        </span>
      </label>
      {isVnd ? (
        <div role="group" aria-label="VND amount shortcuts" className="flex flex-wrap gap-3">
          {VND_SHORTCUTS.map(({ label, suffix, title }) => (
            <button
              key={suffix}
              type="button"
              title={title}
              disabled={vndDisabled}
              className={cn(
                moneyCompactChipCls(false),
                "fx-hit-40 disabled:cursor-not-allowed disabled:opacity-50",
              )}
              onClick={() =>
                onChangeAmount(formatMoneyEntryAmount(appendVndAmountSuffix(amountMajor, suffix), currency))
              }
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}
      <Field label="Description">
        <Input
          value={description}
          onChange={(event) => onChangeDescription(event.target.value)}
          placeholder={descriptionPlaceholder}
        />
      </Field>
      <MoneyNLInputBar
        statementEntry
        hideInput
        pickerAppearance="filter"
        alwaysSearchAccounts
        amountMajor={amountMajor}
        onChangeAmount={onChangeAmount}
        currency={currency}
        {...barProps}
      />
    </>
  );
}

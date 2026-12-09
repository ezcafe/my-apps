"use client";

import { useMemo, type ReactNode } from "react";
import {
  InstrumentCurrencyChips,
  InstrumentKindChips,
} from "@/components/instrument-kind-currency-chips";
import { MoneyRowPicker } from "@/components/money-row-picker";
import { MoneyUsageQuickPick } from "@/components/money-usage-quick-pick";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { defaultContractSize } from "@/lib/investment-contract-size";
import { isPriceCurrency } from "@/lib/investment-fx";
import {
  INVESTMENT_INSTRUMENT_KINDS,
  type InvestmentInstrumentKind,
} from "@/lib/investment-instrument-kind";
import type { InvestmentInstrument } from "@/lib/investment-query-options";
import type { UsageRankedItem } from "@/lib/money-usage-quick-pick";

export const CREATE_SYMBOL_ID = "__new__";
export const INSTRUMENT_KINDS = INVESTMENT_INSTRUMENT_KINDS;
export type InstrumentKind = InvestmentInstrumentKind;

const PINNED_CREATE: UsageRankedItem = {
  id: CREATE_SYMBOL_ID,
  label: "Create new symbol",
};

export function InvestmentSymbolQuickPick({
  instruments,
  selectedId,
  onSelect,
  createNew,
  newKind,
  newSymbol,
  newContractSize,
  newCurrency,
  onNewKind,
  onNewSymbol,
  onNewContractSize,
  onNewCurrency,
  createExtras,
  inlineChips,
  filterPicker,
  pickerOpen,
  onPickerOpenChange,
  emptyMessage = "No symbols yet.",
}: {
  instruments: readonly InvestmentInstrument[];
  selectedId: string;
  onSelect: (id: string) => void;
  createNew: boolean;
  newKind: InstrumentKind;
  newSymbol: string;
  newContractSize: string;
  newCurrency: string;
  onNewKind: (kind: InstrumentKind) => void;
  onNewSymbol: (value: string) => void;
  onNewContractSize: (value: string) => void;
  onNewCurrency: (value: string) => void;
  createExtras?: ReactNode;
  inlineChips?: boolean;
  filterPicker?: boolean;
  pickerOpen?: boolean;
  onPickerOpenChange?: (open: boolean) => void;
  emptyMessage?: string;
}) {
  const items = useMemo(
    () =>
      instruments.map((i) => ({
        id: i.id,
        label: i.symbol,
      })),
    [instruments],
  );
  const pickerValue = createNew ? CREATE_SYMBOL_ID : selectedId;

  const createFields = createNew ? (
    <>
      <InstrumentKindChips
        value={newKind}
        onChange={(kind) => {
          onNewKind(kind);
          onNewContractSize(defaultContractSize(kind, newSymbol));
        }}
      />
      <Field label="Symbol" required>
        <Input
          value={newSymbol}
          onChange={(e) => {
            onNewSymbol(e.target.value);
            onNewContractSize(defaultContractSize(newKind, e.target.value));
          }}
          autoComplete="off"
        />
      </Field>
      <Field
        label="Contract size"
        hint="Stored on the instrument. Used for P&L; not entered per trade."
        required
      >
        <Input
          inputMode="decimal"
          value={newContractSize}
          onChange={(e) => onNewContractSize(e.target.value)}
        />
      </Field>
      <InstrumentCurrencyChips value={newCurrency} onChange={onNewCurrency} />
      {createExtras}
    </>
  ) : null;

  if (filterPicker) {
    const symbol = [...items, PINNED_CREATE].find((item) => item.id === pickerValue)?.label ?? "Select symbol";
    return (
      <>
        <MoneyRowPicker
          kind="account"
          label="Symbol"
          compact
          appearance="filter"
          alwaysSearch
          trigger={symbol}
          triggerLabel={`Symbol: ${symbol}`}
          searchPlaceholder="Search symbols…"
          open={pickerOpen}
          onOpenChange={onPickerOpenChange}
          rows={[...items, PINNED_CREATE]}
          selectedId={pickerValue}
          onSelect={onSelect}
          emptyMessage={emptyMessage}
        />
        {createFields && <div className="order-last grid min-w-0 basis-full gap-4">{createFields}</div>}
      </>
    );
  }

  return (
    <div className="grid min-w-0 gap-4">
      <MoneyUsageQuickPick
        inlineChips={inlineChips}
        legend="Symbol"
        ariaLabel="Symbol"
        required
        items={items}
        selectedId={pickerValue}
        onSelect={(id) => onSelect(id)}
        otherLabel="Other symbol"
        searchPlaceholder="Search symbols…"
        pinnedItems={[PINNED_CREATE]}
        emptyMessage={emptyMessage}
      />
      {createFields}
    </div>
  );
}

export function defaultNewInstrumentCurrency(workspaceCurrency: string): string {
  return isPriceCurrency(workspaceCurrency)
    ? workspaceCurrency.toUpperCase()
    : "USD";
}

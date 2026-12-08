"use client";


import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { moneyCompactChipCls, moneyKeypadButtonCls } from "@/lib/money-quick-pick-chip-cls";
import { MoneyRowPicker, type MoneyRowPickerProps } from "@/components/money-row-picker";
import { MoneyPickerLabel } from "@/components/money-picker-panel";
import { MoneyFilterChevron, moneyFilterPillCls, moneyFilterTrayCls, moneyFilterTrayHeaderCls } from "@/components/money-filter-chrome";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { parseMoneyEntryAmount } from "@/lib/money-entry-amount";
import { formatMinor, getCurrencySymbol, parseMajorToMinor } from "@/lib/format-money";
import {
  addCalendarMonths,
  CALENDAR_WEEKDAY_LABELS,
  calendarMonthCells,
  formatDateDDMMYYYY,
  parseLocalDateString,
  toLocalDateString,
} from "@/lib/money-date-calendar";
import type { MoneyFormKind } from "@/lib/money-form-kind-defaults";
import {
  suggestMatchesByName,
  type ParsedTransactionNL,
} from "@/lib/money-nl-parser";

const KEYPAD_KEYS = [
  "7",
  "8",
  "9",
  "4",
  "5",
  "6",
  "1",
  "2",
  "3",
  ".",
  "0",
  "000",
] as const;

const toolbarButtonCls = "h-11";

const KIND_CYCLE: readonly MoneyFormKind[] = ["expense", "income", "transfer"];

type ActivePanel = "keypad" | "category" | "account" | "date" | "more" | null;

function monthTitle(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(new Date(year, monthIndex, 1));
}

function yesterdayIsoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toLocalDateString(d);
}

export type MoneyNLInputBarCategoryOption = {
  id: string;
  name: string;
  kind?: "income" | "expense";
  budgetPct?: number;
  parentName?: string;
  usageCount?: number;
};

export type MoneyNLInputBarAccountOption = {
  id: string;
  name: string;
  type?: string;
  balanceLabel?: string;
  usageCount?: number;
};

export type MoneyNLInputBarProps = {
  value: string;
  onChange: (next: string) => void;
  hideInput?: boolean;
  statementEntry?: boolean;
  pickerAppearance?: MoneyRowPickerProps["appearance"];
  emptyCategoryLabel?: string;
  alwaysSearchAccounts?: boolean;
  submitLabel?: string;
  busyLabel?: string;
  parsed: ParsedTransactionNL;
  kind: MoneyFormKind;
  onSelectKind: (kind: MoneyFormKind) => void;
  amountMajor: string;
  onChangeAmount: (next: string) => void;
  currency: string;
  categoryLabel: string;
  accountLabel: string;
  dateLabel: string;
  categories: ReadonlyArray<MoneyNLInputBarCategoryOption>;
  selectedCategoryId: string;
  onSelectCategory: (id: string) => void;
  accounts: ReadonlyArray<MoneyNLInputBarAccountOption>;
  selectedAccountId: string;
  destinationAccount?: { selectedId: string; onSelect: (id: string) => void };
  onSelectAccount: (id: string) => void;
  dateValue: string;
  onChangeDate: (date: string) => void;
  categoryBudgetPct?: number;
  onSubmitShortcut: () => void;
  moreDetails?: ReactNode;
  moreOpen: boolean;
  onMoreOpenChange: (open: boolean) => void;
  submitting: boolean;
  submitDisabled: boolean;
};

export function MoneyNLInputBar({
  value,
  onChange,
  hideInput = false,
  statementEntry = false,
  pickerAppearance,
  emptyCategoryLabel = "Auto",
  alwaysSearchAccounts,
  submitLabel = "Confirm & Route",
  busyLabel = "Routing…",
  parsed,
  kind,
  onSelectKind,
  amountMajor,
  onChangeAmount,
  currency,
  categoryLabel,
  accountLabel,
  dateLabel,
  categories,
  selectedCategoryId,
  onSelectCategory,
  accounts,
  selectedAccountId,
  destinationAccount,
  onSelectAccount,
  dateValue,
  onChangeDate,
  categoryBudgetPct,
  onSubmitShortcut,
  moreDetails,
  moreOpen,
  onMoreOpenChange,
  submitting,
  submitDisabled,
}: MoneyNLInputBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const moreDetailsId = useId();
  const [pickerPanel, setPickerPanel] = useState<Exclude<ActivePanel, "more">>(null);
  const activePanel = moreOpen ? "more" : pickerPanel;
  function changePanel(next: ActivePanel) {
    if (next === activePanel) return;
    if (moreOpen !== (next === "more")) onMoreOpenChange(next === "more");
    setPickerPanel(next === "more" ? null : next);
  }

  const togglePanel = (panel: Exclude<ActivePanel, null>) =>
    changePanel(activePanel === panel ? null : panel);

  const effectiveDate = dateValue || dateLabel;
  const formattedDate = formatDateDDMMYYYY(effectiveDate);
  const parsedDate = parseLocalDateString(effectiveDate) ?? new Date();
  const [calendarView, setCalendarView] = useState(() => ({
    year: parsedDate.getFullYear(),
    monthIndex: parsedDate.getMonth(),
  }));

  const calendarCells = useMemo(
    () => calendarMonthCells(calendarView.year, calendarView.monthIndex),
    [calendarView.year, calendarView.monthIndex],
  );

  useEffect(() => {
    if (hideInput) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hideInput]);

  const symbol = getCurrencySymbol(currency);
  const parsedMinor = statementEntry ? parseMoneyEntryAmount(amountMajor, currency) : parseMajorToMinor(amountMajor.trim(), currency);
  const hasAmount = parsedMinor != null && parsedMinor > 0;
  const formattedAmount = hasAmount ? formatMinor(parsedMinor, currency) : "Amount";

  const trimmedValue = value.trim();
  const suggestedCategories = useMemo(
    () =>
      trimmedValue
        ? suggestMatchesByName(trimmedValue, categories, 3).filter(
            (c) => c.id !== selectedCategoryId,
          )
        : [],
    [trimmedValue, categories, selectedCategoryId],
  );
  const suggestedAccounts = useMemo(
    () =>
      trimmedValue
        ? suggestMatchesByName(trimmedValue, accounts, 3).filter(
            (a) => a.id !== selectedAccountId,
          )
        : [],
    [trimmedValue, accounts, selectedAccountId],
  );

  const cycleKind = () => {
    const idx = KIND_CYCLE.indexOf(kind);
    const next = KIND_CYCLE[(idx + 1) % KIND_CYCLE.length] ?? "expense";
    onSelectKind(next);
  };

  const pressKey = (key: string) => {
    if (key === "." && amountMajor.includes(".")) return;
    onChangeAmount(`${amountMajor}${key === "000.000" ? "000000" : key}`);
  };

  const keypadKeys = currency.toUpperCase() === "VND"
    ? [...KEYPAD_KEYS.slice(0, 9), "000", "0", "000.000"]
    : KEYPAD_KEYS;

  const backspace = () => {
    onChangeAmount(amountMajor.slice(0, -1));
  };

  const impactTone =
    kind === "income"
      ? "text-signal-surplus"
      : kind === "transfer"
        ? "text-muted"
        : categoryBudgetPct != null && categoryBudgetPct >= 90
          ? "text-signal-debt"
          : categoryBudgetPct != null && categoryBudgetPct >= 70
            ? "text-signal-warn"
            : "text-foreground";

  const impactText = !hasAmount
    ? "Type an amount or tap Amount to preview daily safe-to-spend impact."
    : kind === "income"
      ? `Adds ${formattedAmount} to your daily safe-to-spend runway.`
      : kind === "transfer"
        ? `Routes ${formattedAmount} between accounts with zero net cash-flow impact.`
        : categoryBudgetPct != null
          ? `Uses ${formattedAmount} · Category at ${Math.round(categoryBudgetPct)}% of monthly guardrail.`
          : `Reduces daily safe-to-spend by ${formattedAmount}.`;

  const pillCls = moneyCompactChipCls(false);
  const selectedCategory = categories.find((item) => item.id === selectedCategoryId);

  return (
    <div className={cn("space-y-4 [grid-column:1/-1]", statementEntry ? "border-t border-border pt-4" : "rounded-[var(--radius-md)] border border-border bg-surface p-5")}>
      {!hideInput ? <div className="flex items-center gap-2 border-b border-border pb-3">
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              onSubmitShortcut();
            }
          }}
          placeholder="Lunch $24.50, Split Uber 420k with Minh, Salary 25m…"
          aria-label="Natural language transaction input"
          className="w-full bg-transparent text-lg font-medium tracking-tight text-foreground placeholder:text-muted/70 focus:outline-none"
        />
        <kbd className="hidden shrink-0 rounded-[var(--radius-sm)] border border-border bg-muted-surface px-1.5 py-0.5 font-mono text-sm text-muted sm:inline-block">
          ⌘K
        </kbd>
      </div> : null}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={cycleKind}
          className={cn(
            pillCls,
            kind === "income" && "border-signal-surplus/40 text-signal-surplus",
            kind === "expense" && "border-border",
          )}
          aria-label={`Transaction kind: ${kind}`}
        >
          <span className="capitalize">{kind}</span>
        </button>

        {!statementEntry ? <button
          type="button"
          onClick={() => togglePanel("keypad")}
          aria-expanded={activePanel === "keypad"}
          aria-label={`Amount: ${formattedAmount}`}
          className={moneyCompactChipCls(activePanel === "keypad")}
        >
          <span>{hasAmount ? formattedAmount : `${symbol} Amount`}</span>
        </button> : null}

        {(!statementEntry || kind !== "transfer") ? <MoneyRowPicker kind="category" label="Category" compact appearance={pickerAppearance}
          trigger={selectedCategory?.parentName
            ? <MoneyPickerLabel label={selectedCategory.name} description={selectedCategory.parentName} />
            : categoryLabel || emptyCategoryLabel}
          triggerLabel={`Category: ${categoryLabel || emptyCategoryLabel}`}
          disabled={kind === "transfer"} open={activePanel === "category"}
          onOpenChange={(open) => changePanel(open ? "category" : null)}
          selectedId={selectedCategoryId} onSelect={onSelectCategory}
          rows={[
            { id: "", label: emptyCategoryLabel },
            ...categories.map((item) => ({
              id: item.id, label: item.name, group: item.parentName, usageCount: item.usageCount,
              detail: item.budgetPct == null ? undefined : `${Math.round(item.budgetPct)}%`,
            })),
          ]}
        /> : null}

        <MoneyRowPicker kind="account" label={kind === "transfer" ? "From account" : "Account"} compact appearance={pickerAppearance}
          trigger={kind === "transfer" ? `From: ${accountLabel || "Default"}` : accountLabel || "Default"}
          triggerLabel={`${kind === "transfer" ? "From account" : "Account"}: ${accountLabel || "Default"}`}
          alwaysSearch={alwaysSearchAccounts}
          open={activePanel === "account"}
          onOpenChange={(open) => changePanel(open ? "account" : null)}
          selectedId={selectedAccountId} onSelect={onSelectAccount} emptyMessage="No accounts available"
          rows={accounts.map((item) => ({
            id: item.id, label: item.name, group: item.type, detail: item.balanceLabel,
          }))}
        />

        {kind === "transfer" && destinationAccount ? (
          <MoneyRowPicker kind="account" label="To account" compact appearance={pickerAppearance}
            alwaysSearch={alwaysSearchAccounts}
            selectedId={destinationAccount.selectedId} onSelect={destinationAccount.onSelect}
            emptyMessage="Add another account to create transfers."
            rows={accounts.filter((account) => account.id !== selectedAccountId).map((account) => ({
              id: account.id, label: account.name, group: account.type, detail: account.balanceLabel,
            }))}
          />
        ) : null}

        <button
          type="button"
          onClick={() => {
            if (activePanel !== "date") {
              const d = parseLocalDateString(effectiveDate) ?? new Date();
              setCalendarView({ year: d.getFullYear(), monthIndex: d.getMonth() });
            }
            togglePanel("date");
          }}
          aria-expanded={activePanel === "date"}
          aria-label={`Date: ${formattedDate}`}
          className={moneyCompactChipCls(activePanel === "date")}
        >
          <span>{formattedDate}</span>
        </button>

        <button
          type="button"
          onClick={() => togglePanel("more")}
          aria-expanded={moreOpen}
          aria-controls={moreOpen && moreDetails != null ? moreDetailsId : undefined}
          className={moneyFilterPillCls(moreOpen)}
        >
          <span>More</span>
          <MoneyFilterChevron open={moreOpen} className="text-muted" />
        </button>

        {parsed.splitHint ? (
          <span className="inline-flex min-h-8 items-center rounded-[var(--radius-sm)] border border-accent/30 bg-accent/10 px-2.5 py-1 text-sm font-medium text-foreground">
            {parsed.splitHint}
          </span>
        ) : null}
      </div>

      {suggestedCategories.length > 0 || suggestedAccounts.length > 0 ? (
        <div
          className="flex flex-wrap items-center gap-1.5"
          aria-label="Suggested matches"
        >
          <span className="text-sm font-medium text-muted">Matches:</span>
          {suggestedCategories.map((cat) => (
            <button
              key={`suggest-cat-${cat.id}`}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              aria-label={`Suggest category: ${cat.name}`}
              className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-sm)] border border-border bg-muted-surface/60 px-2 py-0.5 text-sm font-medium text-foreground transition-[background-color,border-color,transform] duration-150 hover:bg-muted-surface focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring fx-press"
            >
              <span className="text-muted">Cat</span>
              <span>{cat.name}</span>
            </button>
          ))}
          {suggestedAccounts.map((acc) => (
            <button
              key={`suggest-acc-${acc.id}`}
              type="button"
              onClick={() => onSelectAccount(acc.id)}
              aria-label={`Suggest account: ${acc.name}`}
              className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-sm)] border border-border bg-muted-surface/60 px-2 py-0.5 text-sm font-medium text-foreground transition-[background-color,border-color,transform] duration-150 hover:bg-muted-surface focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring fx-press"
            >
              <span className="text-muted">Acct</span>
              <span>{acc.name}</span>
            </button>
          ))}
        </div>
      ) : null}

      {activePanel === "keypad" ? (
        <div
          className="rounded-[var(--radius-sm)] border border-border bg-muted-surface/50 p-3"
          role="group"
          aria-label="Tactile numeric keypad"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-base font-medium tabular-nums text-foreground">
              {amountMajor ? `${symbol}${amountMajor}` : `${symbol}0`}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={backspace}
                className={cn(pillCls, toolbarButtonCls, "w-11 justify-center")}
                aria-label="Backspace"
              >
                ⌫
              </button>
              <button
                type="button"
                onClick={() => onChangeAmount("")}
                className={cn(pillCls, toolbarButtonCls)}
              >
                Clear
              </button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {keypadKeys.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => pressKey(k)}
                className={moneyKeypadButtonCls()}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {activePanel === "date" ? (
        <div
          className="space-y-2.5 rounded-[var(--radius-sm)] border border-border bg-muted-surface/50 p-3"
          role="group"
          aria-label="Date picker"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onChangeDate(toLocalDateString(new Date()));
                  changePanel(null);
                }}
                className={cn(moneyKeypadButtonCls(effectiveDate === toLocalDateString(new Date())), toolbarButtonCls, "px-2.5")}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeDate(yesterdayIsoDate());
                  changePanel(null);
                }}
                className={cn(moneyKeypadButtonCls(effectiveDate === yesterdayIsoDate()), toolbarButtonCls, "px-2.5")}
              >
                Yesterday
              </button>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setCalendarView((v) =>
                    addCalendarMonths(v.year, v.monthIndex, -1),
                  )
                }
                aria-label="Previous month"
                className={cn(moneyKeypadButtonCls(), toolbarButtonCls, "w-11")}
              >
                ‹
              </button>
              <span className="min-w-28 text-center text-sm font-medium text-foreground">
                {monthTitle(calendarView.year, calendarView.monthIndex)}
              </span>
              <button
                type="button"
                onClick={() =>
                  setCalendarView((v) =>
                    addCalendarMonths(v.year, v.monthIndex, 1),
                  )
                }
                aria-label="Next month"
                className={cn(moneyKeypadButtonCls(), toolbarButtonCls, "w-11")}
              >
                ›
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-sm font-medium text-muted">
            {CALENDAR_WEEKDAY_LABELS.map((wd) => (
              <span key={wd} className="py-0.5">
                {wd}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell) => {
              const selected = cell.date === effectiveDate;
              const dayNum = Number(cell.date.slice(8, 10));
              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => {
                    onChangeDate(cell.date);
                    changePanel(null);
                  }}
                  aria-label={formatDateDDMMYYYY(cell.date)}
                  aria-pressed={selected}
                  className={cn(
                    moneyKeypadButtonCls(selected),
                    !cell.inMonth && !selected && "text-muted",
                  )}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {moreOpen && moreDetails != null ? (
        <div id={moreDetailsId} role="group" aria-label="More details" className={moneyFilterTrayCls}>
          <div className={moneyFilterTrayHeaderCls}>More details</div>
          {moreDetails}
        </div>
      ) : null}

      {!statementEntry ? <div className="flex items-center justify-between gap-3 border-t border-border pt-3 text-sm">
        <span className="font-medium text-muted">Daily Safe-to-Spend</span>
        <span className={cn("text-right tabular-nums", impactTone)} aria-live="polite">
          {impactText}
        </span>
      </div> : null}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button
          type="submit"
          size="md"
          disabled={submitDisabled}
          aria-busy={submitting}
          className="flex-1"
        >
          {submitting ? busyLabel : submitLabel}
          {!statementEntry ? <kbd className="ml-2 hidden rounded bg-accent-foreground/15 px-1.5 py-0.5 font-mono text-sm sm:inline-block">
            ⌘↵
          </kbd> : null}
        </Button>
      </div>
    </div>
  );
}

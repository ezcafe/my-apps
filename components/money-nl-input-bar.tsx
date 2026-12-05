"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { moneyQuickPickChipCls } from "@/lib/money-quick-pick-chip-cls";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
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

const KIND_CYCLE: readonly MoneyFormKind[] = ["expense", "income", "transfer"];

type ActivePanel = "keypad" | "category" | "account" | "date" | null;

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
};

export type MoneyNLInputBarAccountOption = {
  id: string;
  name: string;
  type?: string;
  balanceLabel?: string;
};

export type MoneyNLInputBarProps = {
  value: string;
  onChange: (next: string) => void;
  hideInput?: boolean;
  submitLabel?: string;
  busyLabel?: string;
  extraFieldsId?: string;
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
  onSelectAccount: (id: string) => void;
  dateValue: string;
  onChangeDate: (date: string) => void;
  categoryBudgetPct?: number;
  onSubmitShortcut: () => void;
  showAllFields: boolean;
  onToggleAllFields: () => void;
  submitting: boolean;
  submitDisabled: boolean;
};

export function MoneyNLInputBar({
  value,
  onChange,
  hideInput = false,
  submitLabel = "Confirm & Route",
  busyLabel = "Routing…",
  extraFieldsId,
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
  onSelectAccount,
  dateValue,
  onChangeDate,
  categoryBudgetPct,
  onSubmitShortcut,
  showAllFields,
  onToggleAllFields,
  submitting,
  submitDisabled,
}: MoneyNLInputBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const togglePanel = (panel: Exclude<ActivePanel, null>) =>
    setActivePanel((prev) => (prev === panel ? null : panel));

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
  const parsedMinor = parseMajorToMinor(amountMajor.trim(), currency);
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

  const accountGroups = new Map<string, MoneyNLInputBarAccountOption[]>();
  for (const item of accounts) {
    const type = item.type || "other";
    const group = accountGroups.get(type);
    if (group) group.push(item);
    else accountGroups.set(type, [item]);
  }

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

  const pillCls =
    "inline-flex min-h-8 items-center gap-1.5 rounded-[var(--radius-sm)] border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground transition-[background-color,border-color,transform] duration-150 hover:bg-muted-surface focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring fx-press";

  return (
    <div className="space-y-4 rounded-[var(--radius-md)] border border-border bg-surface p-5 [grid-column:1/-1]">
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
        <kbd className="hidden shrink-0 rounded-[var(--radius-sm)] border border-border bg-muted-surface px-1.5 py-0.5 font-mono text-[11px] text-muted sm:inline-block">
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

        <button
          type="button"
          onClick={() => togglePanel("keypad")}
          aria-expanded={activePanel === "keypad"}
          aria-label={`Amount: ${formattedAmount}`}
          className={cn(
            pillCls,
            "tabular-nums",
            activePanel === "keypad" && "border-accent bg-accent/10 text-accent",
          )}
        >
          <span>{hasAmount ? formattedAmount : `${symbol} Amount`}</span>
        </button>

        <button
          type="button"
          onClick={() => togglePanel("category")}
          disabled={kind === "transfer"}
          aria-expanded={activePanel === "category"}
          aria-label={`Category: ${categoryLabel || "Auto"}`}
          className={cn(
            pillCls,
            activePanel === "category" && "border-accent bg-accent/10 text-accent",
          )}
        >
          <span>{categoryLabel || "Auto"}</span>
        </button>

        <button
          type="button"
          onClick={() => togglePanel("account")}
          aria-expanded={activePanel === "account"}
          aria-label={`Account: ${accountLabel || "Default"}`}
          className={cn(
            pillCls,
            activePanel === "account" && "border-accent bg-accent/10 text-accent",
          )}
        >
          <span>{accountLabel || "Default"}</span>
        </button>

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
          className={cn(
            pillCls,
            "tabular-nums",
            activePanel === "date" && "border-accent bg-accent/10 text-accent",
          )}
        >
          <span>{formattedDate}</span>
        </button>

        {parsed.splitHint ? (
          <span className="inline-flex min-h-8 items-center rounded-[var(--radius-sm)] border border-accent/30 bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent">
            {parsed.splitHint}
          </span>
        ) : null}
      </div>

      {suggestedCategories.length > 0 || suggestedAccounts.length > 0 ? (
        <div
          className="flex flex-wrap items-center gap-1.5"
          aria-label="Suggested matches"
        >
          <span className="text-[11px] font-medium text-muted">Matches:</span>
          {suggestedCategories.map((cat) => (
            <button
              key={`suggest-cat-${cat.id}`}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              aria-label={`Suggest category: ${cat.name}`}
              className="inline-flex min-h-7 items-center gap-1 rounded-[var(--radius-sm)] border border-border bg-muted-surface/60 px-2 py-0.5 text-xs font-medium text-foreground transition-[background-color,border-color,transform] duration-150 hover:bg-muted-surface focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring fx-press"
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
              className="inline-flex min-h-7 items-center gap-1 rounded-[var(--radius-sm)] border border-border bg-muted-surface/60 px-2 py-0.5 text-xs font-medium text-foreground transition-[background-color,border-color,transform] duration-150 hover:bg-muted-surface focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring fx-press"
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
            <span className="font-mono text-sm font-medium tabular-nums text-foreground">
              {amountMajor ? `${symbol}${amountMajor}` : `${symbol}0`}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={backspace}
                className={pillCls}
                aria-label="Backspace"
              >
                ⌫
              </button>
              <button
                type="button"
                onClick={() => onChangeAmount("")}
                className={pillCls}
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
                className="min-h-10 rounded-[var(--radius-sm)] border border-border bg-surface text-sm font-medium tabular-nums text-foreground transition-[background-color,transform] duration-150 hover:bg-muted-surface focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring fx-press"
              >
                {k}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {activePanel === "category" ? (
        <div
          className="rounded-[var(--radius-sm)] border border-border bg-muted-surface/50 p-3"
          role="group"
          aria-label="Category picker"
        >
          {categories.length === 0 ? (
            <p className="text-xs text-muted">No categories available</p>
          ) : (
            <div className="grid gap-3">
              <div>
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory("");
                    setActivePanel(null);
                  }}
                  aria-pressed={selectedCategoryId === ""}
                  className={moneyQuickPickChipCls(selectedCategoryId === "")}
                >
                  Auto
                </button>
              </div>
              {(["expense", "income"] as const).map((group) => {
                const items = categories.filter((item) => (item.kind ?? "expense") === group);
                if (!items.length) return null;
                const label = group === "expense" ? "Expense" : "Income";
                return (
                  <div key={group} role="group" aria-label={label} className="grid gap-1.5">
                    <span className="text-sm font-medium text-muted">{label}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {items.map((item) => {
                        const selected = item.id === selectedCategoryId;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              onSelectCategory(item.id);
                              setActivePanel(null);
                            }}
                            aria-pressed={selected}
                            className={moneyQuickPickChipCls(selected)}
                          >
                            <span>{item.name}</span>
                            {item.budgetPct != null ? (
                              <span className="ml-1.5 text-muted">{Math.round(item.budgetPct)}%</span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {activePanel === "account" ? (
        <div
          className="rounded-[var(--radius-sm)] border border-border bg-muted-surface/50 p-3"
          role="group"
          aria-label="Account picker"
        >
          {accounts.length === 0 ? (
            <p className="text-xs text-muted">No accounts available</p>
          ) : (
            <div className="grid gap-3">
              {Array.from(accountGroups, ([type, items]) => {
                const label = type[0].toUpperCase() + type.slice(1).replaceAll("_", " ");
                return (
                  <div key={type} role="group" aria-label={label} className="grid gap-1.5">
                    <span className="text-sm font-medium text-muted">{label}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {items.map((item) => {
                        const selected = item.id === selectedAccountId;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              onSelectAccount(item.id);
                              setActivePanel(null);
                            }}
                            aria-pressed={selected}
                            className={moneyQuickPickChipCls(selected)}
                          >
                            <span>{item.name}</span>
                            {item.balanceLabel ? <span className="ml-1.5 text-muted">{item.balanceLabel}</span> : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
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
                  setActivePanel(null);
                }}
                className={cn(
                  pillCls,
                  effectiveDate === toLocalDateString(new Date()) &&
                    "border-accent bg-accent/10 text-accent",
                )}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeDate(yesterdayIsoDate());
                  setActivePanel(null);
                }}
                className={cn(
                  pillCls,
                  effectiveDate === yesterdayIsoDate() &&
                    "border-accent bg-accent/10 text-accent",
                )}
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-border bg-surface text-xs font-medium text-foreground transition-[background-color,border-color,transform] duration-150 hover:bg-muted-surface focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring fx-press fx-hit-40"
              >
                ‹
              </button>
              <span className="min-w-28 text-center text-xs font-medium text-foreground">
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-border bg-surface text-xs font-medium text-foreground transition-[background-color,border-color,transform] duration-150 hover:bg-muted-surface focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring fx-press fx-hit-40"
              >
                ›
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted">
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
                    setActivePanel(null);
                  }}
                  aria-label={formatDateDDMMYYYY(cell.date)}
                  aria-pressed={selected}
                  className={cn(
                    "min-h-8 rounded-[var(--radius-sm)] border border-transparent text-xs tabular-nums transition-[background-color,border-color,transform] duration-150 hover:bg-muted-surface focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring fx-press",
                    cell.inMonth ? "text-foreground" : "text-muted/50",
                    selected &&
                      "border-accent bg-accent/10 font-medium text-accent",
                  )}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-3 border-t border-border pt-3 text-xs">
        <span className="font-medium text-muted">Daily Safe-to-Spend</span>
        <span className={cn("text-right tabular-nums", impactTone)} aria-live="polite">
          {impactText}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button
          type="submit"
          size="md"
          disabled={submitDisabled}
          aria-busy={submitting}
          className="flex-1 rounded-full"
        >
          {submitting ? busyLabel : submitLabel}
          <kbd className="ml-2 hidden rounded bg-accent-foreground/15 px-1.5 py-0.5 font-mono text-[11px] sm:inline-block">
            ⌘↵
          </kbd>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="md"
          onClick={onToggleAllFields}
          aria-expanded={showAllFields}
          aria-controls={extraFieldsId}
        >
          {showAllFields ? "Hide fields" : "All fields"}
        </Button>
      </div>
    </div>
  );
}

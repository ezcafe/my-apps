"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatMinor, getCurrencySymbol, parseMajorToMinor } from "@/lib/format-money";
import type { MoneyFormKind } from "@/lib/money-form-kind-defaults";
import type { ParsedTransactionNL } from "@/lib/money-nl-parser";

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

export type MoneyNLInputBarProps = {
  value: string;
  onChange: (next: string) => void;
  parsed: ParsedTransactionNL;
  kind: MoneyFormKind;
  onSelectKind: (kind: MoneyFormKind) => void;
  amountMajor: string;
  onChangeAmount: (next: string) => void;
  currency: string;
  categoryLabel: string;
  accountLabel: string;
  dateLabel: string;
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
  parsed,
  kind,
  onSelectKind,
  amountMajor,
  onChangeAmount,
  currency,
  categoryLabel,
  accountLabel,
  dateLabel,
  categoryBudgetPct,
  onSubmitShortcut,
  showAllFields,
  onToggleAllFields,
  submitting,
  submitDisabled,
}: MoneyNLInputBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [keypadOpen, setKeypadOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const symbol = getCurrencySymbol(currency);
  const parsedMinor = parseMajorToMinor(amountMajor.trim(), currency);
  const hasAmount = parsedMinor != null && parsedMinor > 0;
  const formattedAmount = hasAmount ? formatMinor(parsedMinor, currency) : "Amount";

  const cycleKind = () => {
    const idx = KIND_CYCLE.indexOf(kind);
    const next = KIND_CYCLE[(idx + 1) % KIND_CYCLE.length] ?? "expense";
    onSelectKind(next);
  };

  const pressKey = (key: string) => {
    if (key === "." && amountMajor.includes(".")) return;
    onChangeAmount(`${amountMajor}${key}`);
  };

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
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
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
      </div>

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
          onClick={() => setKeypadOpen((v) => !v)}
          aria-expanded={keypadOpen}
          className={cn(
            pillCls,
            "tabular-nums",
            keypadOpen && "border-accent bg-accent/10 text-accent",
          )}
        >
          <span>{hasAmount ? formattedAmount : `${symbol} Amount`}</span>
        </button>

        <button
          type="button"
          onClick={onToggleAllFields}
          className={pillCls}
        >
          <span className="text-muted">Category:</span>
          <span>{categoryLabel || "Auto"}</span>
        </button>

        <button
          type="button"
          onClick={onToggleAllFields}
          className={pillCls}
        >
          <span className="text-muted">Account:</span>
          <span>{accountLabel || "Default"}</span>
        </button>

        <span className={cn(pillCls, "cursor-default hover:bg-surface")}>
          <span className="text-muted">Date:</span>
          <span>{dateLabel}</span>
        </span>

        {parsed.splitHint ? (
          <span className="inline-flex min-h-8 items-center rounded-[var(--radius-sm)] border border-accent/30 bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent">
            {parsed.splitHint}
          </span>
        ) : null}
      </div>

      {keypadOpen ? (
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
            {KEYPAD_KEYS.map((k) => (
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
          {submitting ? "Routing…" : "Confirm & Route"}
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
        >
          {showAllFields ? "Hide fields" : "All fields"}
        </Button>
      </div>
    </div>
  );
}

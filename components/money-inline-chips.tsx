"use client";

import { useId, useLayoutEffect, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { MoneyPickerLabel, MoneyPickerOption } from "@/components/money-picker-panel";
import { IconSwap } from "@/components/ui/icon-swap";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { foldDiacritics } from "@/lib/money-nl-parser";
import { moneyQuickPickGroupCls } from "@/lib/money-quick-pick-chip-cls";
import {
  QUICK_PICK_N,
  topUsageItems,
  visibleMoneyChipItems,
  type UsageRankedItem,
} from "@/lib/money-usage-quick-pick";

export function MoneyInlineChips<T extends UsageRankedItem & { disabled?: boolean }>({
  ariaLabel,
  className,
  items,
  allItems = items,
  selectedIds,
  alwaysVisibleIds = [],
  onSelect,
  searchLabel,
  alwaysSearch = false,
  emptyMessage = "No options yet.",
  disabled,
  required,
  n = QUICK_PICK_N,
  topThree = false,
  renderChip,
}: {
  ariaLabel?: string;
  className?: string;
  items: readonly T[];
  allItems?: readonly T[];
  selectedIds: readonly string[];
  alwaysVisibleIds?: readonly string[];
  onSelect: (id: string) => void;
  searchLabel?: string;
  alwaysSearch?: boolean;
  emptyMessage?: string;
  disabled?: boolean;
  required?: boolean;
  n?: number;
  topThree?: boolean;
  renderChip?: (item: T, selected: boolean) => ReactNode;
}) {
  const availabilityId = useId();
  const [query, setQuery] = useState("");
  const [browsing, setBrowsing] = useState(false);
  const groupRef = useRef<HTMLDivElement>(null);
  const activatedChipId = useRef<string | null>(null);
  const fixedIds = [...selectedIds, ...alwaysVisibleIds];
  if (!required) fixedIds.push("");
  const visible = topThree
    ? topUsageItems(items.filter((item) => item.id !== ""), 3)
    : visibleMoneyChipItems(items, allItems, fixedIds, n);
  const visibleIds = new Set(visible.map((item) => item.id));
  const remaining = allItems.filter((item) => !visibleIds.has(item.id));
  const moreCount = topThree
    ? remaining.filter((item) => item.id !== "" && !item.disabled).length
    : 0;
  const showSearch = alwaysSearch || topThree || allItems.length > n || remaining.length > 0;
  const term = foldDiacritics(query.trim()).toLowerCase();
  const searchName = searchLabel ??
    (ariaLabel ? `Search ${ariaLabel.replace(/^filter by /i, "").toLowerCase()}` : "Search choices");
  const matchesLabel = (item: T) =>
    foldDiacritics(`${item.label} ${item.description ?? ""}`).toLowerCase().includes(term);
  const filteringAll = alwaysSearch && Boolean(term);
  const searchItems = filteringAll ? allItems : remaining;
  const matches = term ? searchItems.filter(matchesLabel) : remaining;
  const visibleMatches = !filteringAll && Boolean(term) && visible.some(matchesLabel);

  useLayoutEffect(() => {
    const id = activatedChipId.current;
    activatedChipId.current = null;
    const group = groupRef.current;
    if (id === null || !group) return;
    const { activeElement, body } = group.ownerDocument;
    if (activeElement !== body) return;

    // A result that moves to the top group gets a new DOM node.
    const chip = group.querySelector<HTMLButtonElement>(
      `button[data-money-chip-id="${CSS.escape(id)}"]:enabled`,
    );
    const search = group.querySelector<HTMLInputElement>('input[type="search"]:enabled');
    (chip ?? search)?.focus();
  });

  function stopBrowsing(event: FocusEvent<HTMLDivElement>) {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setBrowsing(false);
    setQuery("");
  }

  function chip(item: T) {
    const selected = selectedIds.includes(item.id);
    return (
      <MoneyPickerOption
        key={item.id}
        compact
        selected={selected}
        data-money-chip-id={item.id}
        aria-pressed={selected}
        className="gap-2 disabled:cursor-not-allowed disabled:opacity-50"
        disabled={disabled || item.disabled || (required && item.id === "")}
        onClick={(event) => {
          const button = event.currentTarget;
          if (button === button.ownerDocument.activeElement) activatedChipId.current = item.id;
          onSelect(item.id);
        }}
      >
        <IconSwap
          active={selected}
          activeIcon={
            <svg viewBox="0 0 16 16" fill="none" className="size-3.5">
              <path d="m3.5 8 3 3 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          }
          inactiveIcon={<span className="block size-3.5" />}
          className="shrink-0"
        />
        {renderChip?.(item, selected) ?? (item.description
          ? <MoneyPickerLabel label={item.label} description={item.description} />
          : <span className="truncate">{item.label}</span>)}
      </MoneyPickerOption>
    );
  }

  return (
    <div ref={groupRef} role="group" aria-label={ariaLabel} className={cn("grid min-w-0 gap-2", className)}>
      {!filteringAll && visible.length > 0 ? (
        <div className={moneyQuickPickGroupCls}>{visible.map(chip)}</div>
      ) : allItems.length === 0 ? (
        <p className="text-sm text-muted">{emptyMessage}</p>
      ) : null}
      {moreCount > 0 ? (
        <p id={availabilityId} className="text-sm text-muted">
          +{moreCount} more {moreCount === 1 ? "item" : "items"} available
        </p>
      ) : null}
      {showSearch && (
        <div className="grid gap-2" onBlur={stopBrowsing} onFocus={() => setBrowsing(true)}>
          <Input
            type="search"
            disabled={disabled}
            aria-label={searchName}
            aria-describedby={moreCount > 0 ? availabilityId : undefined}
            placeholder={searchName}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
          />
          {browsing && (matches.length > 0 ? (
            <div className={cn(moneyQuickPickGroupCls, "max-h-64 overflow-auto")}>{matches.map(chip)}</div>
          ) : term ? (
            <p role="status" className="text-sm text-muted">
              {visibleMatches ? "Matching choices are shown above." : "No matching choices."}
            </p>
          ) : null)}
        </div>
      )}
    </div>
  );
}

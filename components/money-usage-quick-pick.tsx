"use client";

import {
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { MoneyRowPicker } from "@/components/money-row-picker";
import type { MoneyPickerKind } from "@/lib/money-row-picker";
import { MoneyInlineChips } from "@/components/money-inline-chips";
import { MoneyPickerLabel, MoneyPickerOption, MoneyPickerPanel } from "@/components/money-picker-panel";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import {
  budgetUtilizationChipFill,
  budgetUtilizationPctTextClassName,
  formatBudgetUtilizationPct,
  type BudgetUtilizationChipFill,
} from "@/lib/budget-utilization-chart-colors";
import {
  QUICK_PICK_N,
  isOtherSelection,
  otherChipLabel,
  quickPickIds,
  shouldShowOtherChip,
  topUsageItems,
  type UsageRankedItem,
} from "@/lib/money-usage-quick-pick";
import {
  moneyQuickPickChipCls,
  moneyQuickPickGroupCls,
  moneyQuickPickOtherChipCls,
} from "@/lib/money-quick-pick-chip-cls";

export function moneyUsageQuickPickChipCls(active: boolean) {
  return moneyQuickPickChipCls(active);
}

export function moneyUsageQuickPickOtherChipCls(active: boolean) {
  return moneyQuickPickOtherChipCls(active);
}

export function MoneyUsageQuickPickOtherChipContent({
  label,
}: {
  label: ReactNode;
}) {
  return (
    <span className="relative z-[1] inline-flex min-w-0 max-w-full flex-1 items-center justify-between gap-2">
      <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
        <OtherPickerGlyph />
        <span className="min-w-0 truncate">{label}</span>
      </span>
      <OtherChipChevron className="shrink-0 opacity-55" />
    </span>
  );
}

/** @deprecated Use `MoneyUsageQuickPickOtherChipContent` */
export function MoneyUsageQuickPickOtherChevron({
  className,
}: {
  className?: string;
}) {
  return <OtherChipChevron className={className} />;
}

const otherChipCls = moneyQuickPickOtherChipCls;

function OtherPickerGlyph() {
  return (
    <span
      aria-hidden
      className="inline-flex size-6 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-muted-surface text-muted transition-[background-color,color] duration-200 group-aria-checked/other:bg-[color-mix(in_oklab,var(--accent)_24%,var(--muted-surface))] group-aria-checked/other:text-accent"
    >
      <svg viewBox="0 0 16 16" fill="none" className="size-3.5">
        <path
          d="M2.5 4.5h11M2.5 8h11M2.5 11.5h7"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

function OtherChipChevron({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      className={cn("size-3.5 shrink-0 opacity-70", className)}
    >
      <path
        d="M4 6l4 4 4-4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BudgetUtilizationFillLayer({ fill }: { fill: BudgetUtilizationChipFill }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-y-0 start-0 rounded-[inherit]"
      style={{
        width: `${fill.widthPct}%`,
        backgroundColor: `color-mix(in oklab, ${fill.fillColor} 42%, transparent)`,
      }}
    />
  );
}

export function budgetFillTitle(fill: BudgetUtilizationChipFill): string {
  return `${formatBudgetUtilizationPct(fill.progressPct)}% of budget used`;
}

function QuickPickChipLabel({
  label,
  description,
  fill,
  align = "center",
  selected = false,
}: {
  label: string;
  description?: string;
  fill: BudgetUtilizationChipFill | null;
  align?: "center" | "start";
  selected?: boolean;
}) {
  return (
    <span
      className={cn(
        "relative z-[1] flex min-w-0 flex-col justify-center",
        align === "center"
          ? "w-full items-center text-center"
          : "flex-1 items-start text-start",
      )}
    >
      {description ? <MoneyPickerLabel label={label} description={description} /> : (
        <span className="max-w-full truncate leading-tight">{label}</span>
      )}
      {fill ? (
        <span
          className={cn(
            "text-sm font-normal leading-tight tabular-nums",
            budgetUtilizationPctTextClassName(fill.progressPct, { selected }),
          )}
        >
          {formatBudgetUtilizationPct(fill.progressPct)}%
        </span>
      ) : null}
    </span>
  );
}

function LegacyMoneyUsageQuickPick({
  legend,
  ariaLabel,
  required,
  items,
  pickerItems: pickerItemsProp,
  pinnedItems = [],
  selectedId,
  onSelect,
  otherLabel,
  searchPlaceholder,
  allowEmpty = false,
  emptyLabel = "—",
  emptyCountsAsOther = false,
  emptySelectedOnOther = false,
  emptyMessage = "No options yet.",
  renderPickerRow,
  chipBudgetProgressPct,
  compact = false,
  inlinePicker = false,
  hideLegend = false,
  n = QUICK_PICK_N,
  className,
}: {
  legend: ReactNode;
  ariaLabel: string;
  required?: boolean;
  items: readonly UsageRankedItem[];
  pickerItems?: readonly UsageRankedItem[];
  pinnedItems?: readonly UsageRankedItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  otherLabel: string;
  searchPlaceholder?: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
  emptyCountsAsOther?: boolean;
  emptySelectedOnOther?: boolean;
  emptyMessage?: string;
  renderPickerRow?: (item: UsageRankedItem) => ReactNode;
  chipBudgetProgressPct?: (id: string) => number | undefined;
  compact?: boolean;
  inlinePicker?: boolean;
  hideLegend?: boolean;
  /** Max quick chips; defaults to `QUICK_PICK_N` (5). */
  n?: number;
  className?: string;
}) {
  const listboxId = useId();
  const otherRef = useRef<HTMLDivElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const pinnedIds = useMemo(
    () => new Set(pinnedItems.map((i) => i.id)),
    [pinnedItems],
  );
  const showOtherOnly = compact || (items.length === 0 && allowEmpty);

  const quickItems = useMemo(
    () => (showOtherOnly ? [] : topUsageItems(items, n)),
    [items, showOtherOnly, n],
  );
  const showOther =
    showOtherOnly ||
    shouldShowOtherChip({
      itemCount: items.length,
      n,
      pinnedCount: pinnedItems.length,
    });
  const chipItems = useMemo(() => {
    if (showOther) return quickItems;
    if (!emptyCountsAsOther) return quickItems;
    const none = (pickerItemsProp ?? items).find((i) => i.id === "");
    if (!none || quickItems.some((i) => i.id === "")) return quickItems;
    return [...quickItems, none];
  }, [showOther, emptyCountsAsOther, quickItems, pickerItemsProp, items]);
  const quickIds = useMemo(() => quickPickIds(quickItems), [quickItems]);
  const allPickerItems = pickerItemsProp ?? items;
  const searchAria = searchPlaceholder ?? `Search ${ariaLabel}…`;

  const labelLookupItems = useMemo(() => {
    const byId = new Map<string, UsageRankedItem>();
    for (const item of [...items, ...allPickerItems, ...pinnedItems]) {
      byId.set(item.id, item);
    }
    if (allowEmpty && !byId.has("")) {
      byId.set("", { id: "", label: emptyLabel, usageCount: 0 });
    }
    return [...byId.values()];
  }, [items, allPickerItems, pinnedItems, allowEmpty, emptyLabel]);

  const otherActive =
    showOther &&
    (showOtherOnly
      ? selectedId !== "" || emptySelectedOnOther
      : isOtherSelection(
          selectedId,
          quickIds,
          items.length,
          n,
          emptySelectedOnOther,
          pinnedIds,
        ));
  const otherLabelText = showOtherOnly
    ? selectedId
      ? (labelLookupItems.find((i) => i.id === selectedId)?.label ?? otherLabel)
      : emptySelectedOnOther
        ? emptyLabel
        : otherLabel
    : otherChipLabel(
        selectedId,
        labelLookupItems,
        quickIds,
        items.length,
        otherLabel,
        n,
        emptySelectedOnOther,
        pinnedItems,
      );

  const pickerItems = useMemo(() => {
    const seen = new Set<string>();
    const base: UsageRankedItem[] = [];
    if (allowEmpty) {
      base.push({ id: "", label: emptyLabel, usageCount: 0 });
      seen.add("");
    }
    for (const item of allPickerItems) {
      if (pinnedIds.has(item.id) || seen.has(item.id)) continue;
      seen.add(item.id);
      base.push(item);
    }
    for (const item of pinnedItems) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      base.push(item);
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((i) => i.label.toLowerCase().includes(q));
  }, [
    allPickerItems,
    allowEmpty,
    emptyLabel,
    pinnedIds,
    pinnedItems,
    searchQuery,
  ]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onDoc = (e: MouseEvent) => {
      const el = otherRef.current;
      if (!el?.contains(e.target as Node)) setPickerOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPickerOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [pickerOpen]);

  const closePicker = () => {
    setPickerOpen(false);
    setSearchQuery("");
  };

  const pick = (id: string) => {
    onSelect(id);
    closePicker();
  };

  const legendNode = hideLegend ? null : (
    <legend className="text-muted">
      {required ? (
        <>
          <span className="text-foreground" aria-hidden>
            *
          </span>{" "}
          {legend}
        </>
      ) : (
        legend
      )}
    </legend>
  );

  if (
    items.length === 0 &&
    !allowEmpty &&
    allPickerItems.length === 0 &&
    pinnedItems.length === 0
  ) {
    return (
      <fieldset className={cn("@container grid min-w-0 gap-1.5 text-sm", className)}>
        {legendNode}
        <p className="rounded-[var(--radius-md)] border border-border bg-background px-3 py-2 text-sm text-muted">
          {emptyMessage}
        </p>
      </fieldset>
    );
  }

  return (
    <fieldset className={cn("@container grid min-w-0 gap-1.5 text-sm", className)}>
      {legendNode}
      <div
        role="radiogroup"
        aria-label={ariaLabel}
        className={moneyQuickPickGroupCls}
      >
        {chipItems.map((item) => {
          const active = selectedId === item.id && !otherActive;
          const fill = item.id
            ? budgetUtilizationChipFill(chipBudgetProgressPct?.(item.id))
            : null;
          return (
            <MoneyPickerOption
              key={item.id || "__none"}
              selected={active}
              role="radio"
              aria-checked={active}
              onClick={() => pick(item.id)}
              title={fill ? budgetFillTitle(fill) : undefined}
            >
              <QuickPickChipLabel label={item.label} fill={fill} />
            </MoneyPickerOption>
          );
        })}
        {showOther ? (
          <div
            ref={otherRef}
            className={cn(
              "relative inline-flex basis-full @md:basis-auto",
              inlinePicker && "flex-col",
              showOtherOnly ? "w-full" : "w-full @md:w-auto",
            )}
          >
            <button
              type="button"
              role="radio"
              aria-checked={otherActive}
              onClick={() => setPickerOpen((o) => !o)}
              className={cn(
                otherChipCls(otherActive),
                showOtherOnly ? "w-full" : "w-full @md:w-auto",
              )}
            >
              <MoneyUsageQuickPickOtherChipContent label={otherLabelText} />
            </button>
            {/* Unmount when closed so role=dialog leaves the a11y tree. */}
            {pickerOpen ? (
              <MoneyPickerPanel
                id={listboxId}
                role="dialog"
                aria-modal="false"
                aria-label={otherLabel}
                data-open="true"
                className={inlinePicker
                  ? "mt-2 w-full"
                  : "absolute start-0 top-[calc(100%+0.5rem)] z-50 min-w-[min(100vw-2rem,18rem)] max-w-[min(100vw-2rem,22rem)] opacity-100 shadow-[var(--shadow-md)] translate-y-0 transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none"}
              >
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={searchAria}
                  className="mb-2"
                  aria-label={searchAria}
                  autoFocus
                />
                <ul
                  role="listbox"
                  aria-label={ariaLabel}
                  className="max-h-64 overflow-auto rounded-[var(--radius-sm)]"
                >
                  {pickerItems.length === 0 ? (
                    <li className="px-3 py-2 text-sm text-muted">No matches</li>
                  ) : (
                    pickerItems.map((item) => {
                      const fill = item.id
                        ? budgetUtilizationChipFill(
                            chipBudgetProgressPct?.(item.id),
                          )
                        : null;
                      const selected = selectedId === item.id;
                      return (
                        <li
                          key={item.id === "" ? "__none" : item.id}
                          role="option"
                          aria-selected={selected}
                        >
                          <MoneyPickerOption
                            selected={selected}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => pick(item.id)}
                            className={cn("w-full justify-start text-left", item.isChild && "ps-8")}
                            title={fill ? budgetFillTitle(fill) : undefined}
                          >
                            <QuickPickChipLabel
                              label={item.label}
                              fill={fill}
                              align="start"
                              selected={selected}
                            />
                            {renderPickerRow ? (
                              <span className="shrink-0 text-sm text-muted">
                                {renderPickerRow(item)}
                              </span>
                            ) : null}
                          </MoneyPickerOption>
                        </li>
                      );
                    })
                  )}
                </ul>
              </MoneyPickerPanel>
            ) : null}
          </div>
        ) : null}
      </div>
    </fieldset>
  );
}

type MoneyUsageQuickPickProps = Parameters<typeof LegacyMoneyUsageQuickPick>[0] & {
  inlineChips?: boolean;
  rowPicker?: MoneyPickerKind;
  rowPickerAppearance?: "filter";
};

export function MoneyUsageQuickPick({ inlineChips, rowPicker, rowPickerAppearance, ...props }: MoneyUsageQuickPickProps) {
  if (rowPicker) {
    const byId = new Map([...props.items, ...(props.pinnedItems ?? [])].map((item) => [item.id, item]));
    for (const item of props.pickerItems ?? []) {
      byId.set(item.id, { ...byId.get(item.id), ...item });
    }
    if (!props.required && (props.allowEmpty || props.emptyCountsAsOther)) {
      byId.set("", { id: "", label: props.emptyLabel ?? (rowPicker === "merchant" ? "No merchant" : "No category") });
    }
    const rows = [...byId.values()].map((item) => {
      const percent = item.id ? props.chipBudgetProgressPct?.(item.id) : undefined;
      return { ...item, ...(percent == null ? {} : { detail: `${Math.round(percent)}%` }) };
    });
    return (
      <fieldset className={cn("grid min-w-0 gap-1.5 text-sm", props.className)}>
        {!props.hideLegend && <legend className="text-muted">{props.legend}{props.required && <span aria-hidden> *</span>}</legend>}
        <MoneyRowPicker kind={rowPicker} label={props.ariaLabel} rows={rows} appearance={rowPickerAppearance}
          trigger={props.hideLegend && !props.selectedId ? props.legend : undefined}
          selectedId={props.selectedId} onSelect={props.onSelect} emptyMessage={props.emptyMessage}
          alwaysSearch={rowPickerAppearance === "filter"} searchPlaceholder={props.searchPlaceholder} />
      </fieldset>
    );
  }
  return inlineChips ? <InlineUsageQuickPick {...props} /> : <LegacyMoneyUsageQuickPick {...props} />;
}

function InlineUsageQuickPick({
  legend,
  ariaLabel,
  required,
  items,
  pickerItems: pickerItemsProp,
  pinnedItems = [],
  selectedId,
  onSelect,
  searchPlaceholder,
  allowEmpty = false,
  emptyLabel = "—",
  emptyCountsAsOther = false,
  emptyMessage = "No options yet.",
  renderPickerRow,
  chipBudgetProgressPct,
  hideLegend = false,
  n = QUICK_PICK_N,
  className,
}: MoneyUsageQuickPickProps) {
  const allItems = new Map<string, UsageRankedItem>();
  for (const item of [...items, ...(pickerItemsProp ?? []), ...pinnedItems]) {
    allItems.set(item.id, item);
  }
  if ((allowEmpty || emptyCountsAsOther) && !allItems.has("")) {
    allItems.set("", { id: "", label: emptyLabel });
  }
  const initialItems = [...items];
  const empty = allItems.get("");
  if (empty && !items.some((item) => item.id === "")) initialItems.push(empty);

  return (
    <fieldset className={cn("@container grid min-w-0 gap-2 text-sm", className)}>
      {!hideLegend && (
        <legend className="text-muted">
          {required && <span aria-hidden className="text-foreground">* </span>}
          {legend}
        </legend>
      )}
      <MoneyInlineChips
        ariaLabel={ariaLabel}
        items={initialItems}
        allItems={[...allItems.values()]}
        selectedIds={[selectedId]}
        alwaysVisibleIds={pinnedItems.map((item) => item.id)}
        required={required}
        onSelect={onSelect}
        searchLabel={searchPlaceholder}
        emptyMessage={emptyMessage}
        n={n}
        renderChip={(item, selected) => {
          const fill = item.id ? budgetUtilizationChipFill(chipBudgetProgressPct?.(item.id)) : null;
          return (
            <>
              <QuickPickChipLabel label={item.label} description={item.description} fill={fill} selected={selected} />
              {renderPickerRow && <span className="text-sm text-muted">{renderPickerRow(item)}</span>}
            </>
          );
        }}
      />
    </fieldset>
  );
}

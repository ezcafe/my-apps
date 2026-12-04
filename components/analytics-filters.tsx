"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { MultiSelect, type MultiSelectItem } from "@/components/ui/multi-select";
import { Select } from "@/components/ui/select";
import { MoneyDateQuickPick } from "@/components/money-date-quick-pick";
import { MoneyUsageMultiQuickPick } from "@/components/money-usage-multi-quick-pick";
import { MoneyFilterToolbar } from "@/components/money-page-header";
import { cn } from "@/lib/cn";
import {
  moneyCategoryById,
  moneyCategoryLabel,
  moneyCategoryGroupsByKind,
  type MoneyCategoryRow,
} from "@/lib/money-category-ui";
import type { UsageRankedItem } from "@/lib/money-usage-quick-pick";
import { useFormatDate } from "@/lib/format-date";

export type {
  AnalyticsFiltersValue,
  AnalyticsKind,
  AnalyticsRecurrence,
} from "@/lib/analytics-default-filters";
export { defaultAnalyticsFilters } from "@/lib/analytics-default-filters";

import {
  defaultAnalyticsFilters,
  type AnalyticsFiltersValue,
  type AnalyticsKind,
  type AnalyticsRecurrence,
} from "@/lib/analytics-default-filters";

export type AnalyticsLookupAccount = {
  id: string;
  name: string;
  currency?: string;
  /** Present on chart/form lookups; used to pre-select ledger page defaults. */
  type?: string;
};
export type AnalyticsLookupMerchant = { id: string; name: string };
export type AnalyticsLookupTag = { id: string; name: string };
export type AnalyticsLookupRecurrence = { id: string; name: string };

export type AnalyticsWorkspaceRow = {
  id: string;
  name: string;
  kind: "personal" | "shared";
  ownedByUserSub: string | null;
  role: "owner" | "member";
  isDefault: boolean;
};

type DirectionKey = "all" | "expense" | "income" | "transfer";

const DIRECTION_OPTIONS: { value: DirectionKey; label: string }[] = [
  { value: "all", label: "All" },
  { value: "expense", label: "Spending" },
  { value: "income", label: "Income" },
  { value: "transfer", label: "Transfers" },
];

const RECURRENCE_OPTIONS: { value: AnalyticsRecurrence; label: string }[] = [
  { value: "all", label: "All" },
  { value: "recurring", label: "Recurring" },
  { value: "one-time", label: "One-time" },
];

function deriveDirection(kinds: AnalyticsKind[]): DirectionKey {
  if (kinds.length !== 1) return "all";
  const k = kinds[0]!;
  return k;
}

function workspaceOptionLabel(
  w: AnalyticsWorkspaceRow,
  userSub: string | undefined,
): string {
  const mine =
    w.kind === "personal" &&
    userSub != null &&
    w.ownedByUserSub === userSub;
  return (
    w.name +
    (mine ? " · Personal" : w.kind === "shared" ? " · Shared" : "")
  );
}

function ChevronDown({
  className,
  open,
}: {
  className?: string;
  open?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden
      className={cn(
        "size-4 shrink-0 transition-transform duration-200",
        open && "rotate-180",
        className,
      )}
    >
      <path
        fillRule="evenodd"
        d="M5.22 7.22a.75.75 0 0 1 1.06 0L10 10.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 8.28a.75.75 0 0 1 0-1.06Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function FilterPillTrigger({
  id,
  label,
  activeCount,
  isActive,
  openMenu,
  onOpenMenu,
}: {
  id: string;
  label: string;
  activeCount?: number;
  isActive?: boolean;
  openMenu: string | null;
  onOpenMenu: (id: string | null) => void;
}) {
  const open = openMenu === id;
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={open ? `analytics-filter-tray-${id}` : undefined}
      onClick={() => onOpenMenu(open ? null : id)}
      className={cn(
        "fx-press inline-flex min-h-9 max-w-[14rem] shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 py-1.5 text-sm font-medium transition-[border-color,background-color,color] duration-150 focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring",
        open || isActive
          ? "border-accent bg-[color-mix(in_oklab,var(--accent)_16%,var(--surface))] text-foreground"
          : "border-border bg-surface text-muted hover:border-foreground/30 hover:text-foreground",
      )}
    >
      <span className="truncate">{label}</span>
      {activeCount != null && activeCount > 0 ? (
        <span className="shrink-0 tabular-nums text-muted">({activeCount})</span>
      ) : null}
      <ChevronDown open={open} className="text-muted" />
    </button>
  );
}

function FilterMenu({
  id,
  label,
  activeCount,
  isActive,
  openMenu,
  onOpenMenu,
  children,
  panelClassName,
}: {
  id: string;
  label: string;
  activeCount?: number;
  isActive?: boolean;
  openMenu: string | null;
  onOpenMenu: (id: string | null) => void;
  children: ReactNode;
  panelClassName?: string;
}) {
  const open = openMenu === id;
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelPos, setPanelPos] = useState<{
    top: number;
    left: number;
    minWidth: number;
  } | null>(null);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const updatePanelPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    setPanelPos({
      top: rect.bottom + 8,
      left: rect.left,
      minWidth: Math.max(rect.width, 16 * 16),
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePanelPosition();
    window.addEventListener("resize", updatePanelPosition);
    window.addEventListener("scroll", updatePanelPosition, true);
    return () => {
      window.removeEventListener("resize", updatePanelPosition);
      window.removeEventListener("scroll", updatePanelPosition, true);
    };
  }, [open, updatePanelPosition]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      if (
        target instanceof Element &&
        target.closest("[data-floating-panel]")
      ) {
        return;
      }
      onOpenMenu(null);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [onOpenMenu, open]);

  const panel =
    open && panelPos ? (
      <div
        ref={panelRef}
        id={panelId}
        role="dialog"
        aria-modal="false"
        style={{
          position: "fixed",
          top: panelPos.top,
          left: panelPos.left,
          minWidth: panelPos.minWidth,
        }}
        className={cn(
          "z-[100] max-w-[min(100vw-2rem,24rem)] overflow-clip rounded-[var(--radius-md)] border border-border bg-surface fx-fade-in",
          panelClassName,
        )}
      >
        <div className="border-b border-border bg-surface/95 px-3 py-2 text-sm font-medium text-muted">
          {label}
        </div>
        <div className="p-3">{children}</div>
      </div>
    ) : null;

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onOpenMenu(open ? null : id)}
        className={cn(
          "fx-press inline-flex min-h-9 max-w-[14rem] items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 py-1.5 text-sm font-medium transition-[border-color,background-color,color] duration-150 focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring",
          open || isActive
            ? "border-accent bg-[color-mix(in_oklab,var(--accent)_16%,var(--surface))] text-foreground"
            : "border-border bg-surface text-muted hover:border-foreground/30 hover:text-foreground",
        )}
      >
        <span className="truncate">{label}</span>
        {activeCount != null && activeCount > 0 ? (
          <span className="shrink-0 tabular-nums text-muted">({activeCount})</span>
        ) : null}
        <ChevronDown open={open} className="text-muted" />
      </button>
      {mounted && panel ? createPortal(panel, document.body) : null}
    </div>
  );
}

function FilterCheckboxList({
  items,
  value,
  onChange,
  emptyHint = "Nothing to choose",
  searchable = true,
  searchPlaceholder = "Search…",
  "aria-label": ariaLabel,
}: {
  items: MultiSelectItem[];
  value: string[];
  onChange: (next: string[]) => void;
  emptyHint?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  "aria-label"?: string;
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    if (!query.trim()) return items;
    const q = query.trim().toLowerCase();
    return items.filter((item) => item.label.toLowerCase().includes(q));
  }, [items, query]);

  const toggle = (itemId: string) => {
    if (value.includes(itemId)) onChange(value.filter((v) => v !== itemId));
    else onChange([...value, itemId]);
  };

  return (
    <div role="listbox" aria-multiselectable="true" aria-label={ariaLabel}>
      {searchable && items.length > 6 ? (
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={searchPlaceholder}
          className="mb-2 h-9 w-full min-w-0 rounded-[var(--radius-sm)] border border-border bg-background px-3 py-1.5 text-sm text-foreground antialiased outline-none transition-[border-color,box-shadow] duration-200 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
        />
      ) : null}
      <div className="max-h-64 overflow-auto">
        {items.length === 0 ? (
          <p className="px-2 py-3 text-center text-sm text-muted">{emptyHint}</p>
        ) : filtered.length === 0 ? (
          <p className="px-2 py-3 text-center text-sm text-muted">No matches</p>
        ) : (
          filtered.map((item) => {
            const checked = value.includes(item.id);
            return (
              <div
                key={item.id}
                role="option"
                aria-selected={checked}
                className={cn(
                  "flex min-h-9 w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-sm text-foreground transition-colors duration-150 hover:bg-muted-surface",
                  checked && "bg-muted-surface",
                )}
              >
                <Checkbox
                  checked={checked}
                  onChange={() => toggle(item.id)}
                  ariaLabel={item.label}
                />
                <button
                  type="button"
                  onClick={() => toggle(item.id)}
                  className="min-w-0 flex-1 truncate text-left fx-press"
                >
                  {item.label}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export type AnalyticsFilterViewOption = {
  id: string;
  label: string;
};

/** Immediate-apply view switch in the filter bar (ledger scope, Activity/Portfolio, …). */
export type AnalyticsFilterViewConfig = {
  /** Accessible / legend label (e.g. "Ledger", "View"). */
  menuLabel: string;
  value: string;
  options: readonly AnalyticsFilterViewOption[];
  onChange: (id: string) => void;
  /** Treat this value as inactive for the filter trigger underline. */
  defaultValue?: string;
};

const FILTER_PILL_GROUP_CLS = "flex flex-wrap items-center gap-1.5";

function filterPillChipCls(selected: boolean): string {
  return cn(
    "fx-press inline-flex min-h-9 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] border px-3 py-1.5 text-sm font-medium transition-[border-color,background-color,color] duration-150 focus-within:outline focus-within:ring-2 focus-within:ring-ring",
    selected
      ? "border-accent bg-[color-mix(in_oklab,var(--accent)_16%,var(--surface))] text-foreground"
      : "border-border bg-background text-muted hover:border-foreground/30 hover:text-foreground",
  );
}

function FilterViewRadios({
  menuLabel,
  value,
  options,
  onSelect,
}: {
  menuLabel: string;
  value: string;
  options: readonly AnalyticsFilterViewOption[];
  onSelect: (id: string) => void;
}) {
  const name = useId();
  return (
    <fieldset className="grid gap-2 text-sm">
      <legend className="text-sm font-medium text-muted">{menuLabel}</legend>
      <div
        role="radiogroup"
        aria-label={menuLabel}
        className={FILTER_PILL_GROUP_CLS}
      >
        {options.map((opt) => {
          const selected = value === opt.id;
          return (
            <label
              key={opt.id}
              className={filterPillChipCls(selected)}
            >
              <input
                type="radio"
                name={name}
                className="peer sr-only"
                checked={selected}
                onChange={() => onSelect(opt.id)}
              />
              {opt.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function viewFilterTriggerLabel(viewFilter: AnalyticsFilterViewConfig): string {
  return (
    viewFilter.options.find((o) => o.id === viewFilter.value)?.label ??
    viewFilter.menuLabel
  );
}

function viewFilterIsActive(viewFilter: AnalyticsFilterViewConfig): boolean {
  const fallback = viewFilter.options[0]?.id;
  const inactive = viewFilter.defaultValue ?? fallback;
  return inactive != null && viewFilter.value !== inactive;
}

function DirectionRadios({
  direction,
  onSelect,
}: {
  direction: DirectionKey;
  onSelect: (next: DirectionKey) => void;
}) {
  return (
    <fieldset className="grid gap-2 text-sm">
      <legend className="text-sm font-medium text-muted">Direction</legend>
      <div
        role="radiogroup"
        aria-label="Direction"
        className={FILTER_PILL_GROUP_CLS}
      >
        {DIRECTION_OPTIONS.map((opt) => {
          const selected = direction === opt.value;
          return (
            <label
              key={opt.value}
              className={filterPillChipCls(selected)}
            >
              <input
                type="radio"
                name="analytics-direction"
                className="peer sr-only"
                checked={selected}
                onChange={() => onSelect(opt.value)}
              />
              {opt.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function RecurrenceRadios({
  recurrence,
  onSelect,
}: {
  recurrence: AnalyticsRecurrence;
  onSelect: (next: AnalyticsRecurrence) => void;
}) {
  return (
    <fieldset className="grid gap-2 text-sm">
      <legend className="text-sm font-medium text-muted">Recurrence</legend>
      <div
        role="radiogroup"
        aria-label="Recurrence"
        className={FILTER_PILL_GROUP_CLS}
      >
        {RECURRENCE_OPTIONS.map((opt) => {
          const selected = recurrence === opt.value;
          return (
            <label
              key={opt.value}
              className={filterPillChipCls(selected)}
            >
              <input
                type="radio"
                name="analytics-recurrence"
                className="peer sr-only"
                checked={selected}
                onChange={() => onSelect(opt.value)}
              />
              {opt.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

type AnalyticsFiltersFieldsProps = {
  value: AnalyticsFiltersValue;
  onChange: (next: AnalyticsFiltersValue) => void;
  workspaces: AnalyticsWorkspaceRow[];
  activeWorkspaceId: string;
  onWorkspaceChange: (workspaceId: string) => void;
  switchingWorkspace: boolean;
  userSub: string | undefined;
  accountItems: MultiSelectItem[];
  categoryItems: MultiSelectItem[];
  merchantItems: MultiSelectItem[];
  tagItems: MultiSelectItem[];
  recurrenceItems: MultiSelectItem[];
  direction: DirectionKey;
  setDirection: (next: DirectionKey) => void;
  setRecurrence: (next: AnalyticsRecurrence) => void;
  viewFilter?: AnalyticsFilterViewConfig;
};

/** Merchants / tags / recurrence — secondary chrome under More. */
function secondaryFiltersActive(value: AnalyticsFiltersValue): boolean {
  return (
    value.merchantIds.length > 0 ||
    value.tagIds.length > 0 ||
    value.recurrence !== "all" ||
    value.recurrenceSourceIds.length > 0
  );
}

function dateFiltersActive(value: AnalyticsFiltersValue): boolean {
  const defaults = defaultAnalyticsFilters();
  return (
    value.fromDate !== defaults.fromDate ||
    value.toDate !== defaults.toDate
  );
}

function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function AnalyticsFiltersDateFields({
  value,
  onChange,
  compact = false,
}: {
  value: AnalyticsFiltersValue;
  onChange: (next: AnalyticsFiltersValue) => void;
  compact?: boolean;
}) {
  if (compact) {
    const today = toLocalIsoDate(new Date());
    const last7Start = (() => {
      const d = new Date();
      d.setDate(d.getDate() - 6);
      return toLocalIsoDate(d);
    })();
    const last30Start = (() => {
      const d = new Date();
      d.setDate(d.getDate() - 29);
      return toLocalIsoDate(d);
    })();
    const thisMonthStart = (() => {
      const d = new Date();
      return toLocalIsoDate(new Date(d.getFullYear(), d.getMonth(), 1));
    })();
    const thisMonthEnd = (() => {
      const d = new Date();
      return toLocalIsoDate(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    })();

    const presets = [
      { id: "today", label: "Today", fromDate: today, toDate: today },
      { id: "7d", label: "Last 7d", fromDate: last7Start, toDate: today },
      {
        id: "month",
        label: "This month",
        fromDate: thisMonthStart,
        toDate: thisMonthEnd,
      },
      { id: "30d", label: "Last 30d", fromDate: last30Start, toDate: today },
    ] as const;

    return (
      <div className="space-y-3">
        <div
          role="group"
          aria-label="Quick date presets"
          className={FILTER_PILL_GROUP_CLS}
        >
          {presets.map((preset) => {
            const active =
              value.fromDate === preset.fromDate &&
              value.toDate === preset.toDate;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onChange({
                    ...value,
                    fromDate: preset.fromDate,
                    toDate: preset.toDate,
                  })
                }
                className={filterPillChipCls(active)}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="From">
            <input
              type="date"
              aria-label="From date"
              value={value.fromDate}
              onChange={(e) =>
                onChange({ ...value, fromDate: e.target.value })
              }
              className="h-9 w-full min-w-0 rounded-[var(--radius-sm)] border border-border bg-background px-3 py-1.5 text-sm tabular-nums text-foreground outline-none transition-[border-color,box-shadow] duration-150 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
            />
          </Field>
          <Field label="To">
            <input
              type="date"
              aria-label="To date"
              value={value.toDate}
              onChange={(e) => onChange({ ...value, toDate: e.target.value })}
              className="h-9 w-full min-w-0 rounded-[var(--radius-sm)] border border-border bg-background px-3 py-1.5 text-sm tabular-nums text-foreground outline-none transition-[border-color,box-shadow] duration-150 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
            />
          </Field>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr))]">
      <MoneyDateQuickPick
        legend="From"
        ariaLabel="From date"
        value={value.fromDate}
        onChange={(fromDate) => onChange({ ...value, fromDate })}
      />

      <MoneyDateQuickPick
        legend="To"
        ariaLabel="To date"
        value={value.toDate}
        onChange={(toDate) => onChange({ ...value, toDate })}
      />
    </div>
  );
}

function AnalyticsFiltersSecondaryFields({
  value,
  onChange,
  merchantItems,
  tagItems,
  recurrenceItems,
  direction,
  setRecurrence,
  compact = false,
}: Pick<
  AnalyticsFiltersFieldsProps,
  | "value"
  | "onChange"
  | "merchantItems"
  | "tagItems"
  | "recurrenceItems"
  | "direction"
  | "setRecurrence"
> & { compact?: boolean }) {
  return (
    <div
      className={cn(
        "grid gap-4",
        compact
          ? "grid-cols-1 sm:grid-cols-2"
          : "[grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr))]",
      )}
    >
      {compact ? (
        <Field label="Merchants">
          <FilterCheckboxList
            items={merchantItems}
            value={value.merchantIds}
            onChange={(next) => onChange({ ...value, merchantIds: next })}
            emptyHint="No merchants"
            aria-label="Filter by merchants"
          />
        </Field>
      ) : (
        <MoneyUsageMultiQuickPick
          legend="Merchants"
          ariaLabel="Filter by merchants"
          items={merchantItems.map(
            (i): UsageRankedItem => ({
              id: i.id,
              label: i.label,
              usageCount: 0,
            }),
          )}
          value={value.merchantIds}
          onChange={(next) => onChange({ ...value, merchantIds: next })}
          otherLabel="Other merchants"
          emptyMessage="No merchants"
        />
      )}

      <Field label="Tags" hint="Must have all selected">
        <FilterCheckboxList
          items={tagItems}
          value={value.tagIds}
          onChange={(next) => onChange({ ...value, tagIds: next })}
          emptyHint="No tags"
          aria-label="Filter by tags"
        />
      </Field>

      {direction === "transfer" ? null : (
        <>
          <div className="col-span-full">
            <RecurrenceRadios recurrence={value.recurrence} onSelect={setRecurrence} />
          </div>
          {value.recurrence !== "one-time" ? (
            <Field label="Recurrence templates">
              {compact ? (
                <FilterCheckboxList
                  items={recurrenceItems}
                  value={value.recurrenceSourceIds}
                  onChange={(next) =>
                    onChange({
                      ...value,
                      recurrenceSourceIds: next,
                      recurrence:
                        next.length > 0 && value.recurrence === "all"
                          ? "recurring"
                          : value.recurrence,
                    })
                  }
                  emptyHint="No recurring templates"
                  searchPlaceholder="Search templates…"
                  aria-label="Filter by recurrence templates"
                />
              ) : (
                <MultiSelect
                  items={recurrenceItems}
                  value={value.recurrenceSourceIds}
                  onChange={(next) =>
                    onChange({
                      ...value,
                      recurrenceSourceIds: next,
                      recurrence:
                        next.length > 0 && value.recurrence === "all"
                          ? "recurring"
                          : value.recurrence,
                    })
                  }
                  placeholder="All recurring"
                  aria-label="Filter by recurrence templates"
                  disablePortal={compact}
                />
              )}
            </Field>
          ) : null}
        </>
      )}
    </div>
  );
}

export function AnalyticsFiltersBar({
  viewFilter,
  value,
  onChange,
  onApply,
  onReset,
  applying,
  dirty,
  accounts,
  categories,
  merchants,
  tags,
  recurrenceTemplates,
  workspaces,
  activeWorkspaceId,
  onWorkspaceChange,
  switchingWorkspace,
  userSub,
  onAdvancedFiltersNeeded,
  extraActions,
}: {
  /** Immediate-apply view switch (ledger scope, Activity/Portfolio, …). */
  viewFilter?: AnalyticsFilterViewConfig;
  value: AnalyticsFiltersValue;
  onChange: (next: AnalyticsFiltersValue) => void;
  onApply: () => void;
  onReset: () => void;
  applying: boolean;
  dirty: boolean;
  accounts: AnalyticsLookupAccount[];
  categories: MoneyCategoryRow[];
  merchants: AnalyticsLookupMerchant[];
  tags: AnalyticsLookupTag[];
  recurrenceTemplates: AnalyticsLookupRecurrence[];
  workspaces: AnalyticsWorkspaceRow[];
  activeWorkspaceId: string;
  onWorkspaceChange: (workspaceId: string) => void;
  switchingWorkspace: boolean;
  userSub: string | undefined;
  /** Fires once when Date/Merchants/Tags/Recurrence (More) is opened. */
  onAdvancedFiltersNeeded?: () => void;
  /** Optional actions rendered right after Reset (e.g. Select, Export CSV). */
  extraActions?: ReactNode;
}) {
  const { formatDate } = useFormatDate();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [morePanelMounted, setMorePanelMounted] = useState(false);
  const advancedFiltersSignaled = useRef(false);
  const categoryById = useMemo(() => moneyCategoryById(categories), [categories]);
  const categoryGroupsByKind = useMemo(
    () => moneyCategoryGroupsByKind(categories),
    [categories],
  );
  const direction = deriveDirection(value.kinds);

  useEffect(() => {
    if (advancedFiltersSignaled.current) return;
    if (!morePanelMounted) return;
    advancedFiltersSignaled.current = true;
    onAdvancedFiltersNeeded?.();
  }, [morePanelMounted, onAdvancedFiltersNeeded]);

  const accountItems = useMemo<MultiSelectItem[]>(
    () => accounts.map((a) => ({ id: a.id, label: a.name })),
    [accounts],
  );

  const merchantItems = useMemo<MultiSelectItem[]>(
    () => merchants.map((m) => ({ id: m.id, label: m.name })),
    [merchants],
  );

  const tagItems = useMemo<MultiSelectItem[]>(
    () => tags.map((t) => ({ id: t.id, label: t.name })),
    [tags],
  );

  const recurrenceItems = useMemo<MultiSelectItem[]>(
    () => recurrenceTemplates.map((r) => ({ id: r.id, label: r.name })),
    [recurrenceTemplates],
  );

  const categoryItems = useMemo<MultiSelectItem[]>(() => {
    const result: MultiSelectItem[] = [];
    for (const kindGroup of categoryGroupsByKind) {
      if (direction === "expense" && kindGroup.kind !== "expense") continue;
      if (direction === "income" && kindGroup.kind !== "income") continue;
      const grouped: MultiSelectItem[] = [];
      const ungrouped: MultiSelectItem[] = [];
      for (const g of kindGroup.groups) {
        if (g.type === "single") {
          ungrouped.push({
            id: g.category.id,
            label: moneyCategoryLabel(g.category, categoryById),
          });
        } else {
          grouped.push({ id: g.parent.id, label: g.parent.name });
          for (const c of g.children) {
            grouped.push({ id: c.id, label: c.name });
          }
        }
      }
      result.push(...grouped, ...ungrouped);
    }
    return result;
  }, [categoryGroupsByKind, categoryById, direction]);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);
  const workspaceLabel = activeWorkspace
    ? workspaceOptionLabel(activeWorkspace, userSub)
    : "Workspace";

  const dateLabel = `${formatDate(value.fromDate, { omitYear: true }) || "—"} – ${formatDate(value.toDate, { omitYear: true }) || "—"}`;

  const directionLabel =
    direction === "all"
      ? "Direction"
      : (DIRECTION_OPTIONS.find((o) => o.value === direction)?.label ??
        "Direction");

  const secondaryActive = secondaryFiltersActive(value);
  const datesActive = dateFiltersActive(value);
  const showDesktopMorePanel = openMenu === "more" || morePanelMounted;

  const setDirection = (next: DirectionKey) => {
    if (next === "all") {
      onChange({ ...value, kinds: [] });
    } else if (next === "transfer") {
      onChange({
        ...value,
        kinds: [next],
        categoryIds: [],
        recurrence: "all",
        recurrenceSourceIds: [],
      });
    } else {
      const filteredCategories = value.categoryIds.filter((id) => {
        const cat = categoryById.get(id);
        if (!cat) return false;
        return cat.kind === next;
      });
      onChange({
        ...value,
        kinds: [next],
        categoryIds: filteredCategories,
      });
    }
  };

  const setRecurrence = (next: AnalyticsRecurrence) => {
    onChange({
      ...value,
      recurrence: next,
      recurrenceSourceIds: next === "one-time" ? [] : value.recurrenceSourceIds,
    });
  };

  const secondaryFieldsProps = {
    value,
    onChange,
    merchantItems,
    tagItems,
    recurrenceItems,
    direction,
    setRecurrence,
  };

  const onOpenMenu = (id: string | null) => {
    if (id === "more") {
      setMorePanelMounted(true);
      if (!advancedFiltersSignaled.current) {
        advancedFiltersSignaled.current = true;
        onAdvancedFiltersNeeded?.();
      }
    }
    setOpenMenu(id);
  };

  const activeTrayTitle =
    openMenu === "view"
      ? (viewFilter?.menuLabel ?? "View")
      : openMenu === "workspace"
        ? "Workspace"
        : openMenu === "direction"
          ? "Direction"
          : openMenu === "accounts"
            ? "Accounts"
            : openMenu === "categories"
              ? "Categories"
              : openMenu === "dates"
                ? "Date range"
                : openMenu === "more"
                  ? "More filters"
                  : "";

  return (
    <section
      className={cn("@container min-w-0 fx-fade-in")}
      aria-label="Analytics filters"
    >
      <MoneyFilterToolbar>
        {viewFilter ? (
          <FilterPillTrigger
            id="view"
            label={viewFilterTriggerLabel(viewFilter)}
            isActive={viewFilterIsActive(viewFilter)}
            openMenu={openMenu}
            onOpenMenu={onOpenMenu}
          />
        ) : null}
        {workspaces.length > 1 ? (
          <FilterPillTrigger
            id="workspace"
            label={workspaceLabel}
            openMenu={openMenu}
            onOpenMenu={onOpenMenu}
          />
        ) : null}

        <FilterPillTrigger
          id="direction"
          label={directionLabel}
          isActive={direction !== "all"}
          openMenu={openMenu}
          onOpenMenu={onOpenMenu}
        />

        <FilterPillTrigger
          id="accounts"
          label="Accounts"
          activeCount={value.accountIds.length}
          openMenu={openMenu}
          onOpenMenu={onOpenMenu}
        />

        {direction === "transfer" ? null : (
          <FilterPillTrigger
            id="categories"
            label="Categories"
            activeCount={value.categoryIds.length}
            openMenu={openMenu}
            onOpenMenu={onOpenMenu}
          />
        )}

        <FilterPillTrigger
          id="dates"
          label={dateLabel}
          isActive={datesActive}
          openMenu={openMenu}
          onOpenMenu={onOpenMenu}
        />

        <FilterPillTrigger
          id="more"
          label="More"
          isActive={secondaryActive}
          openMenu={openMenu}
          onOpenMenu={onOpenMenu}
        />

        <div className="ms-auto flex flex-wrap items-center gap-1 border-s border-border ps-2">
          {dirty || applying ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="min-h-9"
              onClick={() => {
                onApply();
                setOpenMenu(null);
              }}
              disabled={applying}
            >
              {applying ? "Loading…" : "Apply"}
            </Button>
          ) : null}
          <button
            type="button"
            onClick={onReset}
            disabled={applying}
            className="fx-press inline-flex min-h-9 items-center rounded-[var(--radius-sm)] px-2.5 text-sm font-medium text-muted transition-colors hover:text-foreground disabled:opacity-50"
          >
            Reset
          </button>
          {extraActions}
        </div>
      </MoneyFilterToolbar>

      {openMenu ? (
        <div
          id={`analytics-filter-tray-${openMenu}`}
          className="mt-3 overflow-clip rounded-[var(--radius-md)] border border-border bg-background/60 fx-fade-in"
        >
          <div className="flex items-center justify-between border-b border-border bg-surface/95 px-3 py-2 text-sm font-medium">
            <span className="text-muted">{activeTrayTitle}</span>
            <button
              type="button"
              onClick={() => setOpenMenu(null)}
              className="fx-press text-sm font-medium text-muted transition-colors hover:text-foreground"
            >
              Done
            </button>
          </div>
          <div className="p-3">
            {openMenu === "view" && viewFilter ? (
              <FilterViewRadios
                menuLabel={viewFilter.menuLabel}
                value={viewFilter.value}
                options={viewFilter.options}
                onSelect={(id) => {
                  viewFilter.onChange(id);
                  setOpenMenu(null);
                }}
              />
            ) : null}

            {openMenu === "workspace" && workspaces.length > 1 ? (
              <div className="max-w-xs space-y-2">
                <Field label="Workspace">
                  <Select
                    value={activeWorkspaceId}
                    disabled={workspaces.length === 0 || switchingWorkspace}
                    className="h-9 rounded-[var(--radius-sm)] px-3 py-1.5 text-sm"
                    onChange={(e) => {
                      const next = e.target.value;
                      if (!next || next === activeWorkspaceId) return;
                      onWorkspaceChange(next);
                      setOpenMenu(null);
                    }}
                  >
                    {workspaces.map((w) => (
                      <option key={w.id} value={w.id}>
                        {workspaceOptionLabel(w, userSub)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <p className="text-sm text-muted">
                  Workspace switches immediately.
                </p>
              </div>
            ) : null}

            {openMenu === "direction" ? (
              <DirectionRadios direction={direction} onSelect={setDirection} />
            ) : null}

            {openMenu === "accounts" ? (
              <FilterCheckboxList
                items={accountItems}
                value={value.accountIds}
                onChange={(next) => onChange({ ...value, accountIds: next })}
                emptyHint="No accounts"
                searchPlaceholder="Search accounts…"
                aria-label="Filter by accounts"
              />
            ) : null}

            {openMenu === "categories" && direction !== "transfer" ? (
              <FilterCheckboxList
                items={categoryItems}
                value={value.categoryIds}
                onChange={(next) => onChange({ ...value, categoryIds: next })}
                emptyHint="No categories"
                searchPlaceholder="Search categories…"
                aria-label="Filter by categories"
              />
            ) : null}

            {openMenu === "dates" ? (
              <AnalyticsFiltersDateFields
                value={value}
                onChange={onChange}
                compact
              />
            ) : null}

            {openMenu === "more" && showDesktopMorePanel ? (
              <AnalyticsFiltersSecondaryFields
                {...secondaryFieldsProps}
                compact
              />
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}

export type InsightsDateRangeValue = {
  fromDate: string;
  toDate: string;
};

/** Optional Accounts-style multi-select menu on the Insights date toolbar. */
export type InsightsMultiSelectFilter = {
  id: string;
  label: string;
  legend: string;
  ariaLabel: string;
  items: readonly { id: string; label: string }[];
  value: string[];
  onChange: (next: string[]) => void;
  otherLabel?: string;
  emptyMessage?: string;
};

/** Date Insights toolbar (Investments / Loans / Baby). Optional multi-selects mirror Money Accounts. */
export function InsightsDateRangeFiltersBar({
  value,
  onChange,
  onApply,
  onReset,
  applying,
  dirty,
  labels,
  multiSelectFilters = [],
}: {
  value: InsightsDateRangeValue;
  onChange: (next: InsightsDateRangeValue) => void;
  onApply: () => void;
  onReset: () => void;
  applying: boolean;
  dirty: boolean;
  /** Optional locale strings (Baby VI); defaults keep Money English chrome. */
  labels?: {
    apply?: string;
    applyFilters?: string;
    reset?: string;
    applying?: string;
  };
  /** Extra FilterMenus (e.g. Baby Care = Feed/Sleep/Diaper), same pattern as Money Accounts. */
  multiSelectFilters?: readonly InsightsMultiSelectFilter[];
}) {
  const { formatDate } = useFormatDate();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const defaults = defaultAnalyticsFilters();
  const dateActive =
    value.fromDate !== defaults.fromDate || value.toDate !== defaults.toDate;
  const multiActive = multiSelectFilters.some((f) => f.value.length > 0);
  const dateLabel = `${formatDate(value.fromDate, { omitYear: true }) || "—"} – ${formatDate(value.toDate, { omitYear: true }) || "—"}`;
  const applyLabel = labels?.apply ?? "Apply";
  const resetLabel = labels?.reset ?? "Reset";
  const applyingLabel = labels?.applying ?? "Loading…";
  const mobileApplyLabel = applying
    ? applyingLabel
    : (labels?.applyFilters ?? "Apply filters");
  const desktopApplyLabel = applying ? applyingLabel : applyLabel;

  const dateFields = (
    <div className="grid gap-4">
      <MoneyDateQuickPick
        legend="From"
        ariaLabel="From date"
        value={value.fromDate}
        onChange={(fromDate) => onChange({ ...value, fromDate })}
      />
      <MoneyDateQuickPick
        legend="To"
        ariaLabel="To date"
        value={value.toDate}
        onChange={(toDate) => onChange({ ...value, toDate })}
      />
    </div>
  );

  const multiSelectFields = multiSelectFilters.map((filter) => (
    <MoneyUsageMultiQuickPick
      key={filter.id}
      legend={filter.legend}
      ariaLabel={filter.ariaLabel}
      items={filter.items.map(
        (i): UsageRankedItem => ({
          id: i.id,
          label: i.label,
          usageCount: 0,
        }),
      )}
      value={filter.value}
      onChange={filter.onChange}
      otherLabel={filter.otherLabel ?? "Other"}
      emptyMessage={filter.emptyMessage ?? "No options"}
    />
  ));

  return (
    <section className={cn("@container fx-fade-in")} aria-label="Insights filters">
      <div className="w-full @md:hidden">
        <Button
          type="button"
          variant="secondary"
          className="w-full justify-between"
          onClick={() => setMobileFiltersOpen(true)}
          trailing={
            dirty || dateActive || multiActive ? (
              <span className="size-1.5 rounded-full bg-accent/70" aria-hidden />
            ) : null
          }
        >
          Filter · {dateLabel}
          {dirty ? (
            <span className="sr-only">Unapplied filter changes</span>
          ) : null}
        </Button>
      </div>

      {mobileFiltersOpen ? (
        <Modal
          open
          onClose={() => setMobileFiltersOpen(false)}
          bare
          labelledBy="insights-date-filters-modal-heading"
        >
          <div className="fx-fade-in min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-4 sm:p-6">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h3
                  id="insights-date-filters-modal-heading"
                  className="font-display text-lg font-medium tracking-tight"
                >
                  Filters
                </h3>
                <p className="mt-1 text-sm text-muted">{dateLabel}</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
              >
                ✕
              </Button>
            </div>
            <div className="mt-4 space-y-4">
              {dateFields}
              {multiSelectFields}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="primary"
                onClick={() => {
                  onApply();
                  setMobileFiltersOpen(false);
                }}
                disabled={applying || !dirty}
              >
                {mobileApplyLabel}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={onReset}
                disabled={applying}
              >
                {resetLabel}
              </Button>
              {dirty ? (
                <span className="text-sm text-muted fx-fade-in">
                  Unapplied changes — tap Apply to update totals and table.
                </span>
              ) : null}
            </div>
          </div>
        </Modal>
      ) : null}

      <MoneyFilterToolbar className="mt-3 hidden @md:flex">
        <FilterMenu
          id="date"
          label={dateLabel}
          isActive={dateActive}
          openMenu={openMenu}
          onOpenMenu={setOpenMenu}
          panelClassName="min-w-[min(100vw-2rem,22rem)]"
        >
          {dateFields}
        </FilterMenu>
        {multiSelectFilters.map((filter) => (
          <FilterMenu
            key={filter.id}
            id={filter.id}
            label={filter.label}
            activeCount={filter.value.length}
            openMenu={openMenu}
            onOpenMenu={setOpenMenu}
            panelClassName="min-w-[min(100vw-2rem,22rem)]"
          >
            <MoneyUsageMultiQuickPick
              legend={filter.legend}
              ariaLabel={filter.ariaLabel}
              items={filter.items.map(
                (i): UsageRankedItem => ({
                  id: i.id,
                  label: i.label,
                  usageCount: 0,
                }),
              )}
              value={filter.value}
              onChange={filter.onChange}
              otherLabel={filter.otherLabel ?? "Other"}
              emptyMessage={filter.emptyMessage ?? "No options"}
            />
          </FilterMenu>
        ))}
        <div className="ms-2 flex shrink-0 items-center gap-2 border-s border-border ps-3">
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              onApply();
              setOpenMenu(null);
            }}
            disabled={applying || !dirty}
          >
            {desktopApplyLabel}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onReset}
            disabled={applying}
          >
            {resetLabel}
          </Button>
        </div>
      </MoneyFilterToolbar>
    </section>
  );
}

/**
 * A single View filter menu (Activity / Portfolio, etc.) for pages
 * without the full analytics filter bar.
 */
export function MoneyViewFiltersBar({
  viewFilter,
}: {
  viewFilter: AnalyticsFilterViewConfig;
}) {
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  return (
    <section
      className={cn("@container fx-fade-in")}
      aria-label={`${viewFilter.menuLabel} filters`}
    >
      <MoneyFilterToolbar aria-label={viewFilter.menuLabel}>
        <FilterMenu
          id="view"
          label={viewFilterTriggerLabel(viewFilter)}
          isActive={viewFilterIsActive(viewFilter)}
          openMenu={openMenu}
          onOpenMenu={setOpenMenu}
        >
          <FilterViewRadios
            menuLabel={viewFilter.menuLabel}
            value={viewFilter.value}
            options={viewFilter.options}
            onSelect={(id) => {
              viewFilter.onChange(id);
              setOpenMenu(null);
            }}
          />
        </FilterMenu>
      </MoneyFilterToolbar>
    </section>
  );
}

/** @deprecated Use AnalyticsFiltersBar instead. */
export const AnalyticsFilters = AnalyticsFiltersBar;

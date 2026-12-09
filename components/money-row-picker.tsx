"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  MoneyFilterChevron,
  MoneyPickerCheck,
  moneyFilterPillCls,
  moneyFilterTrayCls,
  moneyFilterTrayDoneCls,
  moneyFilterTrayHeaderCls,
} from "@/components/money-filter-chrome";
import { Button, buttonClassName } from "@/components/ui/button";
import { MoneyPickerLabel } from "@/components/money-picker-panel";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { moneyCompactChipCls, moneyCompactChipHeightCls, moneyQuickPickGroupCls } from "@/lib/money-quick-pick-chip-cls";
import { moneyPickerGroups, type MoneyPickerKind, type MoneyPickerRow } from "@/lib/money-row-picker";

const pickerLabel = { category: "Categories", account: "Accounts", merchant: "Merchants", option: "Options" };

function readRecent(kind: MoneyPickerKind): string[] {
  try {
    return window.sessionStorage.getItem(`money-picker-recent-${kind}`)?.split(",") ?? [];
  } catch {
    return [];
  }
}

function rememberChoice(kind: MoneyPickerKind, id: string) {
  if (!id || kind === "account" || kind === "option") return;
  try {
    const recent = [id, ...readRecent(kind).filter((previous) => previous !== id)].slice(0, 12);
    window.sessionStorage.setItem(`money-picker-recent-${kind}`, recent.join(","));
  } catch {
    // Selection still works when browser storage is unavailable.
  }
}

export type MoneyRowPickerProps = {
  kind: MoneyPickerKind;
  label: string;
  rows: readonly MoneyPickerRow[];
  selectedId: string;
  onSelect: (id: string) => void;
  trigger?: ReactNode;
  triggerLabel?: string;
  compact?: boolean;
  appearance?: "filter";
  alwaysSearch?: boolean;
  alwaysOpen?: boolean;
  loading?: boolean;
  searchPlaceholder?: string;
  disabled?: boolean;
  emptyMessage?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function MoneyRowPicker({
  kind,
  label,
  rows,
  selectedId,
  onSelect,
  trigger,
  triggerLabel,
  compact,
  appearance,
  alwaysSearch = false,
  alwaysOpen = false,
  loading = false,
  searchPlaceholder,
  disabled,
  emptyMessage = "No options yet.",
  open: controlledOpen,
  onOpenChange,
}: MoneyRowPickerProps) {
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const [localOpen, setLocalOpen] = useState(false);
  const open = alwaysOpen || (controlledOpen ?? localOpen);
  const filterStyle = appearance === "filter";
  const setOpen = onOpenChange ?? setLocalOpen;

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  const selectedRow = rows.find((row) => row.id === selectedId);
  const value = trigger ?? (selectedRow && filterStyle && kind === "category"
    ? <MoneyPickerLabel label={selectedRow.label} description={selectedRow.group} />
    : selectedRow?.label ?? `Select ${label.toLowerCase()}`);
  return (
    <>
      {!alwaysOpen && <button
        ref={button}
        type="button"
        aria-label={triggerLabel ?? label}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        disabled={disabled}
        className={filterStyle
          ? cn(moneyFilterPillCls(open), "min-w-0 w-fit disabled:opacity-50")
          : compact
          ? cn(moneyCompactChipCls(open), "min-w-0 max-w-48 disabled:opacity-50")
          : buttonClassName({
              variant: "secondary",
              size: "sm",
              className: cn("min-h-11 w-full min-w-0 justify-start", open && "border-accent bg-accent/10 text-accent"),
            })}
        onClick={() => setOpen(!open)}
      >
        <span className="min-w-0 truncate">{value}</span>
        {filterStyle && <MoneyFilterChevron open={open} className="text-muted" />}
      </button>}
      {open && (
        <PickerRows
          kind={kind}
          label={label}
          panelId={panelId}
          compact={compact}
          filterStyle={filterStyle}
          alwaysSearch={alwaysSearch}
          alwaysOpen={alwaysOpen}
          loading={loading}
          searchPlaceholder={searchPlaceholder}
          rows={rows}
          selectedId={selectedId}
          close={close}
          emptyMessage={emptyMessage}
          pick={(id) => {
            rememberChoice(kind, id);
            onSelect(id);
            if (!alwaysOpen) close();
          }}
        />
      )}
    </>
  );
}

function PickerRows({
  kind, label, panelId, compact, filterStyle, alwaysSearch, alwaysOpen, loading, searchPlaceholder, rows, selectedId, close, pick, emptyMessage,
}: {
  kind: MoneyPickerKind;
  label: string;
  panelId: string;
  compact?: boolean;
  filterStyle: boolean;
  alwaysSearch: boolean;
  alwaysOpen: boolean;
  loading: boolean;
  searchPlaceholder?: string;
  rows: readonly MoneyPickerRow[];
  selectedId: string;
  close: () => void;
  pick: (id: string) => void;
  emptyMessage: string;
}) {
  const listId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(selectedId);
  const [recentIds] = useState(() => readRecent(kind));
  const groups = moneyPickerGroups(rows, selectedId, query, kind, recentIds);
  const fixed = groups[0]?.items[0]?.id === "" ? groups[0].items[0] : undefined;
  const resultGroups = fixed ? groups.slice(1) : groups;
  const results = resultGroups.flatMap((group) => group.items);
  const options = fixed ? [fixed, ...results] : results;
  const active = options.findIndex((row) => row.id === activeId);
  const searchLabel = searchPlaceholder?.replace(/…$/, "") ?? `Search ${pickerLabel[kind].toLowerCase()}`;
  const showSearch = alwaysSearch || kind !== "account" || rows.length > 6;
  const optionId = (id: string) => `${listId}-${encodeURIComponent(id)}`;

  useEffect(() => {
    if (alwaysOpen) return;
    const frame = requestAnimationFrame(() => (panel.current?.querySelector("input") ?? list.current)?.focus());
    return () => cancelAnimationFrame(frame);
  }, [alwaysOpen]);

  function handleKey(event: KeyboardEvent) {
    if (event.key === "Escape") {
      if (alwaysOpen) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "Enter") {
      event.preventDefault();
      const choice = options[active] ?? results[0] ?? (!query ? fixed : undefined);
      if (choice) pick(choice.id);
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && options.length) {
      event.preventDefault();
      const next = active === -1
        ? (event.key === "ArrowDown" ? 0 : options.length - 1)
        : Math.max(0, Math.min(options.length - 1, active + (event.key === "ArrowDown" ? 1 : -1)));
      setActiveId(options[next].id);
      document.getElementById(optionId(options[next].id))?.scrollIntoView({ block: "nearest" });
    }
  }

  function renderRow(row: MoneyPickerRow) {
    const selected = row.id === selectedId;
    return (
      <div key={row.id} id={optionId(row.id)} role="option" aria-selected={selected}
        onMouseDown={(event) => event.preventDefault()} onClick={() => {
          setActiveId(row.id);
          pick(row.id);
        }}
        className={cn(
          filterStyle
            ? cn(moneyCompactChipCls(selected), "cursor-pointer gap-2")
            : cn(
                "grid min-h-11 cursor-pointer grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-sm transition-colors hover:bg-muted-surface fx-press",
                selected && "bg-accent/10 text-accent",
              ),
          activeId === row.id && "ring-1 ring-inset ring-ring",
        )}>
        <MoneyPickerCheck selected={selected} compact={filterStyle} />
        {kind === "merchant" ? <span className="min-w-0 break-words">{row.label}</span> : (
          <MoneyPickerLabel
            label={row.label}
            description={kind === "category" ? row.group : undefined}
            stacked={!filterStyle}
          />
        )}
        {row.detail && <span className="text-end text-[0.875em] font-normal text-muted">{row.detail}</span>}
      </div>
    );
  }

  return (
    <div
      ref={panel}
      id={panelId}
      role="group"
      aria-label={`${label} picker`}
      aria-busy={loading || undefined}
      className={cn(
        "flex min-w-0 flex-col",
        filterStyle ? moneyFilterTrayCls : "rounded-[var(--radius-md)] border border-border bg-muted-surface/50 p-3",
        compact && "order-last basis-full",
      )}
      onKeyDown={(event) => {
        if (event.key === "Escape") handleKey(event);
      }}
    >
      <div className={filterStyle ? moneyFilterTrayHeaderCls : "mb-2 flex shrink-0 items-center justify-between gap-2"}>
        <h2 className={filterStyle ? "text-sm font-medium text-muted" : "text-sm font-semibold"}>{label}</h2>
        {!alwaysOpen && (filterStyle
          ? <button type="button" className={moneyFilterTrayDoneCls} onClick={close}>Done</button>
          : <Button type="button" variant="ghost" size="sm" onClick={close}>Close</Button>)}
      </div>
      <div className={filterStyle ? "grid gap-2 p-3" : "contents"}>
        {showSearch && (
          <Input role="combobox" aria-autocomplete="list" aria-expanded
            aria-controls={listId} aria-activedescendant={active === -1 ? undefined : optionId(options[active].id)}
            aria-label={searchLabel}
            placeholder={`${searchLabel}…`}
            disabled={loading}
            value={query} onChange={(event) => {
              const value = event.target.value;
              setQuery(value);
              setActiveId(moneyPickerGroups(rows, selectedId, value, kind).flatMap((group) => group.items)
                .find((row) => row.id !== "")?.id ?? null);
            }} onKeyDown={handleKey} className={filterStyle ? undefined : "mb-2 shrink-0"} />
        )}
        <div ref={list} id={listId} role="listbox" aria-label={pickerLabel[kind]}
          tabIndex={showSearch ? undefined : 0}
          aria-activedescendant={!showSearch && active !== -1 ? optionId(options[active].id) : undefined}
          onKeyDown={handleKey}
          className={cn(
            "max-h-64 overflow-y-auto overscroll-contain rounded-[var(--radius-sm)] focus-visible:outline focus-visible:outline-ring",
            fixed && !filterStyle && "scroll-pt-12",
          )}>
          {loading ? (
            <div className={moneyQuickPickGroupCls} aria-hidden>
              {["w-24", "w-20"].map((width) => (
                <Skeleton key={width} className={cn(moneyCompactChipHeightCls, width, "rounded-[var(--radius-sm)]")} />
              ))}
            </div>
          ) : filterStyle ? (
            options.length > 0 && <div className={moneyQuickPickGroupCls}>{options.map(renderRow)}</div>
          ) : (
            <>
              {fixed && <div className="sticky top-0 z-10 bg-muted-surface pb-1">{renderRow(fixed)}</div>}
              {resultGroups.map((group) => (
                <div key={group.label ?? "results"} role="group" aria-label={group.label} className="pb-1">
                  {group.label && <div aria-hidden className={cn("px-2 py-1 text-sm font-medium text-muted", kind === "account" && "capitalize")}>{group.label}</div>}
                  {group.items.map(renderRow)}
                </div>
              ))}
            </>
          )}
        </div>
        {!loading && results.length === 0 && (
          <p role="status" className="px-2 py-2 text-sm text-muted">
            {query.trim() ? "No matching choices." : emptyMessage}
          </p>
        )}
      </div>
    </div>
  );
}

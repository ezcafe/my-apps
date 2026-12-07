"use client";

import { MONEY_RECORD_SURFACE, MONEY_RECORD_HEADER, MONEY_RECORD_LIST, MONEY_RECORD_ROW } from "@/lib/money-record-styles";

import { MoneyWidgetFiltersButton } from "@/components/money-widget-filters-button";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AnalyticsFiltersValue,
  AnalyticsFilterViewConfig,
  AnalyticsLookupAccount,
  AnalyticsLookupMerchant,
  AnalyticsLookupRecurrence,
  AnalyticsWorkspaceRow,
} from "@/components/analytics-filters";
import { AnalyticsPeriodChip } from "@/components/analytics-period-chip";
import { resolveQueryFilterLabels } from "@/lib/money-active-filter-summary";
import { AnalyticsEmptyState } from "@/components/analytics-empty-state";
import { MoneyTransactionStreamSkeleton } from "@/components/money-analytics-skeleton";
import { useNotify } from "@/components/notification-provider";
import { useTheme } from "@/components/theme-provider";
import { TransactionEditFormLazy } from "@/components/transaction-edit-form-lazy";
import { TransactionSelectionBar } from "@/components/transaction-selection-bar";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { MoneyChipSelect } from "@/components/money-chip-select";
import { cn } from "@/lib/cn";
import { formatCompactMinor, formatMinor } from "@/lib/format-money";
import { moneyGraphQLRequest } from "@/lib/gql-client";
import {
  categoriesOfKind,
  moneyCategoryById,
  moneyCategoryLabel,
  type MoneyCategoryRow,
} from "@/lib/money-category-ui";
import { moneyFullEditHistoryUrl, moneyHomeUrl, moneyTransactionEditUrl, resolveMoneyEditReturn } from "@/lib/money-home-url";
import { MONEY_COLD_INSIGHTS_TRANSACTIONS_EMPTY } from "@/lib/money-cold-path-copy";
import {
  MONEY_TRANSACTION_DELETE_MUTATION,
  MONEY_TRANSACTION_UPDATE_MUTATION,
} from "@/lib/money-gql-documents";
import type { MoneyLedgerEmptyState } from "@/lib/money-ledger-presets";
import {
  invalidateMoneyTransactionQueries,
  moneyTransactionsQueryOptions,
  moneyTransactionQueryOptions,
} from "@/lib/money-query-options";
import { moneyCompactChipCls, moneyQuickPickChipCls } from "@/lib/money-quick-pick-chip-cls";
import {
  filterStreamMode,
  groupTransactionsByDate,
  type StreamFilterMode,
} from "@/lib/money-stream-group";
import { colorByIndex } from "@/lib/theme-chart-palette";
import { useInViewOnce } from "@/lib/use-in-view-once";
import { queryErrorMessage, toUserFacingMessage } from "@/lib/user-facing-error";

const AnalyticsFiltersBar = dynamic(
  () =>
    import("@/components/analytics-filters").then((m) => ({
      default: m.AnalyticsFiltersBar,
    })),
  { ssr: false },
);

const TransactionBulkEditModal = dynamic(
  () =>
    import("@/components/transaction-bulk-edit-modal").then((m) => ({
      default: m.TransactionBulkEditModal,
    })),
  { ssr: false },
);

export type MoneyStreamFiltersProps = {
  viewFilter?: AnalyticsFilterViewConfig;
  value: AnalyticsFiltersValue;
  onChange: (next: AnalyticsFiltersValue) => void;
  onApply: () => void;
  onReset: () => void;
  applying: boolean;
  dirty: boolean;
  activeCount: number;
  canReset?: boolean;
  merchants: AnalyticsLookupMerchant[];
  recurrenceTemplates: AnalyticsLookupRecurrence[];
  workspaces: AnalyticsWorkspaceRow[];
  onWorkspaceChange: (workspaceId: string) => void;
  switchingWorkspace: boolean;
  userSub?: string;
  onAdvancedFiltersNeeded?: () => void;
};

type DeleteConfirmState =
  | { mode: "single"; rowId: string; label: string }
  | { mode: "bulk"; ids: string[] }
  | null;

const STREAM_MODES: ReadonlyArray<{ id: StreamFilterMode; label: string }> = [
  { id: "all", label: "All" },
  { id: "needs_review", label: "Needs Review" },
  { id: "recurring", label: "Recurring" },
];

export function MoneyTransactionStream({
  filterQuery,
  activeWorkspaceId,
  accounts,
  categories,
  tags = [],
  currency,
  deferFetchUntilVisible = false,
  compact = false,
  emptyState,
  filters,
  onExportCsv,
  beforeRecords,
  scopeCaption,
  syncEditUrl = false,
  editId: linkedEditId,
  editReturnTo,
}: {
  filterQuery: string;
  activeWorkspaceId: string;
  accounts: AnalyticsLookupAccount[];
  categories: MoneyCategoryRow[];
  tags?: { id: string; name: string }[];
  currency: string;
  deferFetchUntilVisible?: boolean;
  compact?: boolean;
  emptyState?: MoneyLedgerEmptyState;
  filters?: MoneyStreamFiltersProps;
  onExportCsv?: () => void;
  beforeRecords?: ReactNode;
  scopeCaption?: ReactNode;
  syncEditUrl?: boolean;
  editId?: string;
  editReturnTo?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const rowEditReturnTo = pathname === "/money" ? undefined : pathname;
  const queryClient = useQueryClient();
  const notify = useNotify();
  const { resolved, style } = useTheme();
  const { ref: viewportRef, isInView } = useInViewOnce();

  const modeGroupName = useId();
  const [mode, setMode] = useState<StreamFilterMode>("all");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [localEditId, setLocalEditId] = useState<string | null>(null);
  const [dismissedLinkedEditId, setDismissedLinkedEditId] = useState<string>();
  const editHistory = useRef<{ id: string; href: string } | null>(null);
  const editId = localEditId ?? (linkedEditId === dismissedLinkedEditId ? undefined : linkedEditId);

  useEffect(() => {
    if (!syncEditUrl) return;
    const restoreEditor = () => {
      const entry = editHistory.current;
      const { pathname, search, hash } = window.location;
      const currentUrl = pathname + search + hash;
      setLocalEditId(entry && currentUrl === entry.href ? entry.id : null);
    };
    window.addEventListener("popstate", restoreEditor);
    return () => window.removeEventListener("popstate", restoreEditor);
  }, [syncEditUrl]);

  const openEdit = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (event.defaultPrevented || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    setLocalEditId(id);
    const href = syncEditUrl && moneyFullEditHistoryUrl(new URL(window.location.href), id);
    if (!href) return;
    editHistory.current = { id, href };
    if (localEditId || linkedEditId) window.history.replaceState(null, "", href);
    else window.history.pushState(null, "", href);
  };
  const [busyId, setBusyId] = useState<string | null>(null);
  const currentPageScope = JSON.stringify([activeWorkspaceId, filterQuery]);
  const [pageScope, setPageScope] = useState(currentPageScope);
  const [requestedPage, setPage] = useState(1);
  const page = pageScope === currentPageScope ? requestedPage : 1;
  if (pageScope !== currentPageScope) {
    setPageScope(currentPageScope);
    setPage(1);
  }
  const [actionsOpen, setActionsOpen] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteConfirmState>(null);

  const transactionsQuery = useQuery({
    ...moneyTransactionsQueryOptions(
      activeWorkspaceId,
      filterQuery,
      page,
      40,
      "occurredAt",
      "desc",
      false,
    ),
    enabled:
      Boolean(activeWorkspaceId) && (!deferFetchUntilVisible || isInView),
  });

  const rowsContainEdit = transactionsQuery.data?.data.some((row) => row.id === editId);
  const editQuery = useQuery({
    ...moneyTransactionQueryOptions(activeWorkspaceId, editId ?? ""),
    enabled: Boolean(activeWorkspaceId && editId),
  });
  const closeEdit = (deleted = false) => {
    setLocalEditId(null);
    if (linkedEditId) {
      // Stop reading the record while the linked route is being replaced.
      setDismissedLinkedEditId(linkedEditId);
      router.replace(resolveMoneyEditReturn(editReturnTo));
    } else if (localEditId && editHistory.current?.id === localEditId) {
      if (deleted) {
        editHistory.current = null;
        const current = new URL(window.location.href);
        if (current.searchParams.get("edit") !== localEditId) return;
        const href = moneyFullEditHistoryUrl(current, null);
        if (href) window.history.replaceState(null, "", href);
      }
      window.history.back();
    }
  };

  const accountById = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts],
  );
  const categoryById = useMemo(() => moneyCategoryById(categories), [categories]);
  const categoryIndexById = useMemo(() => {
    const map = new Map<string, number>();
    categories.forEach((c, idx) => map.set(c.id, idx));
    return map;
  }, [categories]);

  const enrichedRows = useMemo(() => {
    const raw = transactionsQuery.data?.data ?? [];
    const rows = editQuery.data && !rowsContainEdit ? [editQuery.data, ...raw] : raw;
    return rows.map((row) => ({
      ...row,
      accountName: accountById.get(row.accountId)?.name ?? null,
    }));
  }, [transactionsQuery.data?.data, accountById, editQuery.data, rowsContainEdit]);

  const filteredRows = useMemo(
    () => {
      const filtered = filterStreamMode(enrichedRows, mode, search);
      const editing = enrichedRows.find((row) => row.id === editId);
      return editing && !filtered.some((row) => row.id === editId)
        ? [...filtered, editing]
        : filtered;
    },
    [editId, enrichedRows, mode, search],
  );

  const todayKey = new Date().toISOString().slice(0, 10);
  const groups = useMemo(
    () => groupTransactionsByDate(filteredRows, todayKey),
    [filteredRows, todayKey],
  );

  const selectedRows = useMemo(
    () => enrichedRows.filter((row) => selectedIds.has(row.id)),
    [enrichedRows, selectedIds],
  );

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const toggleRowSelection = useCallback((rowId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(rowId)) next.delete(rowId);
      else next.add(rowId);
      return next;
    });
  }, []);

  const handleQuickCategory = async (rowId: string, categoryId: string) => {
    try {
      setBusyId(rowId);
      await moneyGraphQLRequest(MONEY_TRANSACTION_UPDATE_MUTATION, {
        id: rowId,
        input: { categoryId: categoryId || null },
      });
      await invalidateMoneyTransactionQueries(queryClient, { includeInvestmentJournal: true });
      notify.success("Category updated", "Saved inline.");
    } catch (err: unknown) {
      notify.error("Update failed", toUserFacingMessage(err, "Try again."));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteConfirm) return;
    if (deleteConfirm.mode === "single") {
      const { rowId } = deleteConfirm;
      try {
        setBusyId(rowId);
        await moneyGraphQLRequest(MONEY_TRANSACTION_DELETE_MUTATION, {
          id: rowId,
        });
        if (rowId === editId) closeEdit(true);
        await invalidateMoneyTransactionQueries(queryClient, { includeInvestmentJournal: true });
        setExpandedId((cur) => (cur === rowId ? null : cur));
        setSelectedIds((prev) => {
          if (!prev.has(rowId)) return prev;
          const next = new Set(prev);
          next.delete(rowId);
          return next;
        });
        setDeleteConfirm(null);
        notify.success("Deleted", "Transaction removed.");
      } catch (err: unknown) {
        notify.error("Delete failed", toUserFacingMessage(err, "Try again."));
      } finally {
        setBusyId(null);
      }
      return;
    }

    const ids = deleteConfirm.ids;
    try {
      setBulkBusy(true);
      const results = await Promise.allSettled(
        ids.map((id) =>
          moneyGraphQLRequest(MONEY_TRANSACTION_DELETE_MUTATION, { id }),
        ),
      );
      const deletedIds = ids.filter((_, index) => results[index].status === "fulfilled");
      const failed = ids.length - deletedIds.length;
      if (editId && deletedIds.includes(editId)) closeEdit(true);
      await invalidateMoneyTransactionQueries(queryClient, { includeInvestmentJournal: true });
      clearSelection();
      setDeleteConfirm(null);
      if (failed === 0) {
        notify.success(
          "Deleted",
          `Removed ${ids.length} transaction${ids.length === 1 ? "" : "s"}.`,
        );
      } else {
        notify.error(
          "Partial delete",
          `Deleted ${ids.length - failed} of ${ids.length}; ${failed} failed.`,
        );
      }
    } catch (err: unknown) {
      notify.error("Delete failed", toUserFacingMessage(err, "Try again."));
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkEditTrigger = useCallback(() => {
    if (selectedIds.size === 1) {
      const id = [...selectedIds][0];
      if (id) router.push(moneyTransactionEditUrl(id));
      return;
    }
    if (selectedIds.size > 1) {
      setBulkEditOpen(true);
    }
  }, [router, selectedIds]);

  const loadErr = queryErrorMessage(transactionsQuery.error);
  const disclosureBadgeCount =
    (filters?.activeCount ?? 0) +
    (search.trim() ? 1 : 0) +
    (mode !== "all" ? 1 : 0);

  const filterParams = new URLSearchParams(filterQuery);
  const filterLabels = resolveQueryFilterLabels(filterParams, {
    accounts,
    categories,
    tags,
    merchants: filters?.merchants,
    recurrenceTemplates: filters?.recurrenceTemplates,
    viewScopeLabel: compact && filters ? "Spending accounts" : undefined,
  });
  if (search.trim()) filterLabels.push(`Search · ${search.trim()}`);
  if (mode !== "all") filterLabels.push(STREAM_MODES.find((item) => item.id === mode)?.label ?? mode);
  const fromDate = filterParams.get("from") ?? "";
  const toDate = filterParams.get("to") ?? "";
  const canClear = disclosureBadgeCount > 0 || filters?.canReset;

  const showFiltersDisclosure = !compact || Boolean(filters);

  return (
    <div ref={viewportRef} className={cn("grid", beforeRecords && !compact ? "gap-8" : "gap-6")}>
      {showFiltersDisclosure ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <MoneyWidgetFiltersButton
              expanded={actionsOpen}
              onToggle={() => setActionsOpen((open) => !open)}
              count={disclosureBadgeCount}
            />
          </div>

          {scopeCaption ?? (filters && (fromDate || toDate || filterLabels.length > 0) ? (
            <AnalyticsPeriodChip fromDate={fromDate} toDate={toDate} activeFilters={filterLabels} dirty={filters.dirty} />
          ) : null)}
          {actionsOpen ? (
            <div className="space-y-3 rounded-[var(--radius-md)] border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-[min(100%,14rem)] flex-1">
                  <Input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search merchant, note, or account…"
                    aria-label="Search transactions"
                    className="min-h-11"
                  />
                </div>
                <div
                  role="radiogroup"
                  aria-label="Stream filter mode"
                  className="inline-flex min-w-0 max-w-full flex-wrap items-center gap-1 rounded-[var(--radius-sm)] border border-border bg-background p-0.5"
                >
                  {STREAM_MODES.map((m) => {
                    const active = mode === m.id;
                    return (
                      <label
                        key={m.id}
                        className={cn(
                          "fx-press inline-flex min-h-11 min-w-0 cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-sm font-medium transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-ring",
                          active
                            ? "bg-muted-surface text-foreground"
                            : "text-muted hover:text-foreground",
                        )}
                      >
                        <input
                          type="radio"
                          name={modeGroupName}
                          value={m.id}
                          checked={active}
                          onChange={() => setMode(m.id)}
                          className="sr-only"
                        />
                        <span className="grid size-4 shrink-0 place-items-center" aria-hidden>
                          {active ? (
                            <svg viewBox="0 0 16 16" className="size-4" fill="none">
                              <path d="m3.5 8 3 3 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          ) : null}
                        </span>
                        {m.label}
                      </label>
                    );
                  })}
                </div>
              </div>

              {filters ? (
                <AnalyticsFiltersBar
                  viewFilter={filters.viewFilter}
                  value={filters.value}
                  onChange={filters.onChange}
                  onApply={filters.onApply}
                  onReset={filters.onReset}
                  applying={filters.applying}
                  dirty={filters.dirty}
                  accounts={accounts}
                  categories={categories}
                  merchants={filters.merchants}
                  tags={tags}
                  recurrenceTemplates={filters.recurrenceTemplates}
                  workspaces={filters.workspaces}
                  activeWorkspaceId={activeWorkspaceId}
                  onWorkspaceChange={filters.onWorkspaceChange}
                  switchingWorkspace={filters.switchingWorkspace}
                  userSub={filters.userSub}
                  onAdvancedFiltersNeeded={filters.onAdvancedFiltersNeeded}
                  extraActions={
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectionMode((prev) => {
                            if (prev) clearSelection();
                            return !prev;
                          });
                        }}
                        className={cn(
                          moneyQuickPickChipCls(selectionMode),
                          "h-9! justify-center py-0 leading-normal",
                        )}
                      >
                        {selectionMode ? "Done" : "Select"}
                      </button>
                      {selectionMode && selectedIds.size > 0 ? (
                        <button
                          type="button"
                          onClick={clearSelection}
                          className="fx-press inline-flex min-h-9 items-center rounded-[var(--radius-sm)] px-2.5 text-sm font-medium text-muted transition-colors hover:text-foreground"
                        >
                          Clear ({selectedIds.size})
                        </button>
                      ) : null}
                      {onExportCsv ? (
                        <button
                          type="button"
                          onClick={onExportCsv}
                          className={moneyCompactChipCls(false)}
                        >
                          Export all workspace transactions
                        </button>
                      ) : null}
                    </>
                  }
                />
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={selectionMode ? "secondary" : "ghost"}
                    className="min-h-9"
                    onClick={() => {
                      setSelectionMode((prev) => {
                        if (prev) clearSelection();
                        return !prev;
                      });
                    }}
                  >
                    {selectionMode ? "Done selecting" : "Select"}
                  </Button>
                  {onExportCsv ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="min-h-9"
                      onClick={onExportCsv}
                    >
                      Export all workspace transactions
                    </Button>
                  ) : null}
                </div>
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      {beforeRecords}

      {loadErr ? (
        <Alert variant="error" title="Couldn’t load stream" description={loadErr} />
      ) : null}

      {editId && !rowsContainEdit && !editQuery.data ? (
        editQuery.isPending ? (
          <p className="text-sm text-muted" role="status">Loading transaction…</p>
        ) : (
          <Alert variant="error" title="Couldn’t load transaction" description={queryErrorMessage(editQuery.error) ?? "Transaction not found"} />
        )
      ) : null}

      {transactionsQuery.isLoading && !editQuery.data ? (
        <MoneyTransactionStreamSkeleton compact={compact} showFilters={false} />
      ) : groups.length === 0 && (loadErr || !transactionsQuery.isSuccess) ? null
      : groups.length === 0 && canClear ? (
        <div className="grid justify-items-start gap-2">
          <p role="status" className="text-sm text-muted">
            {transactionsQuery.data?.hasMore || page > 1 ? "No matching transactions on this page" : "No matching transactions"}
          </p>
          <Button type="button" variant="secondary" onClick={() => {
            setSearch("");
            setMode("all");
            filters?.onReset();
          }}>Clear filters</Button>
        </div>
      ) : groups.length === 0 ? (
        <AnalyticsEmptyState
          title={emptyState?.title ?? MONEY_COLD_INSIGHTS_TRANSACTIONS_EMPTY.title}
          description={
            emptyState?.description ??
            MONEY_COLD_INSIGHTS_TRANSACTIONS_EMPTY.description
          }
          action={
            emptyState?.primaryAction ?? {
              href: moneyHomeUrl("quick-add"),
              label: "New transaction",
            }
          }
        />
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-6">
          {groups.map((group) => (
            <section key={group.dateKey} aria-label={group.label} className={MONEY_RECORD_SURFACE}>
              <header className={cn(MONEY_RECORD_HEADER, "sticky top-0 z-10 flex items-center justify-between backdrop-blur-sm")}>
                <span className="text-muted">{group.label}</span>
                <span
                  className={cn(
                    "tabular-nums",
                    group.netMinor > 0
                      ? "text-signal-surplus"
                      : group.netMinor < 0
                        ? "text-signal-debt"
                        : "text-muted",
                  )}
                >
                  {group.netMinor > 0 ? "+" : ""}
                  {formatCompactMinor(group.netMinor, currency)}
                </span>
              </header>

              <ul className={MONEY_RECORD_LIST}>
                {group.items.map((row) => {
                  const cat = row.categoryId
                    ? categoryById.get(row.categoryId)
                    : undefined;
                  const catLabel = cat
                    ? moneyCategoryLabel(cat, categoryById)
                    : row.kind === "transfer"
                      ? "Transfer"
                      : "Uncategorized";
                  const dotIdx = row.categoryId
                    ? (categoryIndexById.get(row.categoryId) ?? 0)
                    : 4;
                  const dotColor = colorByIndex(resolved, dotIdx, style);
                  const title = row.notes?.trim() || catLabel;
                  const isEditing = editId === row.id;
                  const isExpanded = isEditing || expandedId === row.id;
                  const isBusy = busyId === row.id;
                  const isSelected = selectedIds.has(row.id);
                  const kindCategories =
                    row.kind === "transfer"
                      ? []
                      : categoriesOfKind(categories, row.kind);

                  return (
                    <li key={row.id} className={MONEY_RECORD_ROW}>
                      <div className="flex items-center gap-3">
                        {selectionMode ? (
                          <Checkbox
                            checked={isSelected}
                            onChange={() => toggleRowSelection(row.id)}
                            ariaLabel={`Select ${title}`}
                          />
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) closeEdit();
                            else setExpandedId((cur) => cur === row.id ? null : row.id);
                          }}
                          aria-expanded={isExpanded}
                          className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left transition-[color,opacity] duration-150 hover:opacity-90 focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: dotColor }}
                              aria-hidden
                            />
                            <span className="min-w-0 [overflow-wrap:anywhere] text-sm font-medium text-foreground">
                              {title}
                            </span>
                            {row.accountName ? (
                              <span className="hidden max-w-[40%] shrink-0 truncate rounded-[var(--radius-sm)] bg-muted-surface px-2 py-0.5 text-sm text-muted sm:inline-block">
                                {row.accountName}
                              </span>
                            ) : null}
                          </div>
                          <span
                            title={formatMinor(row.amountMinor, currency)}
                            className={cn(
                              "shrink-0 text-sm font-medium tabular-nums",
                              row.kind === "income"
                                ? "text-signal-surplus"
                                : row.kind === "transfer"
                                  ? "text-muted"
                                  : "text-foreground",
                            )}
                          >
                            {row.kind === "income"
                              ? `+${formatCompactMinor(row.amountMinor, currency)}`
                              : row.kind === "expense"
                                ? `-${formatCompactMinor(row.amountMinor, currency)}`
                                : formatCompactMinor(row.amountMinor, currency)}
                          </span>
                        </button>
                      </div>

                      <div
                        inert={!isExpanded}
                        className={cn(
                          "grid min-w-0 grid-cols-1 transition-[grid-template-rows,opacity] duration-200 motion-reduce:transition-none",
                          isExpanded
                            ? "mt-3 grid-rows-[1fr] opacity-100"
                            : "grid-rows-[0fr] opacity-0",
                        )}
                      >
                        <div className="min-w-0 overflow-hidden">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm">
                            <div className="min-w-0">
                              {kindCategories.length > 0 ? (
                                <MoneyChipSelect
                                  aria-label="Quick category"
                                  value={row.categoryId ?? ""}
                                  disabled={isBusy}
                                  onSelect={(choice) =>
                                    void handleQuickCategory(
                                      row.id,
                                      choice,
                                    )
                                  }
                                  items={[
                                    { id: "", label: "Uncategorized" },
                                    ...kindCategories.map((c) => ({ id: c.id, label: c.name, usageCount: c.usageCount })),
                                  ]}
                                />
                              ) : null}
                            </div>
                            <div className="ml-auto flex shrink-0 items-center gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={isBusy}
                                onClick={() =>
                                  setDeleteConfirm({
                                    mode: "single",
                                    rowId: row.id,
                                    label: title,
                                  })
                                }
                                className="text-signal-debt hover:text-signal-debt"
                              >
                                Delete
                              </Button>
                              {!isEditing ? (
                                <Link
                                  href={moneyTransactionEditUrl(row.id, rowEditReturnTo)}
                                  onClick={(event) => openEdit(event, row.id)}
                                  className="inline-flex min-h-9 items-center whitespace-nowrap text-sm font-medium text-accent underline-offset-2 hover:underline"
                                >
                                  Full edit
                                </Link>
                              ) : null}
                            </div>
                          </div>
                          {isEditing ? (
                            <section className="mt-6 border-t border-border pt-6" aria-label="Edit transaction">
                              <TransactionEditFormLazy
                                key={`${activeWorkspaceId}:${row.id}`}
                                transactionId={row.id}
                                onClose={() => closeEdit()}
                              />
                            </section>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {!compact && (transactionsQuery.data?.hasMore || page > 1) ? (
        <div className="flex items-center justify-between gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Newer
          </Button>
          <span className="text-sm text-muted tabular-nums">Page {page}</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!transactionsQuery.data?.hasMore}
            onClick={() => setPage((p) => p + 1)}
          >
            Older
          </Button>
        </div>
      ) : null}

      {showFiltersDisclosure ? (
        <TransactionSelectionBar
          selectedCount={selectedIds.size}
          busy={bulkBusy}
          onEdit={handleBulkEditTrigger}
          onDelete={() =>
            setDeleteConfirm({ mode: "bulk", ids: [...selectedIds] })
          }
          onClear={clearSelection}
        />
      ) : null}

      {showFiltersDisclosure && bulkEditOpen ? (
        <TransactionBulkEditModal
          open={bulkEditOpen}
          activeWorkspaceId={activeWorkspaceId}
          selectedRows={selectedRows}
          accounts={accounts}
          categories={categories}
          tags={tags}
          onClose={() => setBulkEditOpen(false)}
          onSuccess={() => {
            clearSelection();
            setBulkEditOpen(false);
          }}
        />
      ) : null}

      <Modal
        open={deleteConfirm != null}
        onClose={() => setDeleteConfirm(null)}
        title={
          deleteConfirm?.mode === "bulk"
            ? `Delete ${deleteConfirm.ids.length} transaction${deleteConfirm.ids.length === 1 ? "" : "s"}?`
            : "Delete transaction?"
        }
        closeDisabled={busyId != null || bulkBusy}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted">
            {deleteConfirm?.mode === "bulk"
              ? `Remove ${deleteConfirm.ids.length} selected transaction${deleteConfirm.ids.length === 1 ? "" : "s"}? This cannot be undone.`
              : `Remove "${deleteConfirm?.label ?? "this transaction"}"? This cannot be undone.`}
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busyId != null || bulkBusy}
              onClick={() => setDeleteConfirm(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={busyId != null || bulkBusy}
              onClick={() => void confirmDelete()}
            >
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

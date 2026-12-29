"use client";

import { MONEY_RECORD_SURFACE, MONEY_RECORD_HEADER, MONEY_RECORD_LIST, MONEY_RECORD_ROW } from "@/lib/money-record-styles";

import { MoneyWidgetFiltersButton } from "@/components/money-widget-filters-button";

import dynamic from "next/dynamic";
import Link from "next/link";
import { MoneyStatementRowsSkeleton } from "@/components/money-statement";
import {
  MONEY_STATEMENT_DESCRIPTION, MONEY_STATEMENT_ROW, MONEY_STATEMENT_ROW_AMOUNT,
  moneyDetailReturn, moneyLedgerPage, moneyLedgerPageHref,
} from "@/lib/money-statement";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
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
import { cn } from "@/lib/cn";
import { formatCompactMinor, formatMinor } from "@/lib/format-money";
import { moneyGraphQLRequest } from "@/lib/gql-client";
import {
  moneyCategoryById,
  moneyCategoryLabel,
  type MoneyCategoryRow,
} from "@/lib/money-category-ui";
import { moneyFullEditHistoryUrl, moneyHomeUrl, moneyTransactionEditUrl, resolveMoneyEditReturn } from "@/lib/money-home-url";
import { MONEY_COLD_INSIGHTS_TRANSACTIONS_EMPTY } from "@/lib/money-cold-path-copy";
import { MONEY_TRANSACTION_DELETE_MUTATION } from "@/lib/money-gql-documents";
import type { MoneyLedgerEmptyState } from "@/lib/money-ledger-presets";
import {
  invalidateMoneyTransactionQueries,
  moneyTransactionsQueryOptions,
  distinctSelectedTransactions,
  type MoneyTransactionListRow,
  moneyTransactionQueryOptions,
} from "@/lib/money-query-options";
import { moneyCompactChipCls, moneyQuickPickChipCls } from "@/lib/money-quick-pick-chip-cls";
import {
  filterStreamMode,
  formatStreamTime,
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
  statement = false,
  maxRows,
  emptyState,
  skeletonGroupCount = 2,
  filters,
  onExportCsv,
  beforeRecords,
  scopeCaption,
  scopeLabel,
  syncEditUrl = false,
  editId: linkedEditId,
  editReturnTo,
  detailReturnTo,
  initialPage = 1,
}: {
  filterQuery: string;
  activeWorkspaceId: string;
  accounts: AnalyticsLookupAccount[];
  categories: MoneyCategoryRow[];
  tags?: { id: string; name: string }[];
  currency: string;
  deferFetchUntilVisible?: boolean;
  compact?: boolean;
  statement?: boolean | "full-list";
  maxRows?: number;
  emptyState?: MoneyLedgerEmptyState;
  skeletonGroupCount?: number;
  filters?: MoneyStreamFiltersProps;
  onExportCsv?: () => void;
  beforeRecords?: ReactNode;
  scopeCaption?: ReactNode;
  scopeLabel?: string;
  syncEditUrl?: boolean;
  editId?: string;
  editReturnTo?: string;
  detailReturnTo?: string;
  initialPage?: number;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const notify = useNotify();
  const { resolved, style } = useTheme();
  const { ref: viewportRef, isInView } = useInViewOnce();

  const modeGroupName = useId();
  const [mode, setMode] = useState<StreamFilterMode>("all");
  const [search, setSearch] = useState("");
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

  const openEdit = (id: string) => {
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
  const [requestedPage, setPage] = useState(initialPage);
  const page = pageScope === currentPageScope ? requestedPage : 1;
  if (pageScope !== currentPageScope) {
    setPageScope(currentPageScope);
    setPage(1);
  }
  useEffect(() => {
    if (!syncEditUrl) return;
    const restorePage = () => setPage(moneyLedgerPage(new URLSearchParams(window.location.search).get("page")));
    window.addEventListener("popstate", restorePage);
    return () => window.removeEventListener("popstate", restorePage);
  }, [syncEditUrl]);

  function goToPage(nextPage: number) {
    setPage(nextPage);
    if (syncEditUrl) {
      window.history.pushState(null, "", moneyLedgerPageHref(window.location.href, nextPage));
    }
  }

  const [actionsOpen, setActionsOpen] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selected, setSelected] = useState(() => new Map<string, MoneyTransactionListRow>());
  const selectedRows = useMemo(() => distinctSelectedTransactions(selected.values()), [selected]);
  const [selectionWorkspaceId, setSelectionWorkspaceId] = useState(activeWorkspaceId);
  if (selectionWorkspaceId !== activeWorkspaceId) {
    setSelectionWorkspaceId(activeWorkspaceId);
    setSelected(new Map());
  }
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
      const returnPath = editReturnTo?.startsWith("/money?month=") || editReturnTo?.startsWith("/money/transactions?")
        ? moneyDetailReturn(editReturnTo)
        : resolveMoneyEditReturn(editReturnTo);
      router.replace(returnPath);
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
  const rowLimit = maxRows ?? (statement === true ? 5 : undefined);
  const groups = useMemo(() => {
    const visibleRows = rowLimit != null
      ? [...filteredRows]
          .sort((a, b) => (Date.parse(b.occurredAt) - Date.parse(a.occurredAt)) || b.id.localeCompare(a.id))
          .slice(0, rowLimit)
      : filteredRows;
    return groupTransactionsByDate(visibleRows, todayKey);
  }, [filteredRows, maxRows, rowLimit, todayKey]);

  const clearSelection = useCallback(() => {
    setSelected(new Map());
  }, []);

  const toggleRowSelection = useCallback((row: MoneyTransactionListRow) => {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(row.id)) next.delete(row.id);
      else next.set(row.id, row);
      return next;
    });
  }, []);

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
        setSelected((prev) => {
          if (!prev.has(rowId)) return prev;
          const next = new Map(prev);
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
    if (selectedRows.length === 1) {
      const id = selectedRows[0].id;
      if (id) router.push(moneyTransactionEditUrl(id));
      return;
    }
    if (selectedRows.length > 1) {
      setBulkEditOpen(true);
    }
  }, [router, selectedRows]);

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
    viewScopeLabel: scopeLabel ?? (compact && filters ? "Spending accounts" : undefined),
  });
  if (search.trim()) filterLabels.push(`Search · ${search.trim()}`);
  if (mode !== "all") filterLabels.push(STREAM_MODES.find((item) => item.id === mode)?.label ?? mode);
  const fromDate = filterParams.get("from") ?? "";
  const toDate = filterParams.get("to") ?? "";
  const canClear = disclosureBadgeCount > 0 || filters?.canReset;

  const showFiltersDisclosure = !editId && (!compact || Boolean(filters));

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
                      {selectionMode && selectedRows.length > 0 ? (
                        <button
                          type="button"
                          onClick={clearSelection}
                          className="fx-press inline-flex min-h-9 items-center rounded-[var(--radius-sm)] px-2.5 text-sm font-medium text-muted transition-colors hover:text-foreground"
                        >
                          Clear ({selectedRows.length})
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
        <Alert variant="error" title="Couldn’t load stream" description={<span className="grid justify-items-start gap-2">{loadErr}<Button variant="secondary" onClick={() => void transactionsQuery.refetch()}>Retry</Button></span>} />
      ) : null}

      {editId && !rowsContainEdit && !editQuery.data ? (
        editQuery.isPending ? (
          <p className="text-sm text-muted" role="status">Loading transaction…</p>
        ) : (
          <Alert variant="error" title="Couldn’t load transaction" description={queryErrorMessage(editQuery.error) ?? "Transaction not found"} />
        )
      ) : null}

      {(transactionsQuery.isLoading || transactionsQuery.isPlaceholderData) && !editQuery.data ? (
        statement ? <MoneyStatementRowsSkeleton /> : <MoneyTransactionStreamSkeleton compact={compact} showFilters={false} showPaging={page > 1 && !transactionsQuery.isPlaceholderData} groupCount={skeletonGroupCount} />
      ) : statement && filteredRows.length > 0 ? (
        <div className="grid min-w-0 grid-cols-1 gap-6">
          {groups.map((group) => (
            <section key={group.dateKey} aria-label={group.label} className={MONEY_RECORD_SURFACE}>
              <header className={cn(MONEY_RECORD_HEADER, "sticky top-0 z-10 flex items-center justify-between backdrop-blur-sm")}>
                <span className="text-muted">{group.label}</span>
              </header>
              <ul className={MONEY_RECORD_LIST}>
                {group.items.map((row) => {
                  const account = accounts.find(({ id }) => id === row.accountId);
                  const category = row.categoryId ? categoryById.get(row.categoryId) : undefined;
                  const title = row.notes?.trim() || (category ? moneyCategoryLabel(category, categoryById) : row.kind === "transfer" ? "Transfer" : "Uncategorized");
                  const sign = row.kind === "expense" ? "−" : row.kind === "income" ? "+" : "";
                  const returnTo = detailReturnTo ?? `/money?${new URLSearchParams({ month: group.dateKey.slice(0, 7) })}`;
                  const href = `/money/transactions/${row.id}?${new URLSearchParams({ returnTo })}`;
                  return (
                    <li key={row.id} className={MONEY_RECORD_ROW}>
                      <Link href={href} className={MONEY_STATEMENT_ROW}>
                        <time dateTime={row.occurredAt} className="shrink-0 text-sm text-muted tabular-nums">{formatStreamTime(row.occurredAt)}</time>
                        <span className={MONEY_STATEMENT_DESCRIPTION}>{title}</span>
                        <span
                          title={formatMinor(row.amountMinor, account?.currency ?? currency)}
                          className={MONEY_STATEMENT_ROW_AMOUNT}
                        >
                          {sign}{formatCompactMinor(row.amountMinor, account?.currency ?? currency)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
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
          icon={emptyState?.icon}
          accentChartIndex={emptyState?.accentChartIndex}
          tone={emptyState?.tone}
          action={
            emptyState
              ? emptyState.primaryAction
              : {
                  href: moneyHomeUrl("quick-add"),
                  label: "New transaction",
                }
          }
          secondaryAction={emptyState?.secondaryAction}
        />
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-6">
          {groups.map((group) => (
            <section key={group.dateKey} aria-label={group.label} className={MONEY_RECORD_SURFACE}>
              <header className={cn(MONEY_RECORD_HEADER, "sticky top-0 z-10 flex items-center justify-between backdrop-blur-sm")}>
                <span className="text-muted">{group.label}</span>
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
                  const rowCurrency = accountById.get(row.accountId)?.currency ?? currency;
                  const isEditing = editId === row.id;
                  const isSelected = selected.has(row.id);

                  const rowClassName = "flex min-w-0 flex-1 items-center justify-between gap-3 text-left transition-[color,opacity] duration-150 hover:opacity-90 focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring";
                  const rowContent = (
                    <>
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <time
                          dateTime={row.occurredAt}
                          className="shrink-0 text-sm text-muted tabular-nums"
                        >
                          {formatStreamTime(row.occurredAt)}
                        </time>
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
                        title={formatMinor(row.amountMinor, rowCurrency)}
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
                          ? `+${formatCompactMinor(row.amountMinor, rowCurrency)}`
                          : row.kind === "expense"
                            ? `-${formatCompactMinor(row.amountMinor, rowCurrency)}`
                            : formatCompactMinor(row.amountMinor, rowCurrency)}
                      </span>
                    </>
                  );
                  return (
                    <li key={row.id} className={MONEY_RECORD_ROW}>
                      <div className="flex items-center gap-3">
                        {selectionMode ? (
                          <Checkbox
                            checked={isSelected}
                            onChange={() => toggleRowSelection(row)}
                            disabled={row.needsReview}
                            ariaLabel={`Select ${title}`}
                          />
                        ) : null}
                        {detailReturnTo && !isEditing ? (
                          <Link href={`/money/transactions/${row.id}?${new URLSearchParams({ returnTo: moneyLedgerPageHref(detailReturnTo, page) })}`} className={rowClassName}>
                            {rowContent}
                          </Link>
                        ) : (
                          <button type="button" onClick={() => isEditing ? closeEdit() : openEdit(row.id)} aria-expanded={isEditing} className={rowClassName}>
                            {rowContent}
                          </button>
                        )}

                      </div>

                      <div
                        inert={!isEditing}
                        className={cn(
                          "grid min-w-0 grid-cols-1 transition-[grid-template-rows,opacity] duration-200 motion-reduce:transition-none",
                          isEditing
                            ? "mt-3 grid-rows-[1fr] opacity-100"
                            : "grid-rows-[0fr] opacity-0",
                        )}
                      >
                        <div className="min-w-0 overflow-hidden">
                          {isEditing ? (
                            <section className="border-t border-border pt-3" aria-label="Edit transaction">
                              <TransactionEditFormLazy
                                key={`${activeWorkspaceId}:${row.id}`}
                                transactionId={row.id}
                                onDelete={() => setDeleteConfirm({
                                  mode: "single",
                                  rowId: row.id,
                                  label: title,
                                })}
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

      {!compact && (!transactionsQuery.isLoading || transactionsQuery.isPlaceholderData) && (transactionsQuery.data?.hasMore || page > 1) ? (
        <nav aria-label="Transaction pages" className="flex items-center justify-between gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={page <= 1}
            onClick={() => goToPage(page - 1)}
          >
            Newer
          </Button>
          <span className="text-sm text-muted tabular-nums" aria-live="polite">Page {page}</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={transactionsQuery.isPlaceholderData || !transactionsQuery.data?.hasMore}
            onClick={() => goToPage(page + 1)}
          >
            Older
          </Button>
        </nav>
      ) : null}

      {showFiltersDisclosure ? (
        <TransactionSelectionBar
          selectedCount={selectedRows.length}
          busy={bulkBusy}
          onEdit={handleBulkEditTrigger}
          onDelete={() =>
            setDeleteConfirm({ mode: "bulk", ids: selectedRows.map((row) => row.id) })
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

"use client";

import { presentClientError, queryErrorMessage } from "@/lib/user-facing-error";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AnalyticsLookupAccount } from "@/components/analytics-filters";
import { colorByIndex } from "@/components/charts/chart-colors";
import { useTheme } from "@/components/theme-provider";
import { TransactionEditModal } from "@/components/transaction-edit-modal";
import { TransactionSelectionBar } from "@/components/transaction-selection-bar";
import { formatCompactMinor, formatMinor } from "@/lib/format-money";
import { formatStreamTime, groupTransactionsByDate } from "@/lib/money-stream-group";
import { useFormatDate } from "@/lib/format-date";
import { MONEY_COLD_INSIGHTS_TRANSACTIONS_EMPTY } from "@/lib/money-cold-path-copy";
import { AnalyticsEmptyState } from "@/components/analytics-empty-state";
import { MoneyLedgerMobileCardsSkeleton } from "@/components/money-analytics-skeleton";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowActions,
  TableSortButton,
  tableSortAria,
} from "@/components/ui/table";
import { Tag } from "@/components/ui/tag";
import { cn } from "@/lib/cn";
import { moneyGraphQLRequest } from "@/lib/gql-client";
import { MONEY_TRANSACTION_DELETE_MUTATION } from "@/lib/money-gql-documents";
import {
  moneyCategoryById,
  moneyCategoryLabel,
  type MoneyCategoryRow,
} from "@/lib/money-category-ui";
import {
  invalidateMoneyTransactionQueries,
  moneyTransactionsQueryOptions,
  distinctSelectedTransactions,
  type MoneyTransactionListRow,
} from "@/lib/money-query-options";
import { moneyLedgerListIncludeTotal } from "@/lib/money-ledger-list-options";
import type { MoneyLedgerEmptyState } from "@/lib/money-ledger-presets";
import {
  moneyListCanPageNext,
  moneyListPagerLabel,
  moneyListShowPager,
  moneyListTotalPages,
} from "@/lib/money-list-pager";
import { useInViewOnce } from "@/lib/use-in-view-once";
import type { TransactionListSortKey } from "@/lib/validators/money";
import dynamic from "next/dynamic";

const TransactionBulkEditModal = dynamic(
  () =>
    import("@/components/transaction-bulk-edit-modal").then((m) => ({
      default: m.TransactionBulkEditModal,
    })),
  { ssr: false },
);

const PAGE_SIZE = 20;

function defaultDirForSort(): "asc" | "desc" {
  return "desc";
}

function truncateNote(s: string | null, max = 72): string {
  if (s == null || s === "") return "—";
  const t = s.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

function FragmentRows({
  label,
  colSpan,
  children,
}: {
  label: string;
  colSpan: number;
  children: ReactNode;
}) {
  return (
    <Fragment>
      <TableRow className="bg-muted-surface/50">
        <TableCell colSpan={colSpan} className="py-1.5 text-sm font-medium text-muted">
          {label}
        </TableCell>
      </TableRow>
      {children}
    </Fragment>
  );
}

export function AnalyticsTransactionsTable({
  filterQuery,
  activeWorkspaceId,
  accounts,
  categories,
  tags = [],
  currency,
  deferFetchUntilVisible = true,
  variant = "analytics",
  emptyState,
  includeTotal,
}: {
  filterQuery: string;
  activeWorkspaceId: string;
  accounts: AnalyticsLookupAccount[];
  categories: MoneyCategoryRow[];
  tags?: { id: string; name: string }[];
  currency: string;
  /** When true, the transactions API runs only after this section intersects the viewport. */
  deferFetchUntilVisible?: boolean;
  variant?: "analytics" | "standalone";
  emptyState?: MoneyLedgerEmptyState;
  /**
   * When omitted: standalone ledger skips COUNT; analytics keeps exact total.
   * Must match SSR seed for the same surface.
   */
  includeTotal?: boolean;
}) {
  const queryClient = useQueryClient();
  const selectable = variant === "standalone";
  const listIncludeTotal =
    includeTotal ??
    (variant === "standalone" ? moneyLedgerListIncludeTotal() : true);
  const { ref: viewportRef, isInView } = useInViewOnce();
  const { formatDate } = useFormatDate();
  const { resolved, style } = useTheme();
  const incomeAmountColor = colorByIndex(resolved, 3, style);
  const [page, setPage] = useState(1);
  const [{ sort, dir }, setSortState] = useState<{
    sort: TransactionListSortKey;
    dir: "asc" | "desc";
  }>({ sort: "occurredAt", dir: "desc" });
  const [selected, setSelected] = useState(() => new Map<string, MoneyTransactionListRow>());
  const selectedRows = useMemo(() => distinctSelectedTransactions(selected.values()), [selected]);
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [editTransactionId, setEditTransactionId] = useState<string | null>(
    null,
  );
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const selectionScope = JSON.stringify([activeWorkspaceId, filterQuery]);
  const prevFilterRef = useRef(selectionScope);
  useEffect(() => {
    if (prevFilterRef.current !== selectionScope) {
      prevFilterRef.current = selectionScope;
      setPage(1);
      setSelected(new Map());
    }
  }, [selectionScope]);

  const clearSelection = useCallback(() => {
    setSelected(new Map());
    setActionError(null);
  }, []);

  const accountById = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts],
  );
  const categoryById = useMemo(() => moneyCategoryById(categories), [categories]);

  const transactionsQuery = useQuery({
    ...moneyTransactionsQueryOptions(
      activeWorkspaceId,
      filterQuery,
      page,
      PAGE_SIZE,
      sort,
      dir,
      listIncludeTotal,
    ),
    enabled:
      Boolean(activeWorkspaceId) &&
      (!deferFetchUntilVisible || isInView),
  });
  const payload = transactionsQuery.data ?? null;
  const loading = transactionsQuery.isLoading;
  const fetching = transactionsQuery.isFetching;
  const localError = queryErrorMessage(transactionsQuery.error);

  const totalPages = useMemo(() => {
    if (!payload) return 1;
    return moneyListTotalPages({
      total: payload.total,
      pageSize: payload.pageSize,
    }) ?? Math.max(page, 1);
  }, [payload, page]);

  const effectivePage = Number.isFinite(page)
    ? payload?.total != null
      ? Math.min(Math.max(page, 1), totalPages)
      : Math.max(page, 1)
    : 1;
  if (effectivePage !== page) {
    setPage(effectivePage);
  }

  const pageRows = useMemo(() => payload?.data ?? [], [payload?.data]);
  const todayKey = new Date().toISOString().slice(0, 10);
  const groupedRows = useMemo(() => {
    if (sort !== "occurredAt") return null;
    const groups = groupTransactionsByDate(pageRows, todayKey);
    if (dir === "asc") {
      return [...groups]
        .reverse()
        .map((group) => ({ ...group, items: [...group.items].reverse() }));
    }
    return groups;
  }, [dir, pageRows, sort, todayKey]);
  const selectableRows = useMemo(() => pageRows.filter((row) => !row.needsReview), [pageRows]);
  const allPageSelected = selectableRows.length > 0 && selectableRows.every((row) => selected.has(row.id));
  const somePageSelected = !allPageSelected && selectableRows.some((row) => selected.has(row.id));

  const columnCount = selectable ? 7 : 5;

  const toggleRow = useCallback((row: MoneyTransactionListRow) => {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(row.id)) next.delete(row.id);
      else next.set(row.id, row);
      return next;
    });
    setActionError(null);
  }, []);

  const toggleAllOnPage = useCallback(() => {
    setSelected((prev) => {
      const next = new Map(prev);
      if (allPageSelected) {
        for (const row of selectableRows) next.delete(row.id);
      } else {
        for (const row of selectableRows) next.set(row.id, row);
      }
      return next;
    });
    setActionError(null);
  }, [allPageSelected, selectableRows]);

  const handleEdit = useCallback(() => {
    if (selectedRows.length === 1) {
      const id = selectedRows[0].id;
      setEditTransactionId(id);
      return;
    }
    if (selectedRows.length > 1) {
      setBulkEditOpen(true);
    }
  }, [selectedRows]);

  const handleDelete = useCallback(async () => {
    const count = selectedRows.length;
    if (count === 0) return;
    if (
      !window.confirm(
        `Delete ${count} transaction${count === 1 ? "" : "s"}? This cannot be undone.`,
      )
    ) {
      return;
    }

    setActionBusy(true);
    setActionError(null);
    try {
      const ids = selectedRows.map((row) => row.id);
      const results = await Promise.allSettled(
        ids.map((id) =>
          moneyGraphQLRequest(MONEY_TRANSACTION_DELETE_MUTATION, { id }),
        ),
      );
      const failed = results.filter((r) => r.status === "rejected").length;
      await invalidateMoneyTransactionQueries(queryClient, { includeInvestmentJournal: true });
      clearSelection();

      if (failed > 0) {
        setActionError(
          failed === ids.length
            ? "Couldn’t delete transactions."
            : `Deleted ${ids.length - failed} of ${ids.length}; ${failed} failed.`,
        );
      }
    } catch (e: unknown) {
      setActionError(presentClientError("analytics-transactions-table", e));
    } finally {
      setActionBusy(false);
    }
  }, [clearSelection, queryClient, selectedRows]);

  const onBulkEditSuccess = useCallback(() => {
    clearSelection();
    setBulkEditOpen(false);
  }, [clearSelection]);

  const onSortHeader = (col: TransactionListSortKey) => {
    setSortState((s) =>
      s.sort === col
        ? { sort: col, dir: s.dir === "asc" ? "desc" : "asc" }
        : { sort: col, dir: defaultDirForSort() },
    );
    setPage(1);
  };

  const sortDirection = (
    col: TransactionListSortKey,
  ): "asc" | "desc" | "none" => {
    if (sort !== col) return "none";
    return dir;
  };

  if (!activeWorkspaceId) return null;

  const awaitingViewport = deferFetchUntilVisible && !isInView;

  const showTransactionsEmpty =
    !awaitingViewport &&
    !loading &&
    payload != null &&
    payload.data.length === 0 &&
    (payload.total === 0 ||
      (payload.total == null && !payload.hasMore && page === 1));

  function renderRow(tx: MoneyTransactionListRow) {
    const acc = accountById.get(tx.accountId);
    const cat = tx.categoryId ? categoryById.get(tx.categoryId) : null;
    const categoryLabel =
      cat != null ? moneyCategoryLabel(cat, categoryById) : "—";
    const amountLabel = formatCompactMinor(tx.amountMinor, currency);
    const timeLabel = formatStreamTime(tx.occurredAt);
    const dateLabel = formatDate(tx.occurredAt, {
      omitYearIfCurrent: true,
      relativeDay: true,
      shortYear: true,
    });
    const isSelected = selected.has(tx.id);
    const dateFreeze = selectable ? "afterCheckbox" : "leading";

    return (
      <TableRow key={tx.id} selected={isSelected}>
        {selectable ? (
          <TableCell freeze="leading" className="w-10">
            <Checkbox
              checked={isSelected}
              onChange={() => toggleRow(tx)}
              disabled={tx.needsReview}
              ariaLabel={`Select transaction ${dateLabel}, ${amountLabel}`}
            />
          </TableCell>
        ) : null}
        <TableCell
          freeze={dateFreeze}
          className="whitespace-nowrap text-muted"
        >
          <span>{dateLabel}</span>
          {timeLabel ? (
            <time dateTime={tx.occurredAt} className="ms-1.5 text-sm text-muted tabular-nums">
              {timeLabel}
            </time>
          ) : null}
        </TableCell>
        <TableCell className="max-w-[10rem] truncate">
          {acc?.name ?? "—"}
        </TableCell>
        <TableCell className="max-w-[10rem]">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="truncate">{categoryLabel}</span>
            {tx.excludeFromAnalyticsAndBudget ? (
              <Tag className="shrink-0 text-muted">Excluded</Tag>
            ) : null}
          </div>
        </TableCell>
        <TableCell
          align="end"
          numeric
          className="whitespace-nowrap"
          style={
            tx.kind === "income" ? { color: incomeAmountColor } : undefined
          }
        >
          <span title={formatMinor(tx.amountMinor, currency)}>
            {amountLabel}
          </span>
        </TableCell>
        <TableCell className="max-w-[14rem] truncate text-muted">
          {truncateNote(tx.notes)}
        </TableCell>
        {selectable ? (
          <TableCell>
            <TableRowActions>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setEditTransactionId(tx.id)}
              >
                Edit
              </Button>
            </TableRowActions>
          </TableCell>
        ) : null}
      </TableRow>
    );
  }

  function renderMobileCard(tx: MoneyTransactionListRow) {
    const acc = accountById.get(tx.accountId);
    const cat = tx.categoryId ? categoryById.get(tx.categoryId) : null;
    const categoryLabel =
      cat != null ? moneyCategoryLabel(cat, categoryById) : "—";
    const amountLabel = formatCompactMinor(tx.amountMinor, currency);
    const timeLabel = formatStreamTime(tx.occurredAt);
    const dateLabel = formatDate(tx.occurredAt, {
      omitYearIfCurrent: true,
      relativeDay: true,
      shortYear: true,
    });
    const noteLabel = truncateNote(tx.notes);
    const isSelected = selected.has(tx.id);

    return (
      <div
        key={tx.id}
        className={cn(
          "flex min-h-12 items-start gap-3 rounded-[var(--radius-sm)] border border-border bg-surface px-4 py-3 transition-colors duration-150",
          isSelected &&
            "border-accent/40 bg-[color-mix(in_oklab,var(--accent)_8%,transparent)]",
        )}
      >
        {selectable ? (
          <div className="shrink-0 pt-0.5">
            <Checkbox
              checked={isSelected}
              onChange={() => toggleRow(tx)}
              disabled={tx.needsReview}
              ariaLabel={`Select transaction ${dateLabel}, ${amountLabel}`}
            />
          </div>
        ) : null}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium tabular-nums" title={formatMinor(tx.amountMinor, currency)}>{amountLabel}</p>
              <p className="mt-0.5 truncate text-base text-muted">
                {acc?.name ?? "—"}
              </p>
            </div>
            <span className="shrink-0 text-sm text-muted tabular-nums">
              {dateLabel}
              {timeLabel ? (
                <time dateTime={tx.occurredAt} className="ms-1.5 text-sm text-muted tabular-nums">
                  {timeLabel}
                </time>
              ) : null}
            </span>
          </div>
          <p className="mt-1 truncate text-base">{categoryLabel}</p>
          {noteLabel !== "—" ? (
            <p className="mt-1 truncate text-base text-muted">{noteLabel}</p>
          ) : null}
        </div>
      </div>
    );
  }

  function renderTableLoadingBody() {
    return (
      <>
        {Array.from({ length: 6 }, (_, rowIndex) => (
          <TableRow key={`tx-skel-${rowIndex}`}>
            {Array.from({ length: columnCount }, (_, colIndex) => (
              <TableCell key={`tx-skel-${rowIndex}-${colIndex}`}>
                <Skeleton className="h-4 w-full rounded-[var(--radius-sm)]" />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </>
    );
  }

  const defaultEmptyState = {
    icon: "table" as const,
    title: MONEY_COLD_INSIGHTS_TRANSACTIONS_EMPTY.title,
    description: MONEY_COLD_INSIGHTS_TRANSACTIONS_EMPTY.description,
    action:
      variant === "standalone"
        ? { href: "/money/new", label: "Add transaction" }
        : { href: "/money", label: "View transactions" },
  };

  const resolvedEmpty = emptyState
    ? {
        icon: emptyState.icon,
        title: emptyState.title,
        description: emptyState.description,
        accentChartIndex: emptyState.accentChartIndex,
        primaryAction: emptyState.primaryAction,
        secondaryAction: emptyState.secondaryAction,
      }
    : {
        icon: defaultEmptyState.icon,
        title: defaultEmptyState.title,
        description: defaultEmptyState.description,
        accentChartIndex: undefined as number | undefined,
        primaryAction:
          variant === "standalone"
            ? { href: "/money/new", label: "Add transaction" }
            : undefined,
        secondaryAction:
          variant === "analytics"
            ? { href: "/money", label: "Open spending ledger" }
            : undefined,
      };

  const showLoadingList = !awaitingViewport && loading && !payload;
  const showDataList = !awaitingViewport && !showLoadingList;

  return (
    <>
      <div
        ref={viewportRef}
        role="region"
        aria-labelledby="analytics-transactions-heading"
        className="@container w-full min-w-0"
      >
          <h2
            id="analytics-transactions-heading"
            className="mb-3 font-display text-lg font-medium"
          >
            Transactions
          </h2>
          <p className="mb-3 text-sm text-muted">
            {variant === "standalone"
              ? "Tap a row to edit."
              : "Rows match the applied analytics filters. Sort columns or change page below."}
          </p>

          {localError ? (
            <Alert
              variant="error"
              title="Couldn’t load transactions"
              description={localError}
            />
          ) : null}

          {actionError ? (
            <Alert
              variant="error"
              title="Action failed"
              description={actionError}
              className="mb-3"
            />
          ) : null}

          {showTransactionsEmpty ? (
            <AnalyticsEmptyState
              icon={resolvedEmpty.icon}
              title={resolvedEmpty.title}
              description={resolvedEmpty.description}
              accentChartIndex={resolvedEmpty.accentChartIndex}
              primaryAction={resolvedEmpty.primaryAction}
              secondaryAction={resolvedEmpty.secondaryAction}
              minHeightClass="min-h-[220px]"
            />
          ) : (
            <>
              {awaitingViewport ? (
                <p className="rounded-[var(--radius-md)] border border-border px-3 py-6 text-center text-base text-muted">
                  Scroll to load transactions for this filter range.
                </p>
              ) : null}

              {showLoadingList ? (
                <>
                  <div className="hidden @md:block">
                    <Table>
                      <TableBody>{renderTableLoadingBody()}</TableBody>
                    </Table>
                  </div>
                  <div className="@md:hidden">
                    <MoneyLedgerMobileCardsSkeleton selectable={selectable} />
                  </div>
                </>
              ) : null}

              {showDataList ? (
                <>
                  <div className="hidden @md:block">
                    <Table>
                      <TableCaption>
                        Filtered transactions with sorting and pagination
                      </TableCaption>
                      <TableHeader>
                        <TableRow>
                          {selectable ? (
                            <TableHead freeze="leading" className="w-10">
                              <Checkbox
                                checked={allPageSelected}
                                indeterminate={somePageSelected}
                                onChange={toggleAllOnPage}
                                ariaLabel="Select all transactions on this page"
                              />
                            </TableHead>
                          ) : null}
                          <TableHead
                            freeze={selectable ? "afterCheckbox" : "leading"}
                            aria-sort={tableSortAria(sortDirection("occurredAt"))}
                          >
                            <TableSortButton
                              direction={sortDirection("occurredAt")}
                              onClick={() => onSortHeader("occurredAt")}
                            >
                              Date
                            </TableSortButton>
                          </TableHead>
                          <TableHead>Account</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead
                            align="end"
                            aria-sort={tableSortAria(
                              sortDirection("amountMinor"),
                            )}
                          >
                            <TableSortButton
                              align="end"
                              direction={sortDirection("amountMinor")}
                              onClick={() => onSortHeader("amountMinor")}
                            >
                              Amount
                            </TableSortButton>
                          </TableHead>
                          <TableHead>Note</TableHead>
                          {selectable ? (
                            <TableHead>
                              <span className="sr-only">Actions</span>
                            </TableHead>
                          ) : null}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {groupedRows
                          ? groupedRows.map((group) => (
                              <FragmentRows key={group.dateKey} label={group.label} colSpan={columnCount}>
                                {group.items.map(renderRow)}
                              </FragmentRows>
                            ))
                          : pageRows.map(renderRow)}
                      </TableBody>
                    </Table>
                  </div>
                  <div className="space-y-3 @md:hidden">
                    {groupedRows
                      ? groupedRows.map((group) => (
                          <section key={group.dateKey} aria-label={group.label} className="space-y-2">
                            <p className="text-sm font-medium text-muted">{group.label}</p>
                            {group.items.map(renderMobileCard)}
                          </section>
                        ))
                      : pageRows.map(renderMobileCard)}
                  </div>
                </>
              ) : null}
            </>
          )}

          {payload &&
          moneyListShowPager({
            total: payload.total,
            hasMore: payload.hasMore,
            rowCount: pageRows.length,
          }) ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-base">
              <p className="text-muted">
                {moneyListPagerLabel({
                  page: payload.page,
                  pageSize: payload.pageSize,
                  total: payload.total,
                  hasMore: payload.hasMore,
                })}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={page <= 1 || fetching}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={
                    !moneyListCanPageNext({
                      page,
                      pageSize: payload.pageSize,
                      total: payload.total,
                      hasMore: payload.hasMore,
                    }) || fetching
                  }
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
      </div>

      {selectable ? (
        <>
          <TransactionSelectionBar
            selectedCount={selectedRows.length}
            busy={actionBusy}
            onEdit={handleEdit}
            onDelete={() => void handleDelete()}
            onClear={clearSelection}
          />
          {bulkEditOpen ? (
            <TransactionBulkEditModal
              open={bulkEditOpen}
              activeWorkspaceId={activeWorkspaceId}
              selectedRows={selectedRows}
              accounts={accounts}
              categories={categories}
              tags={tags}
              onClose={() => setBulkEditOpen(false)}
              onSuccess={onBulkEditSuccess}
            />
          ) : null}
        </>
      ) : null}

      <TransactionEditModal
        open={editTransactionId != null}
        transactionId={editTransactionId}
        onClose={() => setEditTransactionId(null)}
        onSaved={() => {
          clearSelection();
        }}
      />
    </>
  );
}

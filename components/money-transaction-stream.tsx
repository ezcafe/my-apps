"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AnalyticsLookupAccount } from "@/components/analytics-filters";
import { AnalyticsEmptyState } from "@/components/analytics-empty-state";
import { useNotify } from "@/components/notification-provider";
import { useTheme } from "@/components/theme-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { formatMinor } from "@/lib/format-money";
import { moneyGraphQLRequest } from "@/lib/gql-client";
import {
  categoriesOfKind,
  moneyCategoryById,
  moneyCategoryLabel,
  type MoneyCategoryRow,
} from "@/lib/money-category-ui";
import { MONEY_COLD_INSIGHTS_TRANSACTIONS_EMPTY } from "@/lib/money-cold-path-copy";
import {
  MONEY_TRANSACTION_CREATE_MUTATION,
  MONEY_TRANSACTION_DELETE_MUTATION,
  MONEY_TRANSACTION_UPDATE_MUTATION,
} from "@/lib/money-gql-documents";
import type { MoneyLedgerEmptyState } from "@/lib/money-ledger-presets";
import {
  invalidateMoneyWorkspaceQueries,
  moneyTransactionsQueryOptions,
} from "@/lib/money-query-options";
import { moneyQuickPickChipCls } from "@/lib/money-quick-pick-chip-cls";
import {
  filterStreamMode,
  groupTransactionsByDate,
  type StreamFilterMode,
} from "@/lib/money-stream-group";
import { colorByIndex } from "@/lib/theme-chart-palette";
import { useInViewOnce } from "@/lib/use-in-view-once";
import { queryErrorMessage, toUserFacingMessage } from "@/lib/user-facing-error";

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
  currency,
  deferFetchUntilVisible = false,
  emptyState,
}: {
  filterQuery: string;
  activeWorkspaceId: string;
  accounts: AnalyticsLookupAccount[];
  categories: MoneyCategoryRow[];
  currency: string;
  deferFetchUntilVisible?: boolean;
  emptyState?: MoneyLedgerEmptyState;
}) {
  const queryClient = useQueryClient();
  const notify = useNotify();
  const { resolved, style } = useTheme();
  const { ref: viewportRef, isInView } = useInViewOnce();

  const [mode, setMode] = useState<StreamFilterMode>("all");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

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
    return raw.map((row) => ({
      ...row,
      accountName: accountById.get(row.accountId)?.name ?? null,
    }));
  }, [transactionsQuery.data?.data, accountById]);

  const filteredRows = useMemo(
    () => filterStreamMode(enrichedRows, mode, search),
    [enrichedRows, mode, search],
  );

  const todayKey = new Date().toISOString().slice(0, 10);
  const groups = useMemo(
    () => groupTransactionsByDate(filteredRows, todayKey),
    [filteredRows, todayKey],
  );

  const handleQuickCategory = async (
    rowId: string,
    categoryId: string,
  ) => {
    try {
      setBusyId(rowId);
      await moneyGraphQLRequest(MONEY_TRANSACTION_UPDATE_MUTATION, {
        id: rowId,
        input: { categoryId: categoryId || null },
      });
      await invalidateMoneyWorkspaceQueries(queryClient);
      notify.success("Category updated", "Saved inline.");
    } catch (err: unknown) {
      notify.error("Update failed", toUserFacingMessage(err, "Try again."));
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (row: (typeof enrichedRows)[number]) => {
    try {
      setBusyId(row.id);
      await moneyGraphQLRequest(MONEY_TRANSACTION_CREATE_MUTATION, {
        input: {
          accountId: row.accountId,
          kind: row.kind,
          amountMinor: row.amountMinor,
          occurredAt: new Date().toISOString(),
          categoryId: row.categoryId,
          merchantId: row.merchantId,
          notes: row.notes,
          tagIds: row.tagIds,
          excludeFromAnalyticsAndBudget: row.excludeFromAnalyticsAndBudget,
        },
      });
      await invalidateMoneyWorkspaceQueries(queryClient);
      notify.success("Duplicated", "Added a copy for today.");
    } catch (err: unknown) {
      notify.error("Duplicate failed", toUserFacingMessage(err, "Try again."));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (rowId: string) => {
    try {
      setBusyId(rowId);
      await moneyGraphQLRequest(MONEY_TRANSACTION_DELETE_MUTATION, { id: rowId });
      await invalidateMoneyWorkspaceQueries(queryClient);
      setExpandedId((cur) => (cur === rowId ? null : cur));
      notify.success("Deleted", "Transaction removed.");
    } catch (err: unknown) {
      notify.error("Delete failed", toUserFacingMessage(err, "Try again."));
    } finally {
      setBusyId(null);
    }
  };

  const loadErr = queryErrorMessage(transactionsQuery.error);

  return (
    <div ref={viewportRef} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-[min(100%,14rem)] flex-1">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search merchant, note, or account…"
            aria-label="Search transactions"
            className="h-9 w-full rounded-full border border-border bg-surface px-4 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30"
          />
        </div>
        <div
          role="radiogroup"
          aria-label="Stream filter mode"
          className="flex flex-wrap items-center gap-1.5"
        >
          {STREAM_MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setMode(m.id)}
                className={moneyQuickPickChipCls(active)}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {loadErr ? (
        <Alert variant="error" title="Couldn’t load stream" description={loadErr} />
      ) : null}

      {transactionsQuery.isLoading ? (
        <div className="space-y-3" role="status" aria-busy="true">
          <Skeleton className="h-7 w-40 rounded-[var(--radius-sm)]" />
          <Skeleton className="h-14 w-full rounded-[var(--radius-md)]" />
          <Skeleton className="h-14 w-full rounded-[var(--radius-md)]" />
          <Skeleton className="h-14 w-full rounded-[var(--radius-md)]" />
        </div>
      ) : groups.length === 0 ? (
        <AnalyticsEmptyState
          title={emptyState?.title ?? MONEY_COLD_INSIGHTS_TRANSACTIONS_EMPTY.title}
          description={emptyState?.description ?? MONEY_COLD_INSIGHTS_TRANSACTIONS_EMPTY.description}
          action={emptyState?.primaryAction ?? { href: "/money/new", label: "New transaction" }}
        />
      ) : (
        <div className="divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface">
          {groups.map((group) => (
            <section key={group.dateKey} aria-label={group.label}>
              <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-surface/95 px-4 py-2 text-xs font-medium backdrop-blur-sm">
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
                  {formatMinor(group.netMinor, currency)}
                </span>
              </header>

              <ul className="divide-y divide-border">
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
                  const isExpanded = expandedId === row.id;
                  const isBusy = busyId === row.id;
                  const kindCategories =
                    row.kind === "transfer"
                      ? []
                      : categoriesOfKind(categories, row.kind);

                  return (
                    <li key={row.id} className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId((cur) => (cur === row.id ? null : row.id))
                        }
                        aria-expanded={isExpanded}
                        className="flex w-full items-center justify-between gap-3 text-left transition-colors duration-150 hover:opacity-90 focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: dotColor }}
                            aria-hidden
                          />
                          <span className="truncate text-sm font-medium text-foreground">
                            {title}
                          </span>
                          {row.accountName ? (
                            <span className="hidden shrink-0 rounded-[var(--radius-sm)] bg-muted-surface px-2 py-0.5 text-xs text-muted sm:inline-block">
                              {row.accountName}
                            </span>
                          ) : null}
                        </div>
                        <span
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
                            ? `+${formatMinor(row.amountMinor, currency)}`
                            : row.kind === "expense"
                              ? `-${formatMinor(row.amountMinor, currency)}`
                              : formatMinor(row.amountMinor, currency)}
                        </span>
                      </button>

                      <div
                        className={cn(
                          "grid transition-[grid-template-rows,opacity] duration-200",
                          isExpanded
                            ? "mt-3 grid-rows-[1fr] opacity-100"
                            : "grid-rows-[0fr] opacity-0",
                        )}
                      >
                        <div className="overflow-hidden">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              {kindCategories.length > 0 ? (
                                <Select
                                  aria-label="Quick category"
                                  value={row.categoryId ?? ""}
                                  disabled={isBusy}
                                  onChange={(e) =>
                                    void handleQuickCategory(row.id, e.target.value)
                                  }
                                  className="h-8 text-xs"
                                >
                                  <option value="">Uncategorized</option>
                                  {kindCategories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.name}
                                    </option>
                                  ))}
                                </Select>
                              ) : null}
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={isBusy}
                                onClick={() => void handleDuplicate(row)}
                              >
                                Duplicate
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={isBusy}
                                onClick={() => void handleDelete(row.id)}
                                className="text-signal-debt hover:text-signal-debt"
                              >
                                Delete
                              </Button>
                            </div>
                            <Link
                              href={`/money/transactions/${row.id}`}
                              className="text-xs font-medium text-accent underline-offset-2 hover:underline"
                            >
                              Full edit
                            </Link>
                          </div>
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

      {transactionsQuery.data?.hasMore || page > 1 ? (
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
          <span className="text-xs text-muted tabular-nums">Page {page}</span>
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
    </div>
  );
}

"use client";

import { moneyCreateInput } from "@/lib/money-create-request-client";

import { MONEY_RECORD_SURFACE, MONEY_RECORD_HEADER, MONEY_RECORD_LIST, MONEY_RECORD_ROW } from "@/lib/money-record-styles";

import { MoneyWidgetFiltersButton } from "@/components/money-widget-filters-button";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  defaultAnalyticsFilters,
  type AnalyticsFiltersValue,
  type AnalyticsLookupMerchant,
  type AnalyticsLookupRecurrence,
  type AnalyticsLookupTag,
  type AnalyticsWorkspaceRow,
} from "@/components/analytics-filters";
import {
  MoneyTransactionStreamSkeleton,
  MoneyWidgetReportsSkeleton,
} from "@/components/money-analytics-skeleton";
import { MoneyStatementPeriod, MoneyStatementTotals, MoneyStatementRowsSkeleton } from "@/components/money-statement";
import { moneyCurrencyAccountScope, moneyLedgerFilters, moneyLedgerPage, moneyLedgerReturnHref, moneyStatementLedgerHref, moneyStatementMonth } from "@/lib/money-statement";
import { MoneyDashboardSkeleton } from "@/components/money-dashboard-skeleton";
import { MoneyNLInputBar } from "@/components/money-nl-input-bar";
import { parseMoneyFormKind, type MoneyFormKind } from "@/lib/money-form-kind-defaults";
import { type MoneyHomeView } from "@/lib/money-home-url";
import { MoneyTransactionStream } from "@/components/money-transaction-stream";
import { MoneyWorkspaceSettings } from "@/components/money-workspace-settings";
import { useTheme } from "@/components/theme-provider";
import { useWorkspaceCurrency } from "@/components/money-workspace-provider";
import { useNotify } from "@/components/notification-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MoneyChipSelect } from "@/components/money-chip-select";
import { Skeleton } from "@/components/ui/skeleton";
import { MoneyTransactionMoreFields } from "@/components/money-transaction-more-fields";
import { buildQuery } from "@/lib/analytics-build-query";
import { analyticsFiltersEqual } from "@/lib/analytics-graphql-filters";
import { cn } from "@/lib/cn";
import { formatMoneyEntryAmount, parseMoneyEntryAmount } from "@/lib/money-entry-amount";
import { formatCompactMinor, formatMinor } from "@/lib/format-money";
import { moneyGraphQLRequest } from "@/lib/gql-client";
import {
  filterMoneyWidgetCategories,
  moneyCategoryById,
  moneyCategoryLabel,
  sortMoneyCategoriesByParent,
  type MoneyCategoryRow,
} from "@/lib/money-category-ui";
import { parseMoneyDescription } from "@/lib/money-description";
import { parseMoneyCommand } from "@/lib/money-command-parser";
import {
  MONEY_SET_ACTIVE_WORKSPACE_MUTATION,
  MONEY_TRANSACTION_CREATE_MUTATION,
} from "@/lib/money-gql-documents";
import {
  mergeLedgerPresetQuery,
  MONEY_LEDGER_SPENDING,
  moneyLedgerScopePreset,
  parseMoneyLedgerScopeId,
  resolveLedgerPresetCategoryIds,
} from "@/lib/money-ledger-presets";
import { foldDiacritics } from "@/lib/money-nl-parser";
import {
  invalidateMoneyTransactionQueries,
  invalidateMoneyWorkspaceQueries,
  moneyAnalyticsAdvancedLookupsQueryOptions,
  moneyAnalyticsBudgetsQueryOptions,
  moneyAnalyticsChartLookupsQueryOptions,
  moneyAnalyticsDistributionQueryOptions,
  moneyAnalyticsMerchantLookupsQueryOptions,
  moneyBootstrapQueryOptions,
  type MoneyAccountLookup,
} from "@/lib/money-query-options";
import { SHELL_DASHBOARD_STACK, SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { colorByKey } from "@/lib/theme-chart-palette";
import { cadenceLabel, getRecurrenceFormCadences, type RecurrenceFormCadence } from "@/lib/recurrence";
import { queryErrorMessage } from "@/lib/user-facing-error";

const MoneyTransactionForm = dynamic(
  () => import("@/components/money-transaction-form").then((m) => m.MoneyTransactionForm),
  { loading: () => <MoneyDashboardSkeleton /> },
);

const MoneyCommandReportsWidget = dynamic(
  () =>
    import("@/components/money-command-reports-widget").then((m) => ({
      default: m.MoneyCommandReportsWidget,
    })),
  { ssr: false, loading: MoneyWidgetReportsSkeleton },
);

function todayLocalDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

type MoneyCommandLocation = {
  view?: MoneyHomeView;
  edit?: string;
  returnTo?: string;
  kind?: string;
  instrumentId?: string;
  filterQuery?: string;
};

export function MoneyCommandCenter({
  userSub,
  authenticated,
  location = {},
}: {
  userSub?: string;
  authenticated: boolean;
  location?: MoneyCommandLocation;
}) {
  const router = useRouter();
  const notify = useNotify();
  const queryClient = useQueryClient();
  const { resolved, style } = useTheme();

  const {
    workspaceId: coreWorkspaceId,
    defaultCurrency,
    refreshWorkspaceCurrency,
    workspaceReady,
  } = useWorkspaceCurrency();
  const canRunMoneyQueries = authenticated;

  const [commandInput, setCommandInput] = useState("");
  const quickFormId = useId();
  const quickFormRef = useRef<HTMLFormElement>(null);
  const pendingCreate = useRef<{ id: string; bodyKey: string } | null>(null);
  const submitLock = useRef(false);
  const [showDefaultView, setShowDefaultView] = useState(Boolean(location.view));
  const [pendingWorkspaceId, setPendingWorkspaceId] = useState<string | null>(
    null,
  );
  const [advancedFilterLookups, setAdvancedFilterLookups] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filter state for transactions / entity detail views
  const requestedMonth = new URLSearchParams(location.filterQuery).get("month");
  const spendingScope = new URLSearchParams(location.filterQuery).get("scope") === "spending";
  const [draft, setDraft] = useState<AnalyticsFiltersValue>(() =>
    location.view === "transactions" ? moneyLedgerFilters(location.filterQuery) : moneyStatementMonth(requestedMonth),
  );
  const [applied, setApplied] = useState<AnalyticsFiltersValue>(() =>
    location.view === "transactions" ? moneyLedgerFilters(location.filterQuery) : moneyStatementMonth(requestedMonth),
  );
  const [isFilterPending, startFilterTransition] = useTransition();

  // Inline quick-add transaction overrides
  const [overrideKind, setOverrideKind] = useState<MoneyFormKind | null>(null);
  const [overrideAmount, setOverrideAmount] = useState<string | null>(null);
  const [overrideCategoryId, setOverrideCategoryId] = useState<string | null>(
    null,
  );
  const [overrideAccountId, setOverrideAccountId] = useState<string | null>(
    null,
  );
  const [manualDate, setDateValue] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [manualMerchantId, setMerchantId] = useState<string | null>(null);
  const [manualTags, setTagInput] = useState<string | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [excluded, setExcluded] = useState(false);
  const [repeat, setRepeat] = useState<RecurrenceFormCadence | "">("");
  const [toAccountId, setToAccountId] = useState<string | null>(null);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [submittingTx, setSubmittingTx] = useState(false);
  const [accountsActionsOpen, setAccountsActionsOpen] = useState(false);
  const [accountsSearch, setAccountsSearch] = useState("");
  const [categoriesActionsOpen, setCategoriesActionsOpen] = useState(false);
  const [categoriesSearch, setCategoriesSearch] = useState("");
  const [categoryParentFilter, setCategoryParentFilter] = useState("");
  const [categoriesKindFilter, setCategoriesKindFilter] = useState<
    "all" | "income" | "expense"
  >("all");

  const bootstrapQuery = useQuery({
    ...moneyBootstrapQueryOptions(),
    enabled: canRunMoneyQueries,
  });

  const workspaces = useMemo(
    () => (bootstrapQuery.data?.workspaces ?? []) as AnalyticsWorkspaceRow[],
    [bootstrapQuery.data?.workspaces],
  );
  const resolvedWorkspaceId = useMemo(() => {
    let resolvedId = coreWorkspaceId ?? "";
    if (!workspaces.some((workspace) => workspace.id === resolvedId)) {
      resolvedId =
        workspaces.find((workspace) => workspace.isDefault)?.id ??
        workspaces[0]?.id ??
        resolvedId;
    }
    return resolvedId;
  }, [coreWorkspaceId, workspaces]);
  const activeWorkspaceId = pendingWorkspaceId ?? resolvedWorkspaceId;
  const workspaceSyncPending =
    pendingWorkspaceId != null ||
    (resolvedWorkspaceId !== "" &&
      resolvedWorkspaceId !== (coreWorkspaceId ?? ""));

  const chartLookupsQuery = useQuery({
    ...moneyAnalyticsChartLookupsQueryOptions(activeWorkspaceId),
    enabled:
      canRunMoneyQueries &&
      workspaceReady &&
      !workspaceSyncPending &&
      Boolean(activeWorkspaceId),
  });

  const advancedLookupsQuery = useQuery({
    ...moneyAnalyticsAdvancedLookupsQueryOptions(activeWorkspaceId),
    enabled:
      canRunMoneyQueries &&
      workspaceReady &&
      !workspaceSyncPending &&
      Boolean(activeWorkspaceId) &&
      advancedFilterLookups,
  });

  const accounts = useMemo(
    () =>
      (workspaceSyncPending
        ? []
        : (chartLookupsQuery.data?.moneyAccounts ?? [])) as MoneyAccountLookup[],
    [workspaceSyncPending, chartLookupsQuery.data?.moneyAccounts],
  );
  const categories = useMemo(
    () =>
      (workspaceSyncPending
        ? []
        : (chartLookupsQuery.data?.moneyCategories ?? [])) as MoneyCategoryRow[],
    [workspaceSyncPending, chartLookupsQuery.data?.moneyCategories],
  );
  const categoryById = useMemo(() => moneyCategoryById(categories), [categories]);
  const tags = useMemo(
    () =>
      (workspaceSyncPending
        ? []
        : (chartLookupsQuery.data?.moneyTags ?? [])) as AnalyticsLookupTag[],
    [workspaceSyncPending, chartLookupsQuery.data?.moneyTags],
  );
  const merchants = useMemo(
    () =>
      (workspaceSyncPending
        ? []
        : (advancedLookupsQuery.data?.moneyMerchants ??
          [])) as AnalyticsLookupMerchant[],
    [workspaceSyncPending, advancedLookupsQuery.data?.moneyMerchants],
  );
  const recurrenceTemplates = useMemo(
    () =>
      (workspaceSyncPending
        ? []
        : (advancedLookupsQuery.data?.moneyRecurrenceTemplates ??
          [])) as AnalyticsLookupRecurrence[],
    [
      workspaceSyncPending,
      advancedLookupsQuery.data?.moneyRecurrenceTemplates,
    ],
  );

  const initialKind = parseMoneyFormKind(location.kind);
  const initialView = showDefaultView ? location.view : undefined;
  const editId = initialView === "transactions" ? location.edit : undefined;
  const specializedCreate = initialView === "quick-add" &&
    (initialKind === "investment" || initialKind === "loan" || Boolean(location.instrumentId));
  const intent = useMemo(() => {
    if (initialView === "quick-add" && !commandInput.trim()) return { mode: "add-transaction", raw: "" } as const;
    const view = initialView === "quick-add" ? "" : initialView;
    return parseMoneyCommand(view || commandInput, { accounts, categories });
  }, [initialView, commandInput, accounts, categories]);
  const quickAdd = intent.mode === "add-transaction" && !specializedCreate;
  const [merchantPickerOpen, setMerchantPickerOpen] = useState(false);
  const merchantQuery = useQuery({
    ...moneyAnalyticsMerchantLookupsQueryOptions(activeWorkspaceId),
    enabled: quickAdd && canRunMoneyQueries && workspaceReady &&
      !workspaceSyncPending && Boolean(activeWorkspaceId),
  });

  const homeFilterQuery = useMemo(
    () => mergeLedgerPresetQuery(buildQuery(applied), MONEY_LEDGER_SPENDING),
    [applied],
  );

  const monthFilterQuery = useMemo(
    () => buildQuery(defaultAnalyticsFilters()),
    [],
  );

  const categoryCurrencyQuery = moneyCurrencyAccountScope(monthFilterQuery, accounts, defaultCurrency);
  const distributionQuery = useQuery({
    ...moneyAnalyticsDistributionQueryOptions(
      activeWorkspaceId,
      categoryCurrencyQuery ?? "",
    ),
    enabled:
      canRunMoneyQueries &&
      workspaceReady &&
      !workspaceSyncPending &&
      Boolean(activeWorkspaceId) &&
      categoryCurrencyQuery !== null &&
      (intent.mode === "categories" || intent.mode === "category-detail"),
  });

  const budgetsQuery = useQuery({
    ...moneyAnalyticsBudgetsQueryOptions(activeWorkspaceId, intent.mode === "home" ? homeFilterQuery : monthFilterQuery),
    placeholderData: undefined,
    enabled:
      canRunMoneyQueries &&
      workspaceReady &&
      !workspaceSyncPending &&
      Boolean(activeWorkspaceId) &&
      (intent.mode === "home" || intent.mode === "categories" || intent.mode === "category-detail"),
  });

  const spendByCategoryId = useMemo(() => {
    const map = new Map<string, number>();
    const dist = distributionQuery.data?.moneyAnalyticsDistribution;
    for (const row of dist?.pieSpend ?? []) {
      if (row.categoryId) {
        map.set(row.categoryId, (map.get(row.categoryId) ?? 0) + row.valueMinor);
      }
    }
    for (const row of dist?.pieIncome ?? []) {
      if (row.categoryId) {
        map.set(row.categoryId, (map.get(row.categoryId) ?? 0) + row.valueMinor);
      }
    }
    return map;
  }, [distributionQuery.data?.moneyAnalyticsDistribution]);

  const budgetByCategoryId = useMemo(() => {
    const map = new Map<
      string,
      {
        limitMinor: number;
        spentMinor: number;
        progressPct: number;
        overBudget: boolean;
      }
    >();
    const budgets = budgetsQuery.data?.moneyAnalyticsBudgets?.budgets ?? [];
    for (const b of budgets) {
      if (b.scopeType === "category" && b.scopeId) {
        map.set(b.scopeId, {
          limitMinor: b.effectiveLimitAmountMinor,
          spentMinor: b.spentAmountMinor,
          progressPct: b.progressPct,
          overBudget: b.overBudget,
        });
      }
    }
    return map;
  }, [budgetsQuery.data?.moneyAnalyticsBudgets?.budgets]);

  const clearDraft = useCallback(() => {
    setOverrideKind(null);
    setOverrideAmount(null);
    setOverrideCategoryId(null);
    setOverrideAccountId(null);
    setDateValue(null);
    setMoreOpen(false);
    setMerchantPickerOpen(false);
    setMerchantId(null);
    setTagInput(null);
    setNotes(null);
    setExcluded(false);
    setRepeat("");
    setToAccountId(null);
    setQuickError(null);
  }, []);

  const handleSetCommand = useCallback((next: string) => {
    setQuickError(null);
    if (!next || !quickAdd) clearDraft();
    if (initialView !== "quick-add" || specializedCreate) setShowDefaultView(false);
    setCommandInput(next);
  }, [clearDraft, initialView, quickAdd, specializedCreate]);

  const handleClearCommand = useCallback(() => handleSetCommand(""), [handleSetCommand]);

  const [filtersTouched, setFiltersTouched] = useState(false);

  // Scoped filterQuery for account-detail / category-detail / transactions
  const scopedFilterQuery = useMemo(() => {
    if (intent.mode === "account-detail") {
      return buildQuery({ ...applied, accountIds: [intent.account.id] });
    }
    if (intent.mode === "category-detail") {
      return buildQuery({ ...applied, categoryIds: [intent.category.id] });
    }
    const base = buildQuery(applied);
    if (initialView === "transactions" && spendingScope) return mergeLedgerPresetQuery(base, MONEY_LEDGER_SPENDING);
    if (initialView !== "reports" || !location.filterQuery) return base;
    const legacy = new URLSearchParams(location.filterQuery);
    const params = new URLSearchParams(base);
    if (!filtersTouched) {
      for (const key of new Set(legacy.keys())) {
        if (key === "ledger") continue;
        params.delete(key);
        for (const value of legacy.getAll(key)) params.append(key, value);
      }
    }
    const query = params.toString();
    const scope = moneyLedgerScopePreset(parseMoneyLedgerScopeId(legacy.get("ledger")));
    return scope ? mergeLedgerPresetQuery(query, scope, resolveLedgerPresetCategoryIds(scope, categories)) : query;
  }, [applied, categories, filtersTouched, intent, initialView, location.filterQuery, spendingScope]);

  const dirty = !analyticsFiltersEqual(draft, applied);
  const activeFilterCount =
    applied.accountIds.length +
    applied.categoryIds.length +
    applied.merchantIds.length +
    applied.tagIds.length +
    (applied.recurrence !== "all" ? 1 : 0) +
    applied.kinds.length;

  const handleApplyFilters = useCallback(() => {
    setFiltersTouched(true);
    if (initialView === "transactions" && !editId) {
      window.history.replaceState(null, "", moneyLedgerReturnHref(draft, requestedMonth, spendingScope));
    }
    startFilterTransition(() => {
      setApplied({ ...draft });
    });
  }, [draft, editId, initialView, requestedMonth, spendingScope]);

  const handleResetFilters = useCallback(() => {
    setFiltersTouched(true);
    const fresh = spendingScope ? moneyStatementMonth(requestedMonth) : defaultAnalyticsFilters();
    setDraft(fresh);
    if (initialView === "transactions" && !editId) {
      window.history.replaceState(null, "", moneyLedgerReturnHref(fresh, requestedMonth, spendingScope));
    }
    startFilterTransition(() => {
      setApplied(fresh);
    });
  }, [editId, initialView, requestedMonth, spendingScope]);

  const handleWorkspaceChange = useCallback(
    async (nextWorkspaceId: string) => {
      if (!nextWorkspaceId || nextWorkspaceId === activeWorkspaceId) return;
      clearDraft();
      setPendingWorkspaceId(nextWorkspaceId);
      setError(null);
      try {
        await moneyGraphQLRequest(MONEY_SET_ACTIVE_WORKSPACE_MUTATION, {
          workspaceId: nextWorkspaceId,
        });
        await refreshWorkspaceCurrency();
        await invalidateMoneyWorkspaceQueries(queryClient);
      } catch (err) {
        setError(queryErrorMessage(err) ?? "Unable to switch workspace");
      } finally {
        setPendingWorkspaceId(null);
      }
    },
    [activeWorkspaceId, clearDraft, queryClient, refreshWorkspaceCurrency],
  );

  // Inline NL quick-add state
  const nlParsed = useMemo(
    () =>
      parseMoneyDescription(
        notes ?? (intent.mode === "add-transaction" ? intent.raw : ""),
        { categories, accounts, tags, merchants: merchantQuery.data?.moneyMerchants, currency: defaultCurrency },
      ),
    [notes, intent, categories, accounts, tags, merchantQuery.data?.moneyMerchants, defaultCurrency],
  );
  const merchantId = manualMerchantId ?? nlParsed.merchantId ?? "";
  const selectedMerchantName = merchantQuery.data?.moneyMerchants.find((merchant) => merchant.id === merchantId)?.name;
  const tagInput = manualTags ?? nlParsed.tagNames.join(" ");
  const dateValue = manualDate ?? nlParsed.date ?? todayLocalDateString();

  const effectiveKind = overrideKind ??
    (initialView === "quick-add" ? initialKind : null) ??
    nlParsed.kind;
  const effectiveAmount = overrideAmount ?? (notes == null ? nlParsed.amountInput : "");
  const categoryForDraft = categories.find((c) =>
    c.id === (overrideCategoryId ?? nlParsed.categoryId) && c.kind === effectiveKind);
  const effectiveCategoryId = categoryForDraft?.id ?? "";
  const effectiveAccountId =
    overrideAccountId ?? nlParsed.accountId ?? accounts[0]?.id ?? "";
  const effectiveToAccountId = toAccountId ?? nlParsed.toAccountId ?? "";
  const accountReady = workspaceReady && !workspaceSyncPending && Boolean(activeWorkspaceId);

  const effectiveCategoryLabel = useMemo(() => {
    const found = categories.find((c) => c.id === effectiveCategoryId);
    return found ? moneyCategoryLabel(found, categoryById) : "Category";
  }, [categories, categoryById, effectiveCategoryId]);

  const selectedAccount = accounts.find((account) => account.id === effectiveAccountId);
  const effectiveAccountLabel = selectedAccount?.name ?? "Account";
  const entryCurrency = selectedAccount?.currency ?? defaultCurrency;

  async function handleQuickAddSubmit() {
    if (submitLock.current || !accountReady) return;
    const fail = (message: string) => setQuickError(message);
    if (!selectedAccount) {
      fail("Choose an account to save this transaction.");
      return;
    }
    if (effectiveKind === "transfer" && !accounts.some((account) =>
      account.id === effectiveToAccountId && account.id !== effectiveAccountId)) {
      fail("Choose a different destination account.");
      return;
    }
    const minor = parseMoneyEntryAmount(effectiveAmount, entryCurrency);
    if (minor == null || minor <= 0) {
      fail("Enter a positive amount to save.");
      return;
    }
    submitLock.current = true;
    setQuickError(null);
    setSubmittingTx(true);
    try {
      const ledgerKind =
        effectiveKind === "income" || effectiveKind === "transfer"
          ? effectiveKind
          : "expense";
      const body: Record<string, unknown> = {
        accountId: effectiveAccountId,
        amountMinor: minor,
        kind: ledgerKind,
      };
      if (ledgerKind !== "transfer" && effectiveCategoryId) {
        body.categoryId = effectiveCategoryId;
      }
      if (ledgerKind === "transfer") body.toAccountId = effectiveToAccountId;
      if (dateValue) {
        body.occurredAt = new Date(`${dateValue}T12:00:00`).toISOString();
      }
      const savedNotes = (notes ?? nlParsed.title).trim();
      if (savedNotes) body.notes = savedNotes;
      if (merchantId) body.merchantId = merchantId;
      const tagNames = manualTags == null ? nlParsed.tagNames : [...new Set(manualTags.trim().split(/\s+/).filter(Boolean))];
      if (tagNames.length) body.tagNames = tagNames;
      if (excluded) body.excludeFromAnalyticsAndBudget = true;
      if (repeat && ledgerKind !== "transfer") {
        const merchantName = selectedMerchantName;
        const name = savedNotes || merchantName || categoryForDraft?.name || "Recurring transaction";
        body.recurrence = { cadence: repeat, name: name.slice(0, 200) };
      }
      await moneyGraphQLRequest<{ moneyTransactionCreate: { id: string } }>(
        MONEY_TRANSACTION_CREATE_MUTATION,
        { input: moneyCreateInput(pendingCreate, body, activeWorkspaceId) },
      );
      pendingCreate.current = null;
      notify.success("Transaction added", formatMinor(minor, entryCurrency));
      handleClearCommand();
      void invalidateMoneyTransactionQueries(queryClient);
      router.push("/money/transactions");
    } catch (err) {
      fail(queryErrorMessage(err) ?? "Unable to save transaction. Please try again.");
    } finally {
      submitLock.current = false;
      setSubmittingTx(false);
    }
  }

  const filteredAccounts = useMemo(() => {
    let list = accounts;
    if (intent.mode === "accounts" && intent.query) {
      const q = foldDiacritics(intent.query);
      list = list.filter((a) => foldDiacritics(a.name).includes(q));
    }
    if (accountsSearch.trim()) {
      const sq = foldDiacritics(accountsSearch.trim());
      list = list.filter((a) => foldDiacritics(a.name).includes(sq));
    }
    return list;
  }, [accounts, accountsSearch, intent]);

  const categoryParents = useMemo(() => {
    const parentIds = new Set(categories.map((category) => category.parentId));
    return categories
      .filter((category) => parentIds.has(category.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [categories]);
  const filteredCategories = useMemo(
    () => filterMoneyWidgetCategories(
      categories,
      categoriesSearch,
      categoriesKindFilter,
      categoryParentFilter,
      intent.mode === "categories" ? intent.query : undefined,
    ),
    [categories, categoriesKindFilter, categoriesSearch, categoryParentFilter, intent],
  );

  const streamFiltersProps = useMemo(
    () => ({
      value: draft,
      onChange: setDraft,
      onApply: handleApplyFilters,
      onReset: handleResetFilters,
      applying: isFilterPending,
      dirty,
      activeCount: activeFilterCount,
      canReset: !analyticsFiltersEqual(applied, defaultAnalyticsFilters()),
      merchants,
      recurrenceTemplates,
      workspaces,
      onWorkspaceChange: (id: string) => {
        void handleWorkspaceChange(id);
      },
      switchingWorkspace: workspaceSyncPending,
      userSub,
      onAdvancedFiltersNeeded: () => setAdvancedFilterLookups(true),
    }),
    [
      activeFilterCount,
      applied,
      dirty,
      draft,
      handleApplyFilters,
      handleResetFilters,
      handleWorkspaceChange,
      isFilterPending,
      merchants,
      recurrenceTemplates,
      userSub,
      workspaceSyncPending,
      workspaces,
    ],
  );

  const statementAccountIds = accounts
    .filter((account) => account.currency === defaultCurrency && !["savings", "investment", "loan"].includes(account.type))
    .map((account) => account.id);
  const statementTotalsQuery = mergeLedgerPresetQuery(buildQuery({ ...applied, accountIds: statementAccountIds }), MONEY_LEDGER_SPENDING);

  return (
    <div className={cn(SHELL_FULL_SPAN, SHELL_DASHBOARD_STACK)}>
      <div className="money-foldable-safe mx-auto flex w-full max-w-4xl @container flex-col gap-6">
        {error ? (
          <Alert variant="error" title="Workspace error" description={error} />
        ) : null}

        {/* Active Mode Content */}
        <div
          key={intent.mode}
          className="fx-fade-in [contain:layout_style]"
          style={{ viewTransitionName: "money-command-content" }}
        >
        {intent.mode === "home" ? (
          <section aria-label="Monthly statement" className="grid gap-12">
            <div className="grid gap-2">
              <MoneyStatementPeriod from={applied.fromDate} to={applied.toDate} onChange={(month) => {
                router.replace(`/money?${new URLSearchParams({ month })}`, { scroll: false });
              }} />
              {chartLookupsQuery.isError ? (
                <Alert variant="error" title="Could not load accounts" description={<Button variant="secondary" onClick={() => void chartLookupsQuery.refetch()}>Retry</Button>} />
              ) : <MoneyStatementTotals
                workspaceId={activeWorkspaceId}
                query={statementTotalsQuery}
                currency={defaultCurrency}
                ready={accountReady && chartLookupsQuery.isSuccess}
                hasAccounts={statementAccountIds.length > 0}
                workspaceBudget={budgetsQuery.data?.moneyAnalyticsBudgets.budgets.find((budget) => budget.scopeType === "workspace")}
                budgetLoading={budgetsQuery.isLoading}
              />}
            </div>
            <div className="grid">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-medium tracking-tight">Activity</h2>
                <Link href={moneyStatementLedgerHref(applied.fromDate.slice(0, 7))} className="fx-press flex min-h-11 items-center text-sm text-muted hover:text-accent">
                  View all <span aria-hidden className="ms-1 text-accent">↗</span>
                </Link>
              </div>
              {accountReady ? (
                <MoneyTransactionStream
                  filterQuery={homeFilterQuery}
                  activeWorkspaceId={activeWorkspaceId}
                  accounts={accounts}
                  categories={categories}
                  currency={defaultCurrency}
                  compact
                  statement
                  emptyState={MONEY_LEDGER_SPENDING.emptyState}
                />
              ) : <MoneyStatementRowsSkeleton />}
            </div>
          </section>
        ) : null}

        {intent.mode === "accounts" ? (
          <div className="grid gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <MoneyWidgetFiltersButton
                  expanded={accountsActionsOpen}
                  onToggle={() => setAccountsActionsOpen((open) => !open)}
                  count={accountsSearch.trim() ? 1 : 0}
                />
              </div>

              {accountsActionsOpen ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border bg-surface p-4">
                  <div className="min-w-[min(100%,14rem)] flex-1">
                    <Input
                      type="search"
                      value={accountsSearch}
                      onChange={(e) => setAccountsSearch(e.target.value)}
                      placeholder="Search accounts…"
                      aria-label="Search accounts"
                      className="min-h-11"
                    />
                  </div>
                  <Link
                    href="/money/settings/accounts"
                    className="fx-press inline-flex min-h-9 items-center rounded-[var(--radius-sm)] border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted-surface"
                  >
                    Manage accounts
                  </Link>
                </div>
              ) : null}
            </div>

            <section
              aria-label="Accounts"
              className={cn(MONEY_RECORD_SURFACE, MONEY_RECORD_LIST)}
            >
            {chartLookupsQuery.isLoading ? <MoneyStatementRowsSkeleton accountRows /> : filteredAccounts.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted">
                No matching accounts found.
              </div>
            ) : (
              <ul className={MONEY_RECORD_LIST}>
                {filteredAccounts.map((acc) => (
                  <li key={acc.id}>
                    <button
                      type="button"
                      onClick={() => handleSetCommand(`a ${acc.name}`)}
                      className="fx-press grid min-h-12 w-full grid-cols-[minmax(0,1fr)_minmax(4.5rem,auto)] items-baseline gap-3 py-3 text-left transition-colors hover:text-accent"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="min-w-0 [overflow-wrap:anywhere]">
                          {acc.name}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "max-w-[min(35cqi,16ch)] text-end font-medium [overflow-wrap:anywhere]",
                          acc.balanceMinor >= 0
                            ? "text-foreground"
                            : "text-signal-debt",
                        )}
                      >
                        {formatMinor(acc.balanceMinor, acc.currency)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            </section>
          </div>
        ) : null}

        {intent.mode === "account-detail" ? (
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-md)] border border-border bg-surface p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-lg font-semibold text-foreground">
                    {intent.account.name}
                  </h2>
                  <span className="rounded-[var(--radius-sm)] border border-border bg-background px-2 py-0.5 text-sm text-muted">
                    {intent.account.type}
                  </span>
                </div>
                <p className="mt-1 text-base font-semibold tabular-nums text-foreground">
                  {formatCompactMinor(
                    intent.account.balanceMinor,
                    intent.account.currency,
                  )}
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => handleSetCommand("a")}
              >
                Back to accounts
              </Button>
            </div>
            {activeWorkspaceId ? (
              <MoneyTransactionStream
                filterQuery={scopedFilterQuery}
                activeWorkspaceId={activeWorkspaceId}
                accounts={accounts}
                categories={categories}
                tags={tags}
                currency={defaultCurrency}
                filters={streamFiltersProps}
              />
            ) : null}
          </div>
        ) : null}

        {intent.mode === "categories" ? (
          <div className="grid gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <MoneyWidgetFiltersButton
                  expanded={categoriesActionsOpen}
                  onToggle={() => setCategoriesActionsOpen((open) => !open)}
                  count={Number(Boolean(categoriesSearch.trim())) + Number(categoriesKindFilter !== "all") + Number(Boolean(categoryParentFilter))}
                />
              </div>

              {categoriesActionsOpen ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border bg-surface p-4">
                  <div className="min-w-[min(100%,14rem)] flex-1">
                    <Input
                      type="search"
                      value={categoriesSearch}
                      onChange={(e) => setCategoriesSearch(e.target.value)}
                      placeholder="Search categories…"
                      aria-label="Search categories"
                      className="min-h-11"
                    />
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="Category kind filter"
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {(
                      [
                        { id: "all", label: "All" },
                        { id: "income", label: "Income" },
                        { id: "expense", label: "Expense" },
                      ] as const
                    ).map((opt) => {
                      const active = categoriesKindFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            setCategoriesKindFilter(opt.id);
                            if (opt.id !== "all" && categoryById.get(categoryParentFilter)?.kind !== opt.id) {
                              setCategoryParentFilter("");
                            }
                          }}
                          className={cn(
                            "fx-press inline-flex min-h-9 items-center justify-center rounded-[var(--radius-sm)] border px-3 py-1.5 text-sm font-medium transition-[border-color,background-color,color] duration-150 focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring",
                            active
                              ? "border-accent bg-[color-mix(in_oklab,var(--accent)_16%,var(--surface))] text-foreground"
                              : "border-border bg-surface text-muted hover:border-foreground/30 hover:text-foreground",
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <MoneyChipSelect
                    aria-label="Category parent"
                    value={categoryParentFilter}
                    onSelect={(choice) => setCategoryParentFilter(choice)}
                    items={[
                      { id: "", label: "All parents" },
                      ...categoryParents
                        .filter((category) => categoriesKindFilter === "all" || category.kind === categoriesKindFilter)
                        .map((category) => ({
                          id: category.id,
                          label: category.name,
                          usageCount: category.usageCount,
                        })),
                    ]}
                  />
                  <Link
                    href="/money/settings/categories"
                    className="fx-press inline-flex min-h-9 items-center rounded-[var(--radius-sm)] border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted-surface"
                  >
                    Manage categories
                  </Link>
                </div>
              ) : null}
            </div>

            <section
              aria-label="Categories"
              className="grid gap-6"
            >
              {(["income", "expense"] as const).map((kind) => {
                const items = sortMoneyCategoriesByParent(
                  filteredCategories.filter((category) => category.kind === kind),
                  categoryById,
                );
                const groupTotal = items.reduce(
                  (s, c) => s + (spendByCategoryId.get(c.id) ?? 0),
                  0,
                );
                return (
                  <section
                    key={kind}
                    aria-label={kind === "income" ? "Income" : "Expense"}
                    className={MONEY_RECORD_SURFACE}
                  >
                    <header className={cn(MONEY_RECORD_HEADER, "flex items-center justify-between")}>
                      <span className="text-muted">
                        {kind === "income" ? "Income" : "Expense"}
                      </span>
                      <span
                        className={cn(
                          "tabular-nums",
                          kind === "income"
                            ? "text-signal-surplus"
                            : "text-foreground",
                        )}
                      >
                        {formatCompactMinor(groupTotal, defaultCurrency)}
                      </span>
                    </header>
                    {chartLookupsQuery.isLoading ? (
                      <div className={cn(MONEY_RECORD_ROW, "flex items-center gap-3")} aria-busy="true">
                        <Skeleton className="size-2.5 shrink-0 rounded-full" />
                        <div className="min-w-0 flex-1">
                          <Skeleton className="h-5 w-28 max-w-full rounded-[var(--radius-sm)]" />
                        </div>
                        <Skeleton className="h-4 w-12 shrink-0 rounded-[var(--radius-sm)]" />
                      </div>
                    ) : items.length === 0 ? (
                      <p className="px-4 py-3 text-sm text-muted">
                        {kind === "income"
                          ? "No matching income categories."
                          : "No matching expense categories."}
                      </p>
                    ) : (
                      <ul className={MONEY_RECORD_LIST}>
                        {items.map((cat) => {
                          const totalMinor = spendByCategoryId.get(cat.id) ?? 0;
                          const budget = budgetByCategoryId.get(cat.id);
                          return (
                            <li key={cat.id}>
                              <button
                                type="button"
                                onClick={() => handleSetCommand(`c ${cat.name}`)}
                                className={cn(
                                  "fx-press flex min-h-12 w-full flex-col gap-2 py-3 text-left transition-colors hover:text-accent",
                                  cat.parentId && categoryById.has(cat.parentId) && "ps-8",
                                )}
                              >
                                <div className="flex w-full items-center gap-3">
                                  <span
                                    aria-hidden
                                    className="size-2.5 shrink-0 rounded-full"
                                    style={{
                                      backgroundColor: colorByKey(resolved, cat.id, style),
                                    }}
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="min-w-0 [overflow-wrap:anywhere]">
                                      {moneyCategoryLabel(cat, categoryById)}
                                    </p>
                                  </div>
                                  <span title={formatMinor(totalMinor, defaultCurrency)} className="max-w-[min(35cqi,16ch)] text-end font-medium [overflow-wrap:anywhere]">
                                    {formatMinor(totalMinor, defaultCurrency)}
                                  </span>
                                </div>
                                {budget ? (
                                  <div className="flex w-full items-center gap-3 pl-5">
                                    <div className="h-1.5 flex-1 overflow-hidden rounded-[var(--radius-sm)] bg-border">
                                      <div
                                        className={cn(
                                          "h-full rounded-[var(--radius-sm)]",
                                          budget.overBudget
                                            ? "bg-signal-debt"
                                            : "bg-accent",
                                        )}
                                        style={{
                                          width: `${Math.min(100, Math.max(0, budget.progressPct))}%`,
                                        }}
                                      />
                                    </div>
                                    <span className="shrink-0 text-sm tabular-nums text-muted">
                                      {Math.round(budget.progressPct)}% of{" "}
                                      {formatCompactMinor(
                                        budget.limitMinor,
                                        defaultCurrency,
                                      )}
                                    </span>
                                  </div>
                                ) : null}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                );
              })}
            </section>
          </div>
        ) : null}

        {intent.mode === "category-detail" ? (
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-md)] border border-border bg-surface p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-lg font-semibold text-foreground">
                    {moneyCategoryLabel(intent.category, categoryById)}
                  </h2>
                  <span className="rounded-[var(--radius-sm)] border border-border bg-background px-2 py-0.5 text-sm text-muted">
                    {intent.category.kind}
                  </span>
                </div>
                <p className="mt-1 text-base font-semibold tabular-nums text-foreground">
                  {formatCompactMinor(
                    spendByCategoryId.get(intent.category.id) ?? 0,
                    defaultCurrency,
                  )}
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => handleSetCommand("c")}
              >
                Back to categories
              </Button>
            </div>
            {activeWorkspaceId ? (
              <MoneyTransactionStream
                filterQuery={scopedFilterQuery}
                activeWorkspaceId={activeWorkspaceId}
                accounts={accounts}
                categories={categories}
                tags={tags}
                currency={defaultCurrency}
                filters={streamFiltersProps}
              />
            ) : null}
          </div>
        ) : null}

        {intent.mode === "transactions" ? (
          <div>
            {accountReady ? (
              <MoneyTransactionStream
                filterQuery={scopedFilterQuery}
                activeWorkspaceId={activeWorkspaceId}
                accounts={accounts}
                categories={categories}
                tags={tags}
                currency={defaultCurrency}
                filters={streamFiltersProps}
                scopeLabel={spendingScope ? "Spending accounts" : undefined}
                syncEditUrl={initialView === "transactions"}
                initialPage={moneyLedgerPage(new URLSearchParams(location.filterQuery).get("page"))}
                editId={editId}
                editReturnTo={location.returnTo}
                detailReturnTo={moneyLedgerReturnHref(applied, requestedMonth, spendingScope)}
              />
            ) : (
              <MoneyTransactionStreamSkeleton showFilters={!editId} showScopeCaption={!editId} />
            )}
          </div>
        ) : null}

        {intent.mode === "reports" ? (
          <MoneyCommandReportsWidget
            workspaceId={activeWorkspaceId}
            currency={defaultCurrency}
            accounts={accounts}
            categories={categories}
            tags={tags}
            filterQuery={scopedFilterQuery}
            filters={streamFiltersProps}
            enabled={
              canRunMoneyQueries &&
              chartLookupsQuery.isSuccess &&
              workspaceReady &&
              !workspaceSyncPending &&
              Boolean(activeWorkspaceId)
            }
          />
        ) : null}

        {intent.mode === "settings" ? (
          <div>
            <MoneyWorkspaceSettings variant="stream" />
          </div>
        ) : null}

        {specializedCreate ? (
          <section aria-label="Quick add transaction" className="grid gap-6">
            <MoneyTransactionForm
              mode="transaction"
              initialKind={location.kind}
              initialInstrumentId={location.instrumentId}
            />
          </section>
        ) : null}

        {quickAdd ? (
          <section aria-label="Quick add transaction" className="grid gap-6 fx-fade-in">
            <form
              id={quickFormId}
              ref={quickFormRef}
              className="grid min-w-0 gap-6"
              onSubmit={(event) => {
                event.preventDefault();
                void handleQuickAddSubmit();
              }}
            >
              <label className="grid gap-2 text-sm text-muted">
                Amount
                <span className="flex flex-wrap items-baseline gap-3">
                  <input
                    className="w-[min(10ch,100%)] bg-transparent text-[clamp(2.625rem,10cqi,6rem)] font-light leading-none tracking-tight text-foreground"
                    inputMode="decimal"
                    value={effectiveAmount}
                    onChange={(event) => setOverrideAmount(formatMoneyEntryAmount(event.target.value, entryCurrency))}
                    placeholder="0"
                  />
                  <span>{entryCurrency}</span>
                </span>
              </label>
              <Field label="Description">
                <Input value={notes ?? ""} onChange={(event) => setNotes(event.target.value)} placeholder="Lunch" />
              </Field>
              <MoneyNLInputBar
                statementEntry
                submitLabel="Save transaction"
                busyLabel="Saving…"
                hideInput
                pickerAppearance="filter"
                alwaysSearchAccounts
                value={commandInput}
                onChange={handleSetCommand}
                parsed={nlParsed}
                kind={effectiveKind}
                onSelectKind={setOverrideKind}
                amountMajor={effectiveAmount}
                onChangeAmount={setOverrideAmount}
                currency={entryCurrency}
                categoryLabel={effectiveCategoryId ? effectiveCategoryLabel : ""}
                accountLabel={effectiveAccountLabel}
                dateLabel={dateValue}
                categories={categories.map((c) => ({
                  id: c.id,
                  kind: c.kind,
                  name: c.name,
                  parentName: c.parentId ? categoryById.get(c.parentId)?.name : undefined,
                  usageCount: c.usageCount,
                }))}
                selectedCategoryId={effectiveCategoryId}
                onSelectCategory={(id) => {
                  setOverrideCategoryId(id);
                  const category = categoryById.get(id);
                  if (category) setOverrideKind(category.kind);
                }}
                accounts={accounts.map((a) => ({
                  id: a.id,
                  name: a.name,
                  type: a.type,
                  balanceLabel: formatMinor(a.balanceMinor, a.currency),
                  usageCount: a.usageCount,
                }))}
                selectedAccountId={effectiveAccountId}
                destinationAccount={{ selectedId: effectiveToAccountId, onSelect: setToAccountId }}
                onSelectAccount={setOverrideAccountId}
                dateValue={dateValue}
                onChangeDate={setDateValue}
                onSubmitShortcut={() => quickFormRef.current?.requestSubmit()}
                moreOpen={moreOpen}
                onMoreOpenChange={(open) => {
                  if (!open) setMerchantPickerOpen(false);
                  setMoreOpen(open);
                }}
                moreDetails={
                  <MoneyTransactionMoreFields
                    merchantPicker={{
                      trigger: selectedMerchantName ?? "No merchant",
                      triggerLabel: `Merchant: ${selectedMerchantName ?? "No merchant"}`,
                      open: merchantPickerOpen,
                      onOpenChange: setMerchantPickerOpen,
                      selectedId: merchantId,
                      onSelect: setMerchantId,
                      emptyMessage: merchantQuery.isError ? "Could not load merchants." : merchantQuery.isFetching ? "Loading merchants…" : "No merchants yet.",
                      rows: [
                        { id: "", label: "No merchant" },
                        ...(merchantQuery.data?.moneyMerchants ?? []).map((merchant) => ({
                          id: merchant.id, label: merchant.name, usageCount: merchant.usageCount,
                        })),
                      ],
                    }}
                    tags={
                      <Field label="Tags" hint="Separate tags with spaces.">
                        <Input value={tagInput} onChange={(event) => setTagInput(event.target.value)} />
                      </Field>
                    }
                    hideNotes
                    notes={notes ?? nlParsed.title}
                    onNotesChange={setNotes}
                    excluded={excluded}
                    onExcludedChange={setExcluded}
                  >
                    {effectiveKind !== "transfer" ? (
                      <Field group label="Repeat this transaction">
                        <MoneyChipSelect value={repeat} onSelect={(choice) => setRepeat(choice as RecurrenceFormCadence | "")}
                          aria-label="Repeat this transaction"
                          items={[
                            { id: "", label: "One time" },
                            ...getRecurrenceFormCadences().map((cadence) => ({ id: cadence, label: cadenceLabel(cadence) })),
                          ]}
                        />
                      </Field>
                    ) : null}
                  </MoneyTransactionMoreFields>
                }
                submitting={submittingTx}
                submitDisabled={submittingTx || !accountReady}
              />
              {quickError ? <Alert variant="error" title={quickError} /> : null}
            </form>
          </section>
        ) : null}
        </div>
      </div>
    </div>
  );
}

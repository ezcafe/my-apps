"use client";

import { MoneyWidgetFiltersButton } from "@/components/money-widget-filters-button";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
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
  MoneyHairlineSummaryStripSkeleton,
  MoneyTransactionStreamSkeleton,
  MoneyWidgetReportsSkeleton,
} from "@/components/money-analytics-skeleton";
import { MoneyLedgerSummaryStats } from "@/components/money-ledger-summary-stats";
import { MoneyDashboardSkeleton } from "@/components/money-dashboard-skeleton";
import { MoneyNLInputBar } from "@/components/money-nl-input-bar";
import { parseMoneyFormKind, type MoneyFormKind } from "@/lib/money-form-kind-defaults";
import { moneyHomeUrl } from "@/lib/money-home-url";
import { MoneyTransactionStream } from "@/components/money-transaction-stream";
import { MoneyWorkspaceSettings } from "@/components/money-workspace-settings";
import { useTheme } from "@/components/theme-provider";
import { useWorkspaceCurrency } from "@/components/money-workspace-provider";
import { useNotify } from "@/components/notification-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { buildQuery } from "@/lib/analytics-build-query";
import { analyticsFiltersEqual } from "@/lib/analytics-graphql-filters";
import { cn } from "@/lib/cn";
import { formatMinor, parseMajorToMinor } from "@/lib/format-money";
import { moneyGraphQLRequest } from "@/lib/gql-client";
import {
  moneyCategoryById,
  moneyCategoryLabel,
  type MoneyCategoryRow,
} from "@/lib/money-category-ui";
import { parseMoneyCommand } from "@/lib/money-command-parser";
import {
  MONEY_SET_ACTIVE_WORKSPACE_MUTATION,
  MONEY_TRANSACTION_CREATE_MUTATION,
} from "@/lib/money-gql-documents";
import {
  defaultFiltersForLedgerPreset,
  mergeLedgerPresetQuery,
  MONEY_LEDGER_SPENDING,
  moneyLedgerStatCardOrder,
  moneyLedgerScopePreset,
  parseMoneyLedgerScopeId,
  resolveLedgerPresetCategoryIds,
} from "@/lib/money-ledger-presets";
import { foldDiacritics, parseTransactionNL } from "@/lib/money-nl-parser";
import {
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
import {
  prefersReducedMotion,
  withViewTransition,
} from "@/lib/microinteractions";
import { colorByIndex } from "@/lib/theme-chart-palette";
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

type QuickJumpChip = {
  id: "accounts" | "categories" | "transactions" | "reports" | "settings";
  label: string;
  command: string;
  shortcut: string;
};

const QUICK_JUMP_CHIPS: ReadonlyArray<QuickJumpChip> = [
  { id: "accounts", label: "Accounts", command: "a", shortcut: "a" },
  { id: "categories", label: "Categories", command: "c", shortcut: "c" },
  { id: "transactions", label: "Transactions", command: "t", shortcut: "t" },
  { id: "reports", label: "Reports", command: "r", shortcut: "r" },
  { id: "settings", label: "Settings", command: "s", shortcut: "s" },
];

function todayLocalDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

type MoneyCommandLocation = {
  view?: string;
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
  const extraFieldsId = useId();
  const quickFormRef = useRef<HTMLFormElement>(null);
  const submitLock = useRef(false);
  const [showDefaultView, setShowDefaultView] = useState(Boolean(location.view));
  const [pendingWorkspaceId, setPendingWorkspaceId] = useState<string | null>(
    null,
  );
  const [advancedFilterLookups, setAdvancedFilterLookups] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filter state for transactions / entity detail views
  const [draft, setDraft] = useState<AnalyticsFiltersValue>(() =>
    defaultAnalyticsFilters(),
  );
  const [applied, setApplied] = useState<AnalyticsFiltersValue>(() =>
    defaultAnalyticsFilters(),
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
  const [dateValue, setDateValue] = useState<string>(() =>
    todayLocalDateString(),
  );
  const [showAllFields, setShowAllFields] = useState(false);
  const [merchantId, setMerchantId] = useState("");
  const [tagInput, setTagInput] = useState("");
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
    const view = initialView === "reports" || initialView === "settings" || initialView === "transactions"
      ? initialView
      : "";
    return parseMoneyCommand(view || commandInput, { accounts, categories });
  }, [initialView, commandInput, accounts, categories]);
  const quickAdd = intent.mode === "add-transaction" && !specializedCreate;
  const merchantQuery = useQuery({
    ...moneyAnalyticsMerchantLookupsQueryOptions(activeWorkspaceId),
    enabled: quickAdd && showAllFields && canRunMoneyQueries && workspaceReady &&
      !workspaceSyncPending && Boolean(activeWorkspaceId),
  });

  const homeFilterQuery = useMemo(() => {
    const base = defaultFiltersForLedgerPreset(
      MONEY_LEDGER_SPENDING,
      accounts,
      categories,
    );
    return mergeLedgerPresetQuery(buildQuery(base), MONEY_LEDGER_SPENDING);
  }, [accounts, categories]);

  const monthFilterQuery = useMemo(
    () => buildQuery(defaultAnalyticsFilters()),
    [],
  );

  const distributionQuery = useQuery({
    ...moneyAnalyticsDistributionQueryOptions(
      activeWorkspaceId,
      monthFilterQuery,
    ),
    enabled:
      canRunMoneyQueries &&
      workspaceReady &&
      !workspaceSyncPending &&
      Boolean(activeWorkspaceId) &&
      (intent.mode === "categories" || intent.mode === "category-detail"),
  });

  const budgetsQuery = useQuery({
    ...moneyAnalyticsBudgetsQueryOptions(activeWorkspaceId, monthFilterQuery),
    enabled:
      canRunMoneyQueries &&
      workspaceReady &&
      !workspaceSyncPending &&
      Boolean(activeWorkspaceId) &&
      (intent.mode === "categories" || intent.mode === "category-detail"),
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
    setDateValue(todayLocalDateString());
    setShowAllFields(false);
    setMerchantId("");
    setTagInput("");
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

  const handleWidgetJump = (next: string) => {
    if (!prefersReducedMotion()) {
      withViewTransition(() => handleSetCommand(next));
    } else {
      handleSetCommand(next);
    }
  };

  useEffect(() => {
    const onWindowKeyDown = (e: globalThis.KeyboardEvent) => {
      const target =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : e.target instanceof HTMLElement
            ? e.target
            : null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable
        ) {
          return;
        }
      }
      const isSlash =
        e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey;
      const isCmdK =
        (e.metaKey || e.ctrlKey) &&
        !e.altKey &&
        e.key.toLowerCase() === "k";
      if (!isSlash && !isCmdK) return;

      const el = document.getElementById("money-command-input");
      if (el instanceof HTMLInputElement) {
        e.preventDefault();
        el.focus();
      }
    };
    window.addEventListener("keydown", onWindowKeyDown);
    return () => window.removeEventListener("keydown", onWindowKeyDown);
  }, []);

  const handleClearCommand = useCallback(() => {
    handleSetCommand("");
    const el = document.getElementById("money-command-input");
    if (el instanceof HTMLInputElement) el.focus();
  }, [handleSetCommand]);

  const handleCommandKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        if (e.key === "Enter") e.preventDefault();
        return;
      }
      if (quickAdd && e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        quickFormRef.current?.requestSubmit();
      }
      if (e.key === "Escape" && commandInput.length > 0) {
        e.preventDefault();
        handleClearCommand();
      }
    },
    [commandInput.length, handleClearCommand, quickAdd],
  );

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
  }, [applied, categories, filtersTouched, intent, initialView, location.filterQuery]);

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
    startFilterTransition(() => {
      setApplied({ ...draft });
    });
  }, [draft]);

  const handleResetFilters = useCallback(() => {
    setFiltersTouched(true);
    const fresh = defaultAnalyticsFilters();
    setDraft(fresh);
    startFilterTransition(() => {
      setApplied(fresh);
    });
  }, []);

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
      parseTransactionNL(
        intent.mode === "add-transaction" ? intent.raw : "",
        {
          categories: categories.map((c) => ({
            id: c.id,
            name: c.name,
            kind: c.kind,
          })),
          accounts: accounts.map((a) => ({ id: a.id, name: a.name })),
          currency: defaultCurrency,
        },
      ),
    [intent, categories, accounts, defaultCurrency],
  );

  const effectiveKind = overrideKind ??
    (initialView === "quick-add" ? initialKind : null) ??
    nlParsed.kind;
  const effectiveAmount = overrideAmount ?? nlParsed.amountInput;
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

  const effectiveAccountLabel = useMemo(() => {
    const found = accounts.find((a) => a.id === effectiveAccountId);
    return found ? found.name : "Account";
  }, [accounts, effectiveAccountId]);

  async function handleQuickAddSubmit() {
    if (submitLock.current || !accountReady) return;
    const fail = (message: string) => setQuickError(message);
    if (!accounts.some((account) => account.id === effectiveAccountId)) {
      fail("Choose an account to save this transaction.");
      return;
    }
    if (effectiveKind === "transfer" && !accounts.some((account) =>
      account.id === effectiveToAccountId && account.id !== effectiveAccountId)) {
      fail("Choose a different destination account.");
      return;
    }
    const minor = parseMajorToMinor(effectiveAmount, defaultCurrency);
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
      const tagNames = [...new Set(tagInput.trim().split(/\s+/).filter(Boolean))];
      if (tagNames.length) body.tagNames = tagNames;
      if (excluded) body.excludeFromAnalyticsAndBudget = true;
      if (repeat && ledgerKind !== "transfer") {
        const merchantName = merchantQuery.data?.moneyMerchants.find((m) => m.id === merchantId)?.name;
        const name = savedNotes || merchantName || categoryForDraft?.name || "Recurring transaction";
        body.recurrence = { cadence: repeat, name: name.slice(0, 200) };
      }
      await moneyGraphQLRequest<{ moneyTransactionCreate: { id: string } }>(
        MONEY_TRANSACTION_CREATE_MUTATION,
        { input: body },
      );
      notify.success("Transaction added", "Your entry was saved.");
      handleClearCommand();
      void invalidateMoneyWorkspaceQueries(queryClient);
    } catch (err) {
      notify.error(
        "Unable to save transaction",
        queryErrorMessage(err) ?? "Please try again.",
      );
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

  const filteredCategories = useMemo(() => {
    let list = categories;
    if (intent.mode === "categories" && intent.query) {
      const q = foldDiacritics(intent.query);
      list = list.filter((c) => foldDiacritics(c.name).includes(q));
    }
    if (categoriesSearch.trim()) {
      const sq = foldDiacritics(categoriesSearch.trim());
      list = list.filter((c) => foldDiacritics(c.name).includes(sq));
    }
    if (categoriesKindFilter !== "all") {
      list = list.filter((c) => c.kind === categoriesKindFilter);
    }
    return list;
  }, [categories, categoriesKindFilter, categoriesSearch, intent]);

  const streamFiltersProps = useMemo(
    () => ({
      value: draft,
      onChange: setDraft,
      onApply: handleApplyFilters,
      onReset: handleResetFilters,
      applying: isFilterPending,
      dirty,
      activeCount: activeFilterCount,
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

  const statCardOrder = useMemo(
    () => moneyLedgerStatCardOrder(MONEY_LEDGER_SPENDING),
    [],
  );

  const isChipActive = useCallback(
    (chipId: QuickJumpChip["id"]) => {
      if (chipId === "accounts") {
        return intent.mode === "accounts" || intent.mode === "account-detail";
      }
      if (chipId === "categories") {
        return (
          intent.mode === "categories" || intent.mode === "category-detail"
        );
      }
      return intent.mode === chipId;
    },
    [intent.mode],
  );

  const modeBadgeLabel = useMemo(() => {
    switch (intent.mode) {
      case "home":
        return "Overview";
      case "accounts":
        return "Accounts";
      case "account-detail":
        return intent.account.name;
      case "categories":
        return "Categories";
      case "category-detail":
        return moneyCategoryLabel(intent.category, categoryById);
      case "transactions":
        return "Transactions";
      case "reports":
        return "Reports";
      case "settings":
        return "Settings";
      case "add-transaction":
        return "Quick add";
    }
  }, [categoryById, intent]);

  return (
    <div className={cn(SHELL_FULL_SPAN, SHELL_DASHBOARD_STACK)}>
      <div className="money-foldable-safe mx-auto flex w-full max-w-4xl @container flex-col gap-6">
        {error ? (
          <Alert variant="error" title="Workspace error" description={error} />
        ) : null}

        {/* Centered 2036 Command Bar */}
        <section
          aria-label="Money command bar"
          className="rounded-[var(--radius-md)] border border-border bg-surface p-[clamp(0.75rem,2.5cqi,1.25rem)] fx-fade-in"
        >
          <div className="flex h-12 min-w-0 items-center gap-2 rounded-[var(--radius-md)] border border-border bg-background px-1.5 transition-[border-color,box-shadow] duration-200 has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring/25">
            <Input
              id="money-command-input"
              form={quickAdd ? quickFormId : undefined}
              type="text"
              value={commandInput}
              onChange={(e) => handleSetCommand(e.target.value)}
              onKeyDown={handleCommandKeyDown}
              placeholder="Type a command (a, c, t, r, s) or add a transaction (e.g. Lunch $18)..."
              aria-label="Money command bar"
              className="h-full flex-1 border-0! bg-transparent! py-0! pl-2.5! pr-0! focus-visible:ring-0!"
            />
            <span title={modeBadgeLabel} className="max-w-[40%] shrink-0 truncate rounded-[var(--radius-sm)] border border-border bg-background px-2 py-0.5 text-sm font-medium text-muted">
              {modeBadgeLabel}
            </span>
            {commandInput.length > 0 ? (
              <button
                type="button"
                onClick={handleClearCommand}
                aria-label="Clear command"
                className="fx-hit-40 fx-press inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-sm font-medium text-muted transition-colors hover:bg-muted-surface hover:text-foreground"
              >
                ×
              </button>
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {QUICK_JUMP_CHIPS.map((chip) => {
              const active = isChipActive(chip.id);
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    if (chip.id === "transactions" || chip.id === "reports" || chip.id === "settings") {
                      router.push(active ? "/money" : moneyHomeUrl(chip.id));
                      return;
                    }
                    if (initialView === "quick-add") setShowDefaultView(false);
                    handleWidgetJump(active ? "" : chip.command);
                  }}
                  aria-pressed={active}
                  className={cn(
                    "fx-press inline-flex min-h-9 [@media(pointer:coarse)]:min-h-11 items-center gap-2 rounded-[var(--radius-sm)] border px-3 py-1.5 text-sm font-medium transition-[border-color,background-color,color]",
                    active
                      ? "border-accent bg-accent text-accent-foreground"
                      : "border-border bg-background text-foreground hover:border-foreground/30",
                  )}
                >
                  <span>{chip.label}</span>
                  <kbd
                    className={cn(
                      "rounded-[var(--radius-sm)] px-1.5 py-0.5 text-sm font-normal [@media(pointer:coarse)_and_(hover:none)]:hidden",
                      active
                        ? "bg-accent-foreground/15 text-accent-foreground"
                        : "bg-surface text-muted",
                    )}
                  >
                    {chip.shortcut}
                  </kbd>
                </button>
              );
            })}
          </div>
        </section>

        {/* Active Mode Content */}
        <div
          key={intent.mode}
          className="fx-fade-in [contain:layout_style]"
          style={{ viewTransitionName: "money-command-content" }}
        >
        {intent.mode === "home" ? (
          <div className="flex flex-col gap-6">
            {workspaceSyncPending || !activeWorkspaceId ? (
              <>
                <MoneyHairlineSummaryStripSkeleton slots={3} />
                <MoneyTransactionStreamSkeleton compact showFilters />
              </>
            ) : (
              <>
                <MoneyLedgerSummaryStats
                  filterQuery={homeFilterQuery}
                  workspaceId={activeWorkspaceId}
                  currency={defaultCurrency}
                  enabled={canRunMoneyQueries && workspaceReady}
                  cardOrder={statCardOrder}
                />
                <MoneyTransactionStream
                  filterQuery={homeFilterQuery}
                  activeWorkspaceId={activeWorkspaceId}
                  accounts={accounts}
                  categories={categories}
                  tags={tags}
                  currency={defaultCurrency}
                  compact
                  filters={streamFiltersProps}
                />
              </>
            )}
          </div>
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
                      className="h-9 rounded-[var(--radius-sm)] px-3 py-1.5 text-sm"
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
              className="divide-y divide-border overflow-clip rounded-[var(--radius-md)] border border-border bg-surface"
            >
            <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-muted-surface px-4 py-2 text-sm font-semibold backdrop-blur-sm">
              <span className="text-muted">Accounts</span>
              <span className="tabular-nums text-foreground">
                {formatMinor(
                  filteredAccounts.reduce((s, a) => s + a.balanceMinor, 0),
                  defaultCurrency,
                )}
              </span>
            </header>
            {filteredAccounts.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted">
                No matching accounts found.
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {filteredAccounts.map((acc, idx) => (
                  <li key={acc.id}>
                    <button
                      type="button"
                      onClick={() => handleSetCommand(`a ${acc.name}`)}
                      className="fx-press flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-background"
                    >
                      <span
                        aria-hidden
                        className="size-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor: colorByIndex(resolved, idx, style),
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">
                          {acc.name}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 text-sm font-semibold tabular-nums",
                          acc.balanceMinor >= 0
                            ? "text-foreground"
                            : "text-signal-debt",
                        )}
                      >
                        {formatMinor(acc.balanceMinor, acc.currency)}
                      </span>
                      <span aria-hidden className="text-sm text-muted">
                        ›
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
                  {formatMinor(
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
                  count={(categoriesSearch.trim() ? 1 : 0) + (categoriesKindFilter !== "all" ? 1 : 0)}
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
                      className="h-9 rounded-[var(--radius-sm)] px-3 py-1.5 text-sm"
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
                          onClick={() => setCategoriesKindFilter(opt.id)}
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
            {filteredCategories.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted">
                No matching categories found.
              </div>
            ) : (
              (["income", "expense"] as const).map((kind) => {
                const items = filteredCategories.filter((c) => c.kind === kind);
                if (items.length === 0) return null;
                const groupTotal = items.reduce(
                  (s, c) => s + (spendByCategoryId.get(c.id) ?? 0),
                  0,
                );
                return (
                  <section
                    key={kind}
                    aria-label={kind === "income" ? "Income" : "Expense"}
                    className="overflow-clip rounded-[var(--radius-md)] border border-border bg-surface"
                  >
                    <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-muted-surface px-4 py-2 text-sm font-semibold backdrop-blur-sm">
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
                        {formatMinor(groupTotal, defaultCurrency)}
                      </span>
                    </header>
                    <ul className="divide-y divide-border">
                      {items.map((cat, idx) => {
                        const totalMinor = spendByCategoryId.get(cat.id) ?? 0;
                        const budget = budgetByCategoryId.get(cat.id);
                        return (
                          <li key={cat.id}>
                            <button
                              type="button"
                              onClick={() => handleSetCommand(`c ${cat.name}`)}
                              className="fx-press flex w-full flex-col gap-2 px-4 py-3 text-left transition-colors hover:bg-background"
                            >
                              <div className="flex w-full items-center gap-3">
                                <span
                                  aria-hidden
                                  className="size-2.5 shrink-0 rounded-full"
                                  style={{
                                    backgroundColor: colorByIndex(
                                      resolved,
                                      idx,
                                      style,
                                    ),
                                  }}
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-medium text-foreground">
                                    {moneyCategoryLabel(cat, categoryById)}
                                  </p>
                                </div>
                                <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                                  {formatMinor(totalMinor, defaultCurrency)}
                                </span>
                                <span aria-hidden className="text-sm text-muted">
                                  ›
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
                                    {formatMinor(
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
                  </section>
                );
              })
            )}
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
                  {formatMinor(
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
                syncEditUrl={initialView === "transactions"}
                editId={editId}
                editReturnTo={location.returnTo}
              />
            ) : (
              <MoneyTransactionStreamSkeleton />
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
            <h2 className="text-base font-semibold text-foreground">Quick add transaction</h2>
            <MoneyTransactionForm
              mode="transaction"
              initialKind={location.kind}
              initialInstrumentId={location.instrumentId}
            />
          </section>
        ) : null}

        {quickAdd ? (
          <section aria-label="Quick add transaction" className="grid gap-6 fx-fade-in">
            <h2 className="text-base font-semibold text-foreground">Quick add transaction</h2>
            <form
              id={quickFormId}
              ref={quickFormRef}
              className="grid min-w-0 gap-6"
              onSubmit={(event) => {
                event.preventDefault();
                void handleQuickAddSubmit();
              }}
            >
              <MoneyNLInputBar
                hideInput
                value={commandInput}
                onChange={handleSetCommand}
                parsed={nlParsed}
                kind={effectiveKind}
                onSelectKind={setOverrideKind}
                amountMajor={effectiveAmount}
                onChangeAmount={setOverrideAmount}
                currency={defaultCurrency}
                categoryLabel={effectiveCategoryLabel}
                accountLabel={effectiveAccountLabel}
                dateLabel={dateValue}
                categories={categories.map((c) => ({
                  id: c.id,
                  kind: c.kind,
                  name: moneyCategoryLabel(c, categoryById),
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
                }))}
                selectedAccountId={effectiveAccountId}
                onSelectAccount={setOverrideAccountId}
                dateValue={dateValue}
                onChangeDate={setDateValue}
                onSubmitShortcut={() => quickFormRef.current?.requestSubmit()}
                showAllFields={showAllFields}
                onToggleAllFields={() => setShowAllFields((v) => !v)}
                extraFieldsId={extraFieldsId}
                submitting={submittingTx}
                submitDisabled={submittingTx || !accountReady}
              />
              {effectiveKind === "transfer" ? (
                <Field label="To account" required>
                  <Select value={effectiveToAccountId} onChange={(event) => setToAccountId(event.target.value)}>
                    <option value="">Choose an account</option>
                    {accounts.filter((account) => account.id !== effectiveAccountId).map((account) => (
                      <option key={account.id} value={account.id}>{account.name}</option>
                    ))}
                  </Select>
                </Field>
              ) : null}
              <div id={extraFieldsId} role="group" aria-label="Extra fields" hidden={!showAllFields}>
                <div className="grid gap-4 rounded-[var(--radius-md)] border border-border bg-surface p-5">
                  <Field label="Merchant">
                    <Select value={merchantId} onChange={(event) => setMerchantId(event.target.value)}>
                      <option value="">No merchant</option>
                      {(merchantQuery.data?.moneyMerchants ?? []).map((merchant) => (
                        <option key={merchant.id} value={merchant.id}>{merchant.name}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Tags" hint="Separate tags with spaces.">
                    <Input value={tagInput} onChange={(event) => setTagInput(event.target.value)} />
                  </Field>
                  <Field label="Notes">
                    <Textarea value={notes ?? nlParsed.title} onChange={(event) => setNotes(event.target.value)} rows={3} />
                  </Field>
                  <div className="flex items-center gap-2 text-sm text-foreground">
                    <Checkbox checked={excluded} onChange={() => setExcluded((value) => !value)} ariaLabel="Exclude from Analytics and budget" />
                    Exclude from Analytics and budget
                  </div>
                  {effectiveKind !== "transfer" ? (
                    <Field label="Repeat this transaction">
                      <Select value={repeat} onChange={(event) => setRepeat(event.target.value as RecurrenceFormCadence | "")}>
                        <option value="">One time</option>
                        {getRecurrenceFormCadences().map((cadence) => (
                          <option key={cadence} value={cadence}>{cadenceLabel(cadence)}</option>
                        ))}
                      </Select>
                    </Field>
                  ) : null}
                </div>
              </div>
              {quickError ? <Alert variant="error" title={quickError} /> : null}
            </form>
          </section>
        ) : null}
        </div>
      </div>
    </div>
  );
}

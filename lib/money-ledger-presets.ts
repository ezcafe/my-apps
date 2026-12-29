import {
  defaultAnalyticsFilters,
  type AnalyticsFiltersValue,
} from "@/lib/analytics-default-filters";
import { buildQuery } from "@/lib/analytics-build-query";
import {
  MONEY_COLD_LEDGER_BILLS_EMPTY,
  MONEY_COLD_LEDGER_SAVINGS_EMPTY,
  MONEY_COLD_LEDGER_SPENDING_EMPTY,
} from "@/lib/money-cold-path-copy";
import {
  MONEY_SEED_BILLS,
  MONEY_SEED_NECESSITIES,
} from "@/lib/money-seed-defaults";
import type { AnalyticsStatCardId } from "@/components/analytics-stats";
import type { MoneyCategoryRow } from "@/lib/money-category-ui";

export type MoneyLedgerScopeId =
  | "all"
  | "spending"
  | "bills"
  | "savings"
  | "loans"
  | "investments";

export type MoneyLedgerScopeOption = {
  id: MoneyLedgerScopeId;
  label: string;
  preset?: MoneyLedgerPreset;
  accentIndex: number;
};

export type MoneyLedgerEmptyStateIcon =
  | "wallet"
  | "bills"
  | "savings"
  | "loan"
  | "investment"
  | "table"
  | "achievement";

export type MoneyLedgerEmptyState = {
  title: string;
  description: string;
  icon: MoneyLedgerEmptyStateIcon;
  accentChartIndex: number;
  tone?: "default" | "achievement";
  primaryAction?: { href: string; label: string };
  secondaryAction?: { href: string; label: string };
};

export type MoneyLedgerPreset = {
  title: string;
  description: string;
  emptyState: MoneyLedgerEmptyState;
  /** When omitted, the ledger page hides the net-flow trend chart. */
  chart?: {
    title: string;
    description: string;
    compareHint?: string;
  };
  /**
   * Initial Direction / kinds for the filter bar (first load + Reset).
   * Not forced by {@link mergeLedgerPresetQuery} — user Direction picks win.
   */
  defaultKinds?: AnalyticsFiltersValue["kinds"];
  /** Always merged into the transactions query (user filters cannot override). */
  lockedQuery: Partial<{
    /** Prefer {@link defaultKinds} so Direction filters can narrow the query. */
    kinds: AnalyticsFiltersValue["kinds"];
    accountTypes: string[];
    excludeAccountTypes: string[];
    categoryIds: string[];
  }>;
  /** Resolved at runtime from workspace categories (see findSeedBillsCategoryId). */
  lockedCategorySeed?: {
    parentName: typeof MONEY_SEED_NECESSITIES;
    name: typeof MONEY_SEED_BILLS;
  };
};

export const MONEY_LEDGER_SPENDING: MoneyLedgerPreset = {
  title: "Spending",
  description: "Checking, cash, and credit activity this month.",
  emptyState: {
    title: MONEY_COLD_LEDGER_SPENDING_EMPTY.title,
    description: MONEY_COLD_LEDGER_SPENDING_EMPTY.description,
    icon: "wallet",
    accentChartIndex: 0,
    primaryAction: { href: "/money/new", label: "Add transaction" },
  },
  lockedQuery: {
    // Do not lock kinds here — locking all kinds blocked Direction filters
    // (merge always rewrote user expense/income/transfer picks). Account-type
    // exclusion is the spending-scope lock; empty kinds means Direction "All".
    excludeAccountTypes: ["savings", "investment", "loan"],
  },
};

export const MONEY_LEDGER_BILLS: MoneyLedgerPreset = {
  title: "Bills",
  description: "Expenses in your Bills category.",
  emptyState: {
    title: MONEY_COLD_LEDGER_BILLS_EMPTY.title,
    description: MONEY_COLD_LEDGER_BILLS_EMPTY.description,
    icon: "bills",
    accentChartIndex: 5,
    primaryAction: { href: "/money/new", label: "Add bill expense" },
    secondaryAction: { href: "/money/settings/categories", label: "Manage categories" },
  },
  // Expense is the default Direction only — locking it blocked user Direction picks
  // (and Insights ledger scope=bills) the same way Spending used to.
  defaultKinds: ["expense"],
  lockedQuery: {},
  lockedCategorySeed: {
    parentName: MONEY_SEED_NECESSITIES,
    name: MONEY_SEED_BILLS,
  },
  chart: {
    title: "Bills over time",
    description:
      "Cumulative bill expenses (income minus expenses) for the selected range.",
    compareHint: "Solid: this month through today. Dashed: prior month.",
  },
};

export const MONEY_LEDGER_SAVINGS: MoneyLedgerPreset = {
  title: "Savings",
  description: "Deposits, withdrawals, and interest on savings accounts.",
  emptyState: {
    title: MONEY_COLD_LEDGER_SAVINGS_EMPTY.title,
    description: MONEY_COLD_LEDGER_SAVINGS_EMPTY.description,
    icon: "savings",
    accentChartIndex: 3,
    primaryAction: { href: "/money/new?kind=transfer", label: "Record a transfer" },
  },
  lockedQuery: {
    accountTypes: ["savings"],
  },
  chart: {
    title: "Savings activity",
    description:
      "Cumulative net flow on savings accounts for the selected range.",
    compareHint: "Solid: this month through today. Dashed: prior month.",
  },
};

export const MONEY_LEDGER_INVESTMENT: MoneyLedgerPreset = {
  title: "Investments",
  description:
    "Activity on investment accounts (buys, sells, deposits, and withdrawals). Default range is the current calendar month — apply to refresh.",
  emptyState: {
    title: "No investment account activity",
    description:
      "Cash movements on investment accounts show here after you create an instrument and record activity from a holding.",
    icon: "investment",
    accentChartIndex: 4,
    primaryAction: {
      href: "/investments/new",
      label: "Record activity",
    },
  },

  lockedQuery: {
    accountTypes: ["investment"],
  },
};

export const MONEY_LEDGER_LOAN: MoneyLedgerPreset = {
  title: "Loans",
  description:
    "Transactions posted to loan accounts. Default range is the current calendar month — apply to refresh.",
  emptyState: {
    title: "No loan account transactions",
    description:
      "Payments and adjustments on loan accounts appear here after you add a payment from a loan.",
    icon: "loan",
    accentChartIndex: 6,
    primaryAction: { href: "/loans/new", label: "Create loan" },
  },
  lockedQuery: {
    accountTypes: ["loan"],
  },
  chart: {
    title: "Loan account flow",
    description:
      "Cumulative net flow on loan accounts for the selected range.",
    compareHint: "Solid: this month through today. Dashed: prior month.",
  },
};

export const MONEY_LEDGER_SCOPES: readonly MoneyLedgerScopeOption[] = [
  { id: "all", label: "All", accentIndex: 1 },
  {
    id: "spending",
    label: "Spending",
    preset: MONEY_LEDGER_SPENDING,
    accentIndex: 0,
  },
  { id: "bills", label: "Bills", preset: MONEY_LEDGER_BILLS, accentIndex: 5 },
  {
    id: "savings",
    label: "Savings",
    preset: MONEY_LEDGER_SAVINGS,
    accentIndex: 3,
  },
  { id: "loans", label: "Loans", preset: MONEY_LEDGER_LOAN, accentIndex: 6 },
  {
    id: "investments",
    label: "Invest",
    preset: MONEY_LEDGER_INVESTMENT,
    accentIndex: 4,
  },
] as const;

const MONEY_LEDGER_SCOPE_BY_ID: Record<
  Exclude<MoneyLedgerScopeId, "all">,
  MoneyLedgerPreset
> = {
  spending: MONEY_LEDGER_SPENDING,
  bills: MONEY_LEDGER_BILLS,
  savings: MONEY_LEDGER_SAVINGS,
  loans: MONEY_LEDGER_LOAN,
  investments: MONEY_LEDGER_INVESTMENT,
};

export function moneyLedgerScopePreset(
  scopeId: MoneyLedgerScopeId,
): MoneyLedgerPreset | undefined {
  if (scopeId === "all") return undefined;
  return MONEY_LEDGER_SCOPE_BY_ID[scopeId];
}

export function moneyLedgerScopeDescription(scopeId: MoneyLedgerScopeId): string {
  if (scopeId === "all") {
    return "Spending, bills, savings, loan, and investment account activity in the selected range.";
  }
  return moneyLedgerScopePreset(scopeId)?.description ?? "";
}

export function buildMoneyAnalyticsFilterQuery(
  applied: AnalyticsFiltersValue,
  scopeId: MoneyLedgerScopeId,
  categories: ReadonlyArray<
    Pick<MoneyCategoryRow, "id" | "name" | "parentId">
  >,
): string {
  const base = buildQuery(applied);
  const preset = moneyLedgerScopePreset(scopeId);
  if (!preset) return base;
  const resolvedCategoryIds = resolveLedgerPresetCategoryIds(preset, categories);
  return mergeLedgerPresetQuery(
    base,
    preset,
    resolvedCategoryIds.length > 0 ? resolvedCategoryIds : undefined,
  );
}

/** KPI card order tuned per ledger tab scan priority. */
export function moneyLedgerStatCardOrder(
  preset: MoneyLedgerPreset | undefined,
): readonly AnalyticsStatCardId[] {
  if (!preset) {
    return ["expense", "net", "income", "savings"];
  }
  if (preset.title === "Spending") {
    return ["expense", "net", "income", "savings"];
  }
  if (preset.title === "Bills") {
    return ["expense", "income", "net", "savings"];
  }
  if (preset.title === "Savings") {
    return ["net", "income", "expense", "savings"];
  }
  if (preset.title === "Investments") {
    return ["net", "income", "expense", "savings"];
  }
  return ["expense", "net", "income", "savings"];
}

export function parseMoneyLedgerScopeId(
  value: string | null | undefined,
): MoneyLedgerScopeId {
  if (
    value === "spending" ||
    value === "bills" ||
    value === "savings" ||
    value === "loans" ||
    value === "investments"
  ) {
    return value;
  }
  return "all";
}

export function resolveLedgerPresetCategoryIds(
  preset: MoneyLedgerPreset,
  categories: ReadonlyArray<
    Pick<MoneyCategoryRow, "id" | "name" | "parentId">
  >,
): string[] {
  const seed = preset.lockedCategorySeed;
  if (!seed) return preset.lockedQuery.categoryIds ?? [];
  const parent = categories.find(
    (c) => c.name === seed.parentName && c.parentId == null,
  );
  if (!parent) return [];
  const child = categories.find(
    (c) => c.name === seed.name && c.parentId === parent.id,
  );
  return child ? [child.id] : [];
}

/**
 * UI filter defaults that mirror a ledger page’s scope so the filter bar
 * shows matching Accounts / Categories / Direction on first load and Reset.
 * Silent query locks in {@link mergeLedgerPresetQuery} still apply for
 * account types / categories — not for {@link MoneyLedgerPreset.defaultKinds}.
 */
export function defaultFiltersForLedgerPreset(
  preset: MoneyLedgerPreset | undefined,
  accounts: ReadonlyArray<{ id: string; type?: string | null }>,
  categories: ReadonlyArray<
    Pick<MoneyCategoryRow, "id" | "name" | "parentId">
  >,
): AnalyticsFiltersValue {
  const base = defaultAnalyticsFilters();
  if (!preset) return base;

  const { lockedQuery } = preset;
  if (preset.defaultKinds?.length) {
    base.kinds = [...preset.defaultKinds];
  } else if (lockedQuery.kinds?.length) {
    base.kinds = [...lockedQuery.kinds];
  }

  if (lockedQuery.accountTypes?.length) {
    const types = new Set(lockedQuery.accountTypes);
    base.accountIds = accounts
      .filter((a) => a.type != null && types.has(a.type))
      .map((a) => a.id);
  }

  const categoryIds = resolveLedgerPresetCategoryIds(preset, categories);
  if (categoryIds.length > 0) {
    base.categoryIds = categoryIds;
  } else if (lockedQuery.categoryIds?.length) {
    base.categoryIds = [...lockedQuery.categoryIds];
  }

  return base;
}

export function mergeLedgerPresetQuery(
  filterQuery: string,
  preset: MoneyLedgerPreset,
  resolvedCategoryIds?: string[],
): string {
  const sp = new URLSearchParams(filterQuery);
  const { lockedQuery } = preset;
  if (lockedQuery.kinds?.length) {
    sp.delete("kinds");
    for (const k of lockedQuery.kinds) sp.append("kinds", k);
  }
  if (lockedQuery.accountTypes?.length) {
    sp.delete("accountTypes");
    for (const t of lockedQuery.accountTypes) sp.append("accountTypes", t);
  }
  if (lockedQuery.excludeAccountTypes?.length) {
    sp.delete("excludeAccountTypes");
    for (const t of lockedQuery.excludeAccountTypes) {
      sp.append("excludeAccountTypes", t);
    }
  }
  const categoryIds =
    resolvedCategoryIds?.length
      ? resolvedCategoryIds
      : lockedQuery.categoryIds;
  if (categoryIds?.length) {
    sp.delete("categoryIds");
    for (const id of categoryIds) sp.append("categoryIds", id);
  }
  return sp.toString();
}

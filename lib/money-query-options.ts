import { queryOptions, type QueryClient } from "@tanstack/react-query";
import {
  filterQueryToGraphQLAnalyticsInput,
} from "@/lib/analytics-graphql-filters";
import { moneyGraphQLRequest, moneyGraphQLRequestWithPartialData } from "@/lib/gql-client";
import {
  MONEY_ANALYTICS_ATF_QUERY,
  MONEY_ANALYTICS_BUDGETS_QUERY,
  MONEY_ANALYTICS_CHART_LOOKUPS_QUERY,
  MONEY_ANALYTICS_DISTRIBUTION_QUERY,
  MONEY_ANALYTICS_INSIGHTS_QUERY,
  MONEY_ANALYTICS_LEADERS_QUERY,
  MONEY_ANALYTICS_MERCHANT_LOOKUPS_QUERY,
  MONEY_ANALYTICS_ADVANCED_LOOKUPS_QUERY,
  MONEY_ANALYTICS_DASHBOARD_QUERY,
  MONEY_ANALYTICS_OVERVIEW_QUERY,
  MONEY_ANALYTICS_SUMMARY_QUERY,
  MONEY_ANALYTICS_SANKEY_QUERY,
  MONEY_BOOTSTRAP_QUERY,
  MONEY_COMMAND_REPORTS_QUERY,
  MONEY_FORM_BUDGET_STATUS_QUERY,
  MONEY_FORM_LOOKUPS_QUERY,
  MONEY_LIST_RECURRENCE_QUERY,
  MONEY_TRANSACTION_BY_ID_QUERY,
  MONEY_TRANSACTIONS_QUERY,
  MONEY_WORKSPACE_STATE_QUERY,
} from "@/lib/money-gql-documents";
import type { FormBudgetStatusPayload } from "@/lib/money-services/budgets";
import type { MoneyCategoryRow } from "@/lib/money-category-ui";
import type {
  MoneyAnalyticsAtfPayload,
  MoneyAnalyticsBudgetPayload,
  MoneyAnalyticsDistributionPayload,
  MoneyAnalyticsInsightsPayload,
  MoneyAnalyticsLeadersPayload,
  MoneyAnalyticsOverviewPayload,
  MoneyAnalyticsSummaryPayload,
  MoneyAnalyticsSankeyPayload,
} from "@/lib/money-services/analytics";
import type {
  MoneyWorkspaceBootstrapData,
  MoneyWorkspaceCoreData,
} from "@/lib/money-workspace-bootstrap-data";
import { invalidateInvestmentActivityQueries, invalidateInvestmentWorkspaceQueries, investmentKeys } from "@/lib/investment-query-options";
import type { TransactionListSortKey } from "@/lib/validators/money";

export type MoneyAccountLookup = {
  id: string;
  name: string;
  currency: string;
  type: string;
  systemKey?: string | null;
  balanceMinor: number;
  usageCount?: number;
};

export type MoneyMerchantLookup = { id: string; name: string; usageCount?: number };
export type MoneyTopAmountLookup = { amountMinor: number; usageCount?: number };
export type MoneyTagLookup = { id: string; name: string; usageCount?: number };
export type MoneyCategoryLookup = MoneyCategoryRow;
export type MoneyFormLookups = {
  moneyAccounts: MoneyAccountLookup[];
  moneyCategories: MoneyCategoryLookup[];
  moneyMerchants: MoneyMerchantLookup[];
  moneyTopAmounts: MoneyTopAmountLookup[];
  moneyTags: MoneyTagLookup[];
};
export type MoneyAnalyticsChartLookups = {
  moneyAccounts: MoneyAccountLookup[];
  moneyCategories: MoneyCategoryLookup[];
  moneyTags: MoneyTagLookup[];
};
export type MoneyAnalyticsMerchantLookups = {
  moneyMerchants: MoneyMerchantLookup[];
};
export type MoneyAnalyticsRecurrenceLookups = {
  moneyRecurrenceTemplates: MoneyRecurrenceLookup[];
};
export type MoneyAnalyticsAdvancedLookups = {
  moneyMerchants: MoneyMerchantLookup[];
  moneyRecurrenceTemplates: MoneyRecurrenceLookup[];
};

export type MoneyRecurrenceLookup = {
  id: string;
  name: string;
};

export type MoneyTransactionListRow = {
  id: string;
  accountId: string;
  kind: "expense" | "income" | "transfer";
  amountMinor: number;
  occurredAt: string;
  categoryId: string | null;
  merchantId: string | null;
  notes: string | null;
  tagIds: string[];
  excludeFromAnalyticsAndBudget: boolean;
  transferPairId?: string | null;
  transferDirection?: "out" | "in" | null;
  fromAccountId?: string | null;
  toAccountId?: string | null;
  needsReview?: boolean;
  reviewReason?: string | null;
};

export function distinctSelectedTransactions(rows: Iterable<MoneyTransactionListRow>) {
  const groups = new Map<string, MoneyTransactionListRow>();
  for (const row of rows) {
    const key = row.transferPairId ? `pair:${row.transferPairId}` : row.id;
    if (!row.needsReview && !groups.has(key)) groups.set(key, row);
  }
  return [...groups.values()];
}

export type MoneyTransactionsListResponse = {
  data: MoneyTransactionListRow[];
  /** Null when includeTotal was false (skip COUNT). Never -1. */
  total: number | null;
  hasMore: boolean;
  page: number;
  pageSize: number;
};

export const moneyRootQueryKey = ["money"] as const;
export const moneyBootstrapQueryKey = ["money", "bootstrap"] as const;
export const moneyWorkspaceStateQueryKey = ["money", "workspaceState"] as const;
export const moneyFormLookupsQueryKey = ["money", "formLookups"] as const;
export const moneyFormBudgetStatusQueryKey = ["money", "formBudgetStatus"] as const;

export type MoneyFormBudgetStatusMaps = {
  categories: Map<string, number>;
  accounts: Map<string, number>;
  tags: Map<string, number>;
};

export async function invalidateMoneyWorkspaceQueries(queryClient: QueryClient) {
  // Active-only: refetchType "all" refetches inactive analytics/investments
  // and can hang Pay / add-tx before the success toast mounts (e2e "Saving…").
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: moneyRootQueryKey,
      refetchType: "active",
    }),
    invalidateInvestmentWorkspaceQueries(queryClient),
  ]);
}

/** Transactions change balances, lookups ranked by usage, reports and ledger pages. */
export async function invalidateMoneyTransactionQueries(
  queryClient: QueryClient,
  { includeInvestmentJournal = false } = {},
) {
  const money = queryClient.invalidateQueries({
    queryKey: moneyRootQueryKey,
    predicate: ({ queryKey }) => {
      const section = queryKey[1];
      return typeof section === "string" && (
        section.startsWith("analytics") ||
        ["bootstrap", "commandReports", "formLookups", "formBudgetStatus", "transaction", "transactions"].includes(section)
      );
    },
    refetchType: "active",
  });
  const investment = includeInvestmentJournal
    ? invalidateInvestmentActivityQueries(queryClient)
    : queryClient.invalidateQueries({
        queryKey: [...investmentKeys.all, "insightsAtf"],
        refetchType: "active",
      });
  await Promise.all([money, investment]);
}

export function invalidateLinkedInvestmentActivityQueries(queryClient: QueryClient) {
  return invalidateMoneyTransactionQueries(queryClient, { includeInvestmentJournal: true });
}

/** Refetch form chip budget utilization after posting an expense. */
export async function refetchMoneyFormBudgetStatus(
  queryClient: QueryClient,
  workspaceKey?: string,
) {
  await queryClient.refetchQueries({
    queryKey: workspaceKey
      ? ([...moneyFormBudgetStatusQueryKey, workspaceKey] as const)
      : moneyFormBudgetStatusQueryKey,
    type: "active",
  });
}

export function moneyBootstrapQueryOptions() {
  return queryOptions({
    queryKey: moneyBootstrapQueryKey,
    queryFn: async () => {
      const res = await moneyGraphQLRequest<{
        moneyBootstrap: MoneyWorkspaceBootstrapData;
      }>(MONEY_BOOTSTRAP_QUERY);
      return res.moneyBootstrap;
    },
    staleTime: 5 * 60_000,
  });
}

export function moneyWorkspaceStateQueryOptions() {
  return queryOptions({
    queryKey: moneyWorkspaceStateQueryKey,
    queryFn: async () => {
      const res = await moneyGraphQLRequest<{
        moneyWorkspaceState: MoneyWorkspaceCoreData;
      }>(MONEY_WORKSPACE_STATE_QUERY);
      return res.moneyWorkspaceState;
    },
    staleTime: 60_000,
  });
}

export function moneyFormLookupsQueryOptions() {
  return queryOptions({
    queryKey: moneyFormLookupsQueryKey,
    queryFn: async () => {
      return await moneyGraphQLRequest<MoneyFormLookups>(MONEY_FORM_LOOKUPS_QUERY);
    },
    staleTime: 5 * 60_000,
  });
}

export type MoneyTransactionDetail = MoneyTransactionListRow;

export function moneyTransactionQueryKey(workspaceKey: string, id: string) {
  return ["money", "transaction", workspaceKey, id] as const;
}

/** Prefer a row already in this workspace's transactions list cache (instant edit open). */
export function findCachedMoneyTransaction(
  queryClient: QueryClient,
  workspaceKey: string,
  id: string,
): MoneyTransactionDetail | undefined {
  if (!workspaceKey) return undefined;
  const queries = queryClient.getQueriesData<MoneyTransactionsListResponse>({
    queryKey: ["money", "transactions", workspaceKey],
  });
  for (const [, data] of queries) {
    const row = data?.data.find((t) => t.id === id);
    if (row) return row;
  }
  return undefined;
}

export function moneyTransactionQueryOptions(
  workspaceKey: string,
  id: string,
) {
  return queryOptions({
    queryKey: moneyTransactionQueryKey(workspaceKey, id),
    queryFn: async () => {
      const res = await moneyGraphQLRequest<{
        moneyTransaction: MoneyTransactionDetail | null;
      }>(MONEY_TRANSACTION_BY_ID_QUERY, { id });
      return res.moneyTransaction;
    },
    staleTime: 30_000,
  });
}

export function moneyFormBudgetStatusQueryOptions(
  workspaceKey: string,
  monthKey: string,
  from: string,
  to: string,
) {
  return queryOptions({
    queryKey: [...moneyFormBudgetStatusQueryKey, workspaceKey, monthKey] as const,
    queryFn: async () => {
      const res = await moneyGraphQLRequest<{
        moneyFormBudgetStatus: FormBudgetStatusPayload;
      }>(MONEY_FORM_BUDGET_STATUS_QUERY, { from, to });
      return res.moneyFormBudgetStatus;
    },
    select: (payload): MoneyFormBudgetStatusMaps => ({
      categories: new Map(
        payload.categories.map((r) => [r.categoryId, r.progressPct] as const),
      ),
      accounts: new Map(
        payload.accounts.map((r) => [r.accountId, r.progressPct] as const),
      ),
      tags: new Map(
        payload.tags.map((r) => [r.tagId, r.progressPct] as const),
      ),
    }),
    staleTime: 60_000,
  });
}

export function moneyAnalyticsChartLookupsQueryOptions(workspaceKey: string) {
  return queryOptions({
    queryKey: ["money", "analyticsChartLookups", workspaceKey] as const,
    queryFn: async () => {
      return await moneyGraphQLRequest<MoneyAnalyticsChartLookups>(
        MONEY_ANALYTICS_CHART_LOOKUPS_QUERY,
      );
    },
    staleTime: 5 * 60_000,
  });
}

export function moneyAnalyticsMerchantLookupsQueryOptions(workspaceKey: string) {
  return queryOptions({
    queryKey: ["money", "analyticsMerchantLookups", workspaceKey] as const,
    queryFn: async () => {
      return await moneyGraphQLRequest<MoneyAnalyticsMerchantLookups>(
        MONEY_ANALYTICS_MERCHANT_LOOKUPS_QUERY,
      );
    },
    staleTime: 5 * 60_000,
  });
}

export function moneyAnalyticsRecurrenceLookupsQueryOptions(workspaceKey: string) {
  return queryOptions({
    queryKey: ["money", "analyticsRecurrenceLookups", workspaceKey] as const,
    queryFn: async () => {
      return await moneyGraphQLRequest<MoneyAnalyticsRecurrenceLookups>(
        MONEY_LIST_RECURRENCE_QUERY,
      );
    },
    staleTime: 5 * 60_000,
  });
}

export function moneyAnalyticsAdvancedLookupsQueryOptions(workspaceKey: string) {
  return queryOptions({
    queryKey: ["money", "analyticsAdvancedLookups", workspaceKey] as const,
    queryFn: async () => {
      return await moneyGraphQLRequest<MoneyAnalyticsAdvancedLookups>(
        MONEY_ANALYTICS_ADVANCED_LOOKUPS_QUERY,
      );
    },
    staleTime: 5 * 60_000,
  });
}

export type MoneyAnalyticsOverviewQueryResult = {
  moneyAnalyticsOverview: MoneyAnalyticsOverviewPayload;
};

export type MoneyAnalyticsSummaryQueryResult = {
  moneyAnalyticsSummary: MoneyAnalyticsSummaryPayload;
};

export type MoneyAnalyticsDashboardQueryResult = {
  moneyAnalyticsSummary: MoneyAnalyticsSummaryPayload;
  moneyAnalyticsOverview: MoneyAnalyticsOverviewPayload;
};

export type MoneyAnalyticsAtfQueryResult = {
  moneyAnalyticsAtf: MoneyAnalyticsAtfPayload;
};

export type MoneyAnalyticsInsightsQueryResult = {
  moneyAnalyticsInsights: MoneyAnalyticsInsightsPayload;
};

export type MoneyAnalyticsDistributionQueryResult = {
  moneyAnalyticsDistribution: MoneyAnalyticsDistributionPayload;
};

export type MoneyAnalyticsBudgetQueryResult = {
  moneyAnalyticsBudgets: MoneyAnalyticsBudgetPayload;
};

export type MoneyAnalyticsSankeyQueryResult = {
  moneyAnalyticsSankey: MoneyAnalyticsSankeyPayload;
};

export type MoneyAnalyticsLeadersQueryResult = {
  moneyAnalyticsLeaders: MoneyAnalyticsLeadersPayload;
};

type MoneyCommandReports = {
  summary: MoneyAnalyticsSummaryPayload | null;
  overview: MoneyAnalyticsOverviewPayload | null;
  distribution: MoneyAnalyticsDistributionPayload | null;
  budgets: MoneyAnalyticsBudgetPayload | null;
  sankey: MoneyAnalyticsSankeyPayload | null;
};

export function moneyCommandReportsQueryOptions(workspaceKey: string, filterQuery: string) {
  const filters = filterQueryToGraphQLAnalyticsInput(filterQuery);

  return queryOptions({
    queryKey: ["money", "commandReports", workspaceKey, filterQuery] as const,
    queryFn: async ({ signal }) => {
      const response = await moneyGraphQLRequestWithPartialData<{
        moneyCommandReports: MoneyCommandReports;
      }>(MONEY_COMMAND_REPORTS_QUERY, { filters }, signal, (data) => data?.moneyCommandReports != null);
      const sectionErrors = new Set<string>();
      for (const error of response.errors ?? []) {
        const [root, section] = error.path ?? [];
        if (root === "moneyCommandReports" && typeof section === "string") {
          sectionErrors.add(section);
        }
      }
      return { reports: response.data.moneyCommandReports, sectionErrors };
    },
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[2] === workspaceKey ? previousData : undefined,
    staleTime: 20_000,
  });
}

export function moneyAnalyticsSummaryQueryOptions(
  workspaceKey: string,
  filterQuery: string,
) {
  const filters = filterQueryToGraphQLAnalyticsInput(filterQuery);

  return queryOptions({
    queryKey: [
      "money",
      "analyticsSummary",
      workspaceKey,
      filterQuery,
    ] as const,
    queryFn: async ({ signal }) => {
      const res = await moneyGraphQLRequest<MoneyAnalyticsSummaryQueryResult>(
        MONEY_ANALYTICS_SUMMARY_QUERY,
        { filters },
        signal,
      );
      return res;
    },
    placeholderData: (previousData) => previousData,
    staleTime: 45_000,
  });
}

export function moneyAnalyticsDashboardQueryOptions(
  workspaceKey: string,
  filterQuery: string,
) {
  const filters = filterQueryToGraphQLAnalyticsInput(filterQuery);

  return queryOptions({
    queryKey: [
      "money",
      "analyticsDashboard",
      workspaceKey,
      filterQuery,
    ] as const,
    queryFn: async () => {
      const res = await moneyGraphQLRequest<MoneyAnalyticsDashboardQueryResult>(
        MONEY_ANALYTICS_DASHBOARD_QUERY,
        { filters },
      );
      return res;
    },
    placeholderData: (previousData) => previousData,
    staleTime: 20_000,
  });
}

export function moneyAnalyticsAtfQueryOptions(
  workspaceKey: string,
  filterQuery: string,
) {
  const filters = filterQueryToGraphQLAnalyticsInput(filterQuery);

  return queryOptions({
    queryKey: [
      "money",
      "analyticsAtf",
      workspaceKey,
      filterQuery,
    ] as const,
    queryFn: async () => {
      const res = await moneyGraphQLRequest<MoneyAnalyticsAtfQueryResult>(
        MONEY_ANALYTICS_ATF_QUERY,
        { filters },
      );
      return res;
    },
    placeholderData: (previousData) => previousData,
    staleTime: 45_000,
  });
}

export function moneyAnalyticsInsightsQueryOptions(
  workspaceKey: string,
  filterQuery: string,
) {
  const filters = filterQueryToGraphQLAnalyticsInput(filterQuery);

  return queryOptions({
    queryKey: [
      "money",
      "analyticsInsights",
      workspaceKey,
      filterQuery,
    ] as const,
    queryFn: async () => {
      const res = await moneyGraphQLRequest<MoneyAnalyticsInsightsQueryResult>(
        MONEY_ANALYTICS_INSIGHTS_QUERY,
        { filters },
      );
      return res;
    },
    placeholderData: (previousData) => previousData,
    staleTime: 20_000,
  });
}

export function moneyAnalyticsOverviewQueryOptions(
  workspaceKey: string,
  filterQuery: string,
) {
  const filters = filterQueryToGraphQLAnalyticsInput(filterQuery);

  return queryOptions({
    queryKey: [
      "money",
      "analyticsOverview",
      workspaceKey,
      filterQuery,
    ] as const,
    queryFn: async ({ signal }) => {
      const res = await moneyGraphQLRequest<MoneyAnalyticsOverviewQueryResult>(
        MONEY_ANALYTICS_OVERVIEW_QUERY,
        { filters },
        signal,
      );
      return res;
    },
    placeholderData: (previousData) => previousData,
    staleTime: 20_000,
  });
}

/** Overview line series for ledger tabs (spending, bills, …) using merged preset filter query. */
export function moneyLedgerAnalyticsOverviewQueryOptions(
  workspaceKey: string,
  filterQuery: string,
) {
  const filters = filterQueryToGraphQLAnalyticsInput(filterQuery);

  return queryOptions({
    queryKey: [
      "money",
      "analyticsOverview",
      workspaceKey,
      "ledger",
      filterQuery,
    ] as const,
    queryFn: async () => {
      const res = await moneyGraphQLRequest<MoneyAnalyticsOverviewQueryResult>(
        MONEY_ANALYTICS_OVERVIEW_QUERY,
        { filters },
      );
      return res.moneyAnalyticsOverview;
    },
    placeholderData: (previousData) => previousData,
    staleTime: 20_000,
  });
}

export function moneyAnalyticsDistributionQueryOptions(
  workspaceKey: string,
  filterQuery: string,
) {
  const filters = filterQueryToGraphQLAnalyticsInput(filterQuery);

  return queryOptions({
    queryKey: [
      "money",
      "analyticsDistribution",
      workspaceKey,
      filterQuery,
    ] as const,
    queryFn: async ({ signal }) => {
      const res = await moneyGraphQLRequest<MoneyAnalyticsDistributionQueryResult>(
        MONEY_ANALYTICS_DISTRIBUTION_QUERY,
        { filters },
        signal,
      );
      return res;
    },
    placeholderData: (previousData) => previousData,
    staleTime: 30_000,
  });
}

export function moneyAnalyticsBudgetsQueryOptions(
  workspaceKey: string,
  filterQuery: string,
) {
  const filters = filterQueryToGraphQLAnalyticsInput(filterQuery);

  return queryOptions({
    queryKey: [
      "money",
      "analyticsBudgets",
      workspaceKey,
      filterQuery,
    ] as const,
    queryFn: async ({ signal }) => {
      const res = await moneyGraphQLRequest<MoneyAnalyticsBudgetQueryResult>(
        MONEY_ANALYTICS_BUDGETS_QUERY,
        { filters },
        signal,
      );
      return res;
    },
    placeholderData: (previousData) => previousData,
    staleTime: 30_000,
  });
}

export function moneyAnalyticsSankeyQueryOptions(
  workspaceKey: string,
  filterQuery: string,
) {
  const filters = filterQueryToGraphQLAnalyticsInput(filterQuery);

  return queryOptions({
    queryKey: [
      "money",
      "analyticsSankey",
      workspaceKey,
      filterQuery,
    ] as const,
    queryFn: async ({ signal }) => {
      const res = await moneyGraphQLRequest<MoneyAnalyticsSankeyQueryResult>(
        MONEY_ANALYTICS_SANKEY_QUERY,
        { filters },
        signal,
      );
      return res;
    },
    placeholderData: (previousData) => previousData,
    staleTime: 30_000,
  });
}

export function moneyAnalyticsLeadersQueryOptions(
  workspaceKey: string,
  filterQuery: string,
) {
  const filters = filterQueryToGraphQLAnalyticsInput(filterQuery);

  return queryOptions({
    queryKey: [
      "money",
      "analyticsLeaders",
      workspaceKey,
      filterQuery,
    ] as const,
    queryFn: async () => {
      const res = await moneyGraphQLRequest<MoneyAnalyticsLeadersQueryResult>(
        MONEY_ANALYTICS_LEADERS_QUERY,
        { filters },
      );
      return res;
    },
    placeholderData: (previousData) => previousData,
    staleTime: 30_000,
  });
}

export function moneyTransactionsListQueryInput(
  filterQuery: string,
  page: number,
  pageSize: number,
  sort: TransactionListSortKey,
  dir: "asc" | "desc",
  includeTotal: boolean = true,
): Record<string, unknown> {
  const params = new URLSearchParams(filterQuery);
  const query: Record<string, unknown> = {
    page,
    pageSize,
    sort,
    dir,
    includeTotal,
  };
  const from = params.get("from");
  const to = params.get("to");
  if (from) query.from = from;
  if (to) query.to = to;
  for (const key of [
    "accountIds",
    "categoryIds",
    "merchantIds",
    "tagIds",
    "kinds",
    "recurrenceSourceIds",
    "accountTypes",
    "excludeAccountTypes",
  ] as const) {
    const all = params.getAll(key);
    if (all.length > 0) query[key] = all;
  }
  const recurrence = params.get("recurrence");
  if (recurrence === "recurring" || recurrence === "one-time") {
    query.recurrence = recurrence;
  }
  return query;
}

export function moneyTransactionsQueryOptions(
  workspaceKey: string,
  filterQuery: string,
  page: number,
  pageSize: number,
  sort: TransactionListSortKey,
  dir: "asc" | "desc",
  includeTotal: boolean = true,
) {
  return queryOptions({
    queryKey: [
      "money",
      "transactions",
      workspaceKey,
      filterQuery,
      page,
      pageSize,
      sort,
      dir,
      includeTotal,
    ] as const,
    queryFn: async () => {
      const res = await moneyGraphQLRequest<{
        moneyTransactions: MoneyTransactionsListResponse;
      }>(MONEY_TRANSACTIONS_QUERY, {
        query: moneyTransactionsListQueryInput(
          filterQuery,
          page,
          pageSize,
          sort,
          dir,
          includeTotal,
        ),
      });
      return res.moneyTransactions;
    },
    placeholderData: (previousData) => previousData,
    staleTime: 15_000,
  });
}

import { moneyFinanceTypeDefs } from "@/lib/graphql/money-finance-typeDefs";

export const moneyTypeDefs = /* GraphQL */ `
  scalar JSONObject

  input AnalyticsFiltersInput {
    from: String
    to: String
    accountIds: [String!]
    accountTypes: [String!]
    excludeAccountTypes: [String!]
    categoryIds: [String!]
    merchantIds: [String!]
    tagIds: [String!]
    kinds: [String!]
    recurrence: String
    recurrenceSourceIds: [String!]
  }

  type MoneyBootstrapWorkspace {
    id: ID!
    name: String!
    kind: String!
    ownedByUserSub: String
    defaultCurrency: String
    role: String!
    isDefault: Boolean!
  }

  type MoneyBootstrapPayload {
    workspaceId: ID!
    defaultCurrency: String
    tzName: String
    needsCurrencySetup: Boolean!
    defaultWorkspaceId: ID
    workspaces: [MoneyBootstrapWorkspace!]!
    accounts: [JSONObject!]!
    categories: [JSONObject!]!
    tags: [JSONObject!]!
  }

  type MoneyWorkspaceStatePayload {
    workspaceId: ID!
    defaultCurrency: String
    tzName: String
    needsCurrencySetup: Boolean!
    defaultWorkspaceId: ID
    workspaces: [MoneyBootstrapWorkspace!]!
  }

  type MoneyTransactionConnection {
    data: [JSONObject!]!
    """Exact COUNT when includeTotal is true; null when includeTotal is false. Never -1."""
    total: Int
    """Continuation signal; skip-total path uses LIMIT pageSize+1."""
    hasMore: Boolean!
    page: Int!
    pageSize: Int!
    nextCursor: String
  }

  type MoneyParseCsvResult {
    headers: [String!]!
    rows: [JSONObject!]!
    truncated: Boolean
  }

  type MoneyCurrencyPatch {
    workspaceId: ID!
    defaultCurrency: String
  }

  type MoneyWorkspaceCloneResult {
    ok: Boolean!
  }

  type MoneyWorkspaceResetResult {
    ok: Boolean!
  }

  type MoneyOk {
    ok: Boolean!
  }

  type MoneyRecurrenceGenerateResult {
    transaction: JSONObject!
    nextRunAt: String!
  }

  input MoneyAccountCreateInput {
    name: String!
    type: String
    institution: String
    balanceMinor: BigInt
    sortOrder: Int
    archived: Boolean
  }

  input MoneyAccountUpdateInput {
    name: String
    type: String
    institution: String
    balanceMinor: BigInt
    expectedBalanceMinor: BigInt
    sortOrder: Int
    archived: Boolean
  }

  input MoneyCategoryCreateInput {
    name: String!
    kind: String!
    parentId: ID
    archived: Boolean
  }

  input MoneyCategoryUpdateInput {
    name: String
    parentId: ID
    archived: Boolean
  }

  input MoneyMerchantCreateInput {
    name: String!
    normalizedName: String
  }

  input MoneyMerchantUpdateInput {
    name: String
    normalizedName: String
  }

  input MoneyTagCreateInput {
    name: String!
    color: String
  }

  input MoneyTagUpdateInput {
    name: String
    color: String
  }

  input MoneyBudgetCreateInput {
    scopeType: String!
    scopeId: ID
    limitAmountMinor: BigInt!
  }

  input MoneyBudgetUpdateInput {
    scopeType: String
    scopeId: ID
    limitAmountMinor: BigInt
  }

  input MoneyRuleCreateInput {
    name: String!
    kind: String!
    priority: Int
    match: JSONObject!
    action: JSONObject!
    active: Boolean
  }

  input MoneyRuleUpdateInput {
    name: String
    priority: Int
    match: JSONObject
    action: JSONObject
    active: Boolean
  }

  input MoneyRecurrenceCreateInput {
    name: String!
    cadence: String!
    nextRunAt: String!
    template: JSONObject!
    active: Boolean
  }

  input MoneyRecurrenceUpdateInput {
    name: String
    cadence: String
    nextRunAt: String
    template: JSONObject
    active: Boolean
  }

  input MoneyTransactionRecurrenceInput {
    cadence: String!
    name: String
  }

  input MoneyTransactionCreateInput {
    clientRequestId: String
    accountId: ID!
    toAccountId: ID
    kind: String
    amountMinor: BigInt!
    occurredAt: String
    categoryId: ID
    merchantId: ID
    notes: String
    tagIds: [ID!]
    tagNames: [String!]
    recurrence: MoneyTransactionRecurrenceInput
    excludeFromAnalyticsAndBudget: Boolean
  }

  input MoneyTransactionUpdateInput {
    accountId: ID
    toAccountId: ID
    kind: String
    amountMinor: BigInt
    occurredAt: String
    categoryId: ID
    merchantId: ID
    notes: String
    tagIds: [ID!]
    excludeFromAnalyticsAndBudget: Boolean
  }

  type MoneyCommandReports {
    summary: JSONObject
    overview: JSONObject
    distribution: JSONObject
    budgets: JSONObject
    sankey: JSONObject
  }

  type Query {
    moneyBootstrap: MoneyBootstrapPayload!
    moneyWorkspaceState: MoneyWorkspaceStatePayload!
    moneyCommandReports(filters: AnalyticsFiltersInput!): MoneyCommandReports
    moneyAnalyticsSummary(filters: AnalyticsFiltersInput!): JSONObject!
    moneyAnalyticsOverview(filters: AnalyticsFiltersInput!): JSONObject!
    moneyAnalyticsAtf(filters: AnalyticsFiltersInput!): JSONObject!
    moneyAnalyticsInsights(filters: AnalyticsFiltersInput!): JSONObject!
    moneyAnalyticsDistribution(filters: AnalyticsFiltersInput!): JSONObject!
    moneyAnalyticsBudgets(filters: AnalyticsFiltersInput!): JSONObject!
    moneyAnalyticsSankey(filters: AnalyticsFiltersInput!): JSONObject!
    moneyAnalyticsLeaders(filters: AnalyticsFiltersInput!): JSONObject!
    moneyBudgets(includeSpent: Boolean!, from: String, to: String): [JSONObject!]!
    moneyFormBudgetStatus(from: String!, to: String!): JSONObject!
    moneyTransactions(query: JSONObject!): MoneyTransactionConnection!
    moneyAccounts: [JSONObject!]!
    moneyCategories: [JSONObject!]!
    moneyMerchants: [JSONObject!]!
    moneyTopAmounts: [JSONObject!]!
    moneyTags: [JSONObject!]!
    moneyRules: [JSONObject!]!
    moneyRecurrenceTemplates: [JSONObject!]!
    moneyTransaction(id: ID!): JSONObject
  }

  type Mutation {
    moneySetActiveWorkspace(workspaceId: ID!, app: String!): Boolean!
    moneyWorkspaceCurrency(workspaceId: ID!, defaultCurrency: String!): MoneyCurrencyPatch!
    moneyWorkspaceClone(targetWorkspaceId: ID!): MoneyWorkspaceCloneResult!
    moneyWorkspaceReset: MoneyWorkspaceResetResult!

    moneyParseCsv(csv: String!): MoneyParseCsvResult!

    moneyAccountCreate(input: MoneyAccountCreateInput!): JSONObject!
    moneyAccountUpdate(id: ID!, input: MoneyAccountUpdateInput!): JSONObject!
    moneyAccountArchive(id: ID!): MoneyOk!

    moneyCategoryCreate(input: MoneyCategoryCreateInput!): JSONObject!
    moneyCategoryUpdate(id: ID!, input: MoneyCategoryUpdateInput!): JSONObject!
    moneyCategoryArchive(id: ID!): MoneyOk!

    moneyMerchantCreate(input: MoneyMerchantCreateInput!): JSONObject!
    moneyMerchantUpdate(id: ID!, input: MoneyMerchantUpdateInput!): JSONObject!
    moneyMerchantDelete(id: ID!): MoneyOk!

    moneyTagCreate(input: MoneyTagCreateInput!): JSONObject!
    moneyTagUpdate(id: ID!, input: MoneyTagUpdateInput!): JSONObject!
    moneyTagDelete(id: ID!): MoneyOk!

    moneyBudgetCreate(input: MoneyBudgetCreateInput!): JSONObject!
    moneyBudgetUpdate(id: ID!, input: MoneyBudgetUpdateInput!): JSONObject!
    moneyBudgetDelete(id: ID!): MoneyOk!

    moneyRuleCreate(input: MoneyRuleCreateInput!): JSONObject!
    moneyRuleUpdate(id: ID!, input: MoneyRuleUpdateInput!): JSONObject!
    moneyRuleDelete(id: ID!): MoneyOk!

    moneyRecurrenceCreate(input: MoneyRecurrenceCreateInput!): JSONObject!
    moneyRecurrenceUpdate(id: ID!, input: MoneyRecurrenceUpdateInput!): JSONObject!
    moneyRecurrenceDelete(id: ID!): MoneyOk!
    moneyRecurrenceGenerate(id: ID!, expectedNextRunAt: String): MoneyRecurrenceGenerateResult!

    moneyTransactionCreate(input: MoneyTransactionCreateInput!): JSONObject!
    moneyTransactionUpdate(id: ID!, input: MoneyTransactionUpdateInput!): JSONObject!
    moneyTransactionDelete(id: ID!): MoneyOk!
  }

  ${moneyFinanceTypeDefs}
`;

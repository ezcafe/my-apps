# Analysis — Unified `/money` 2036 Command-Center UI

## Existing Architecture & Symbols

1. **Route & SSR (`app/(shell)/money/(tabs)/page.tsx`, `loading.tsx`, `layout.tsx`):**
   - `app/(shell)/money/layout.tsx` wraps children in `MoneyRouteChrome` + `MoneyBootstrapBoundary` (prefetches `moneyBootstrap` via `prefetchMoneyBootstrapForLayout` and mounts `MoneyHydratedWorkspace` -> `MoneyWorkspaceProvider`).
   - `app/(shell)/money/(tabs)/page.tsx` currently prefetches `MONEY_LEDGER_SPENDING` via `prefetchMoneyLedger` and renders `<MoneyTransactionsPage preset={MONEY_LEDGER_SPENDING} showSummaryStats />`.
   - `app/(shell)/money/(tabs)/loading.tsx` renders `<MoneyLedgerPageSkeleton showChart={false} showSummaryStats />`.
   - `e2e/money.spec.ts` asserts `page.getByRole("heading", { level: 1, name: "Spending" })` is visible on `/money` (provided by `MoneySectionTabs` via `resolveMoneyAppHeader`). Keeping `MoneySectionTabs` untouched preserves this heading.

2. **Natural-Language Parser (`lib/money-nl-parser.ts`):**
   - Exports `foldDiacritics`, `suggestMatchesByName`, and `parseTransactionNL`.
   - `matchBestByName` is currently module-private in `lib/money-nl-parser.ts` (line 191: `function matchBestByName<T extends { id: string; name: string }>(text: string, items: readonly T[]): T | null`). Exporting `matchBestByName` lets `lib/money-command-parser.ts` reuse the exact 4-tier matching (full-name word boundary → word match → prefix → acronym/subsequence) with Vietnamese diacritic folding.

3. **Data Queries (`lib/money-query-options.ts` & `lib/money-services/analytics.ts`):**
   - `moneyBootstrapQueryOptions()` provides `workspaceId`, `defaultCurrency`, `accounts` (`MoneyAccountLookup[]` with `id`, `name`, `currency`, `type`, `balanceMinor`), `categories` (`MoneyCategoryRow[]` with `id`, `name`, `kind`, `parentId`), `tags`, `workspaces`.
   - `moneyAnalyticsSummaryQueryOptions(workspaceId, filterQuery)` provides `MoneyAnalyticsSummaryPayload` (`stats.expenseMinor`, `incomeMinor`, `netMinor`, `transactionCount`).
   - `moneyAnalyticsDistributionQueryOptions(workspaceId, filterQuery)` provides `MoneyAnalyticsDistributionPayload` (`pieSpend`, `pieIncome` with `categoryId`, `name`, `valueMinor`).
   - `moneyAnalyticsBudgetsQueryOptions(workspaceId, filterQuery)` provides `MoneyAnalyticsBudgetPayload` (`budgets` with `categoryId`, `limitMinor`, `spentMinor`, `percentUsed`).
   - `moneyFormLookupsQueryOptions()` and `moneyFormBudgetStatusQueryOptions()` power `MoneyNLInputBar` quick-add.

4. **UI Components & Design System (`docs/DESIGN_GUIDE.md`):**
   - Aesthetic: 2036 clean-minimal hairline (`rounded-[var(--radius-md)] border border-border bg-surface`, `divide-y divide-border`, `fx-fade-in`, `fx-press`, `tabular-nums`, semantic tokens only).
   - Container width: `max-w-4xl mx-auto` inside `SHELL_FULL_SPAN` / `SHELL_DASHBOARD_STACK`.
   - Reused components:
     - `MoneyTransactionStream` (`components/money-transaction-stream.tsx`) accepts `filterQuery`, `activeWorkspaceId`, `accounts`, `categories`, `tags`, `currency`, `filters`, `compact`, `emptyState`, `onExportCsv`.
     - `MoneyNLInputBar` (`components/money-nl-input-bar.tsx`) accepts `value`, `onChange`, `parsed`, `kind`, `amountMajor`, `categoryLabel`, `accountLabel`, `dateLabel`, `categories`, `accounts`, `onSubmitShortcut`, etc.
     - `MoneyWorkspaceSettings` (`components/money-workspace-settings.tsx`) renders workspace & 2036 settings + ledger management links.
     - `MoneyLedgerSummaryStats` (`components/money-ledger-summary-stats.tsx`) renders the 3-cell hairline summary strip.
   - **Skeleton parity:** `MoneyCommandCenterSkeleton` in `components/money-analytics-skeleton.tsx` (used by `app/(shell)/money/(tabs)/loading.tsx` and initial workspace loading) must mirror the centered command bar + quick-jump chips + summary strip + recent transaction stream so there is zero CLS.

5. **React 19 & Next.js 16 Patterns (verified via web search):**
   - Use `useTransition` / `useDeferredValue` when updating heavy filtered transaction streams from command bar typing so keystrokes remain instant.
   - Isolate `useSearchParams` inside a `<Suspense>`-wrapped client component if URL query syncing is used.

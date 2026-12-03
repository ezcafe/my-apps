# 02 — Analysis

- **Result:** `done`

## Context

The Money feature currently has a split personality:
- Four surfaces already render a 2036 layout when `style === "2036"`:
  1. `/money` (home Spending preset) via `MoneyTransactionStream` (`components/money-transactions-page.tsx:111`).
  2. `/money/new` via `MoneyTransactionForm` (`use2036Form = style === "2036" && !isRecurrenceMode`).
  3. `/money/insights` via `AnalyticsDashboard` (`style === "2036"` renders `Analytics2036Horizon`).
  4. `/money/settings` via `MoneyWorkspaceSettings` + `SettingsPageLayout` (`style === "2036"` renders Autonomous Rules & Preferences + single-column hairline sheet).
- Meanwhile, the rest of Money still renders the legacy UI or falls back to legacy when `style !== "2036"`:
  - **Ledger routes** (`/money/bills`, `/money/savings`, `/money/spending`, `/money/transactions`) still render `AnalyticsTransactionsTableLazy` + legacy stat/trend cards + filter toolbar instead of `MoneyTransactionStream` + hairline summary strip.
  - **Shell & Navigation** (`MoneySectionTabs`, `MoneyRouteLayout`, `MoneyPageHeader`, `MoneyFamilyRouteChrome`) still use legacy tab/chrome styling.
  - **Detail & Forms** (`/money/transactions/[id]`, `MoneyTransactionForm` in recurrence mode, `TransactionEditModal`, `TransactionBulkEditModal`, `TransactionSelectionBar`) use legacy card/box layouts.
  - **Import & Settings sub-pages** (`/money/import`, `/money/import/[kind]`, `/money/import/all`, `/money/settings/accounts|budgets|categories|merchants|recurrence|recurrency|rules|tags` and their `/import` sub-routes) use legacy multi-column or boxed layouts instead of the 2036 single-column hairline sheet + pill controls.
  - **Skeletons** (`money-overview-skeleton.tsx`, `money-dashboard-skeleton.tsx`, `money-analytics-skeleton.tsx`, `money-csv-import-wizard-skeleton.tsx`, `loading.tsx` files) mirror the legacy layouts and must be updated to match the 2036 layouts (mandatory skeleton parity).

## Risks

1. **Feature parity in `MoneyTransactionStream` for Bills / Savings / All Transactions:**
   - Currently `MoneyTransactionStream` only has `All | Needs Review | Recurring` filter pills and inline category editing.
   - `/money/bills`, `/money/savings`, and `/money/transactions` currently rely on `AnalyticsTransactionsTableLazy` + `AnalyticsFilters` + `MoneyLedgerSummaryStats` + `MoneyLedgerTrendCard` (bulk selection, date range/account/category/tag filters, CSV export, summary KPIs). Switching them to `MoneyTransactionStream` without losing essential filtering, bulk actions, or preset-specific summary metrics requires careful parity decisions.
2. **Embedded section variant (`variant="section"`):**
   - `MoneyTransactionsPage` is also used with `variant="section"` (e.g., on Investments/Loans or family pages). Changing `MoneyTransactionsPage` must either preserve or cleanly unify `variant="section"` without breaking those callers.
3. **Recurrence mode & Transaction Edit:**
   - `MoneyTransactionForm` skips `use2036Form` when `isRecurrenceMode` is true, and `/money/transactions/[id]` uses `TransactionEditForm`. Both need 2036 hairline sheet + pill treatment without losing recurrence cadence or edit-specific fields (e.g., transfer/loan/investment fields).
4. **Skeleton parity & CLS:**
   - `AGENTS.md` mandates skeleton parity for every UI change. Every updated route (`bills`, `savings`, `spending`, `transactions`, `import`, `settings/*`) needs its `loading.tsx` / skeleton component updated to match the new 2036 layout grid and radii.
5. **Existing unit & E2E tests:**
   - Unit tests (`money-section-tabs.test.ts`, `money-insights-details.test.ts`, `money-transaction-form-details.test.ts`, `money-details-disclosure.test.ts`) and `e2e/money.spec.ts` may assert on legacy class names, table selectors, or `style === "2036"` branching.

## Open Questions (Grill Frontier)

1. **Stream vs. Legacy Table capabilities on `/money/bills`, `/money/savings`, `/money/transactions`, `/money/spending`:**
   - Should `MoneyTransactionStream` replace `AnalyticsTransactionsTableLazy` on all 4 routes with a hairline summary strip + inline stream, and keep advanced filters/bulk actions/CSV export behind a collapsible hairline drawer or toolbar?
2. **Money shell & navigation (`MoneySectionTabs`, `MoneyFamilyRouteChrome`):**
   - Should we adopt a unified 2036 hairline topbar/pill-tab strip across all Money tabs (and family routes like Investments/Loans if they share `MoneyFamilyRouteChrome`), or keep family routes minimal with just the shared 2036 header/nav tokens?
3. **Recurrence & Transaction Edit (`/money/transactions/[id]`, `/money/settings/recurrence`):**
   - Should `/money/transactions/[id]` and recurrence creation/editing use the 2036 `max-w-2xl` hairline sheet + pill controls (with `All fields` expanded by default for edit/recurrence, or collapsed)?
4. **Import & Settings entity sub-pages (`/money/import/*`, `/money/settings/*`):**
   - Should all settings entity pages (`accounts`, `budgets`, `categories`, `merchants`, `recurrence`, `rules`, `tags`) and the CSV import wizard use the `max-w-3xl` single-column hairline sheet (`divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface`) matching `/money/settings`?
5. **Test & E2E scope:**
   - Should we update existing unit tests + `e2e/money.spec.ts` to cover the unified 2036 Money UI and remove legacy `quiet` Money assertions?

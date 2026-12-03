# 03 — Design

- **Result:** `done`

## Goal

Bring the entire **Money** workspace onto the **2036 hairline UI** (already used on `/money`, `/money/new`, `/money/insights`, and `/money/settings`), removing legacy table/card/box layouts from all remaining Money routes, forms, and settings sub-pages, with full **skeleton parity** and **light/dark mode** support.

---

## Architecture Options

### Option A — Unified 2036 Money UI across all routes & components (Recommended)
- **Explanation:** Replace legacy Money UI branches (`AnalyticsTransactionsTableLazy` in `MoneyTransactionsPage`, legacy `MoneyTransactionForm` recurrence branch, legacy settings/import boxes, legacy `MoneySectionTabs` chrome) with the 2036 hairline design system across every Money route—regardless of `style` or preset—while keeping `MoneyFamilyRouteChrome` aligned via the shared header/menu without altering Investments or Loans page bodies.
- **Concrete example:**
  ```tsx
  // components/money-transactions-page.tsx
  // Both full preset pages (/money, /money/spending, /money/bills, /money/savings, /money/transactions)
  // and embedded variant="section" render MoneyTransactionStream (compact when isSection=true).
  <MoneyTransactionStream
    compact={isSection}
    filterQuery={filterQuery}
    activeWorkspaceId={activeWorkspaceId}
    accounts={accounts}
    categories={categories}
    currency={defaultCurrency}
    deferFetchUntilVisible={deferFetchUntilVisible}
    emptyState={preset?.emptyState}
  />
  ```
- **Pros:**
  - Single visual language across all Money routes—no jarring switches between 2036 streams/sheets and legacy tables/cards.
  - Eliminates duplicate `style === "2036"` branching in Money components, cutting maintenance and test surface.
  - Preserves all legacy capabilities (date/account/category/tag filters, bulk selection, CSV export) inside a collapsed hairline disclosure.
- **Cons:**
  - Larger single-feature PR touching shell, ledger, forms, settings/import, skeletons, and tests.
  - Requires updating unit tests and `e2e/money.spec.ts` that asserted legacy table/card markup.

### Option B — Incremental per-route `style === "2036"` branching
- **Explanation:** Keep both legacy UI and 2036 UI side-by-side behind `style === "2036"` checks on each remaining route.
- **Concrete example:**
  ```tsx
  {style === "2036" ? <Money2036SettingsAccounts /> : <MoneyLegacySettingsAccounts />}
  ```
- **Pros:**
  - Legacy `quiet` theme remains untouched for Money.
- **Cons:**
  - Doubles component and skeleton code for every Money route and sub-page.
  - Violates the user's explicit goal ("replace legacy Money UI everywhere").

**Recommendation:** **Option A** — it delivers a single cohesive 2036 experience across all of Money, removes dead legacy branches, and matches all 5 settled Grill decisions.

---

## Detailed Design

### 1. Ledger Preset Routes & Embedded Section (`MoneyTransactionsPage` + `MoneyTransactionStream`)
- **Affected routes:** `/money`, `/money/spending`, `/money/bills`, `/money/savings`, `/money/transactions`, plus `variant="section"` embedded callers (Investments/Loans/overview).
- **Hairline summary strip:** Replace legacy `MoneyLedgerSummaryStats` / `MoneyLedgerTrendCard` card grids on ledger routes with a compact **hairline summary strip** (`divide-y divide-border sm:divide-x sm:divide-y-0 rounded-[var(--radius-md)] border border-border bg-surface`) showing key preset totals (Income, Expenses, Net, or Bills/Savings total) in `tabular-nums`, plus an optional collapsible trend sparkline/chart inside the disclosure.
- **Single `"Filters & actions"` hairline disclosure (replaces header `Details` toggle):**
  - Remove `useMoneyDetailsDisclosure` / `useMoneyDetailsHeaderActions` from `MoneyTransactionsPage` so there are no competing header `Details` toggles.
  - Keep `AnalyticsPeriodChip` + inline `All | Needs Review | Recurring` pills + `Input` search (`rounded-[var(--radius-md)]`, `text-base`) visible at the top of `MoneyTransactionStream`.
  - Tuck `AnalyticsFiltersBar` (date range, workspace, account, category, merchant, tag, recurrence filters), **bulk selection** toggle (`Select` checkboxes + `TransactionSelectionBar` + `TransactionBulkEditModal`), and **CSV export** inside a single collapsed hairline disclosure (`"Filters & actions"`) with an active count badge when filters or selections are active.
- **`MoneyTransactionStream` prop contract & compact `variant="section"`:**
  - Extend `MoneyTransactionStream` props with:
    - `compact?: boolean` (when `true` for `variant="section"`, hides `"Filters & actions"` disclosure, bulk selection, CSV export, summary strip, and pagination footer).
    - `tags?: AnalyticsLookupTag[]` (passed to `AnalyticsFiltersBar` and `TransactionBulkEditModal`).
    - `filters?: { viewFilter; value; onChange; onApply; onReset; applying; dirty; activeCount }` (keeps URL-synced filter state in `MoneyTransactionsPage` while rendering inside `"Filters & actions"`).
    - `onExportCsv?: () => void` (CSV export action inside `"Filters & actions"`).
  - When `MoneyTransactionsPage` is rendered with `variant="section"`, render `MoneyTransactionStream` with `compact={true}` so no legacy `AnalyticsTransactionsTableLazy` remains anywhere in Money.

### 2. Money Shell & Navigation (`MoneySectionTabs`, `MoneyRouteChrome`, `MoneyPageHeader`, `MoneyFamilyRouteChrome`)
- **`MoneySectionTabs` (`components/money-section-tabs.tsx`):**
  - Keep `MoneyAppMenu` (hamburger → popup menu) + `PageHeading` + breadcrumbs + primary CTA (`+ New`) as the unified 2036 navigation, matching `DESIGN_GUIDE.md` ("Navigation pattern" & "Minimal UI rules", keeping optional ledgers off by default).
  - Do **not** add a horizontal pill-tab strip; `MoneySectionChromeSkeleton` (`components/money-section-tabs.tsx`) stays aligned with `MoneyAppMenu` + title.
- **`MoneyRouteChrome` (`components/money-route-layout.tsx`):** Preserve the responsive shell grid (`shell-main`) and `AppHeaderOverrideProvider`.
- **`MoneyFamilyRouteChrome` (`components/money-family-route-chrome.tsx`):** Keep aligned via the shared `MoneyAppMenu` and `PageHeading` tokens without altering Investments or Loans page bodies.

### 3. Transaction Edit & Recurrence Form (`/money/transactions/[id]`, `MoneyTransactionForm`)
- **`MoneyTransactionForm` (`components/money-transaction-form.tsx`):**
  - Remove the `!isRecurrenceMode` gate from `use2036Form` so recurrence creation/editing also uses the **`max-w-2xl` hairline sheet** (`divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface`) and **pill controls**.
  - Include `isRecurrenceMode` in the `allFieldsOpen` initializer (or render the recurrence cadence/schedule section outside `allFieldsOpen`) so frequency, interval, next run date, and end condition are directly visible by default when `isRecurrenceMode` is true.
- **`TransactionEditForm` (`components/transaction-edit-form.tsx`, `components/transaction-edit-form-lazy.tsx`, & `/money/transactions/[id]/page.tsx`):**
  - Restyle onto the same `max-w-2xl` hairline sheet + pill controls (`Kind`, `Amount`, `Account`, `Category`, `Date`, `Merchant`, `Tags`, `Notes`, and transfer/loan/investment fields directly visible in clean hairline sections).
  - Update `TransactionEditFormLazy` (`components/transaction-edit-form-lazy.tsx`) loading fallback from `max-w-4xl` to the `max-w-2xl` hairline sheet skeleton.
  - Align `TransactionEditModal` and `TransactionBulkEditModal` with the same hairline section + pill styling.

### 4. Settings Entity Sub-Pages & CSV Import (`/money/settings/*`, `/money/import/*`)
- **Settings entity pages & `MoneyWorkspaceSettings`:** Unify `MoneyWorkspaceSettings` (remove `style === "2036"` gate on `Autonomous Rules & Preferences`) and `accounts`, `budgets`, `categories`, `merchants`, `recurrence`, `recurrency`, `rules`, `tags` (and their `/import` sub-routes) onto the **`max-w-3xl` single-column hairline sheet** (`divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface`) matching `/money/settings`.
  - Replace boxed cards/tables with hairline list rows (`px-4 py-3`), pill filter/status chips (`rounded-[var(--radius-sm)]`), inline hairline add/edit forms, and `fx-hit-40` / `iconOnly` action buttons.
- **CSV Import Wizard (`components/money-settings/money-csv-import-wizard.tsx` & `/money/import/*`):**
  - Unify step indicator, file drop/upload zone, and commit summary onto the `max-w-3xl` single-column hairline sheet + pill controls.
  - Keep column mapping and preview `Table`s (`components/ui/table.tsx`) **sharp-edged (no outer radius) and outside rounded border boxes**, per `DESIGN_GUIDE.md` ("Tables" & "Shape & elevation").

### 5. Design System, Polish & Skeleton Parity (Mandatory)
- **Tokens, Typography & Radii:** Semantic CSS variables only (`bg-surface`, `border-border`, `text-foreground`, `text-muted`, `text-accent`). Outer sheets use `rounded-[var(--radius-md)]`; inner pills/chips/rows/checkboxes use `rounded-[var(--radius-sm)]`. Minimum `text-sm` (14px) for UI copy (replace `text-xs` in `MoneyTransactionStream`); `Input` search uses `rounded-[var(--radius-md)]` and `text-base` (≥16px). No hardcoded hex, no `rounded-md`, no `shadow-lg`, no hardcoded breakpoints.
- **Transitions, Confirmations & Hit Areas:** Exact transition properties (`transition-colors`, `transition-[color,opacity]`, `transition-[opacity,transform]`), never `transition` shorthand. Delete actions in `MoneyTransactionStream` open a confirmation `Modal` before deleting. Icon-only buttons use `iconOnly` or `fx-hit-40`. Stateful icons use `IconSwap`.
- **Skeleton Parity:**
  - Add a dedicated `MoneyTransactionStreamSkeleton` in `components/money-analytics-skeleton.tsx` (do **not** mutate `MoneyAnalyticsTransactionsTableSkeleton`, which Investments/Loans still use).
  - Update `MoneyTransactionsPage` and `MoneyLedgerPageSkeleton` to use the hairline summary strip skeleton + `MoneyTransactionStreamSkeleton` (replacing `rounded-full` search skeleton with `rounded-[var(--radius-md)]`).
  - Update `MoneyCsvImportWizardSkeleton` (`max-w-3xl`, remove `shadow-[var(--shadow-sm)]`), `TransactionEditFormLazy` (`max-w-2xl` hairline sheet), `money-overview-skeleton.tsx`, `money-dashboard-skeleton.tsx`, `money-tab-content-fallback.tsx`, and all route `loading.tsx` files to mirror the live 2036 UI with zero CLS.
- **Light & Dark Mode:** Verify all updated surfaces in both light and dark modes in `/settings`.

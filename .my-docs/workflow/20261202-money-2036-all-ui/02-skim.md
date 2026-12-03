# 02 — Codebase Skim

- **Result:** `done`

## Inventory of Money Routes (`app/(shell)/money/`)

### Top-level & Tab Routes
- `app/(shell)/money/layout.tsx` — Money workspace layout.
- `app/(shell)/money/(tabs)/layout.tsx` & `loading.tsx` — Money tabs chrome (`MoneyRouteChrome` + `MoneySectionTabs`).
- `app/(shell)/money/(tabs)/page.tsx` — `/money` (home spending ledger).
- `app/(shell)/money/(tabs)/spending/page.tsx` & `loading.tsx` — `/money/spending`.
- `app/(shell)/money/(tabs)/bills/page.tsx` & `loading.tsx` — `/money/bills`.
- `app/(shell)/money/(tabs)/savings/page.tsx` & `loading.tsx` — `/money/savings`.
- `app/(shell)/money/(tabs)/transactions/page.tsx` & `loading.tsx` — `/money/transactions`.
- `app/(shell)/money/(tabs)/new/page.tsx` — `/money/new`.
- `app/(shell)/money/(tabs)/insights/page.tsx` & `loading.tsx` — `/money/insights` (and `analysis/page.tsx` redirects here).

### Detail & Import Routes
- `app/(shell)/money/transactions/[id]/page.tsx` — `/money/transactions/[id]`.
- `app/(shell)/money/(tabs)/import/layout.tsx`, `loading.tsx`, `page.tsx`, `[kind]/page.tsx` — `/money/import` & `/money/import/[kind]`.
- `app/(shell)/money/import/all/page.tsx` — `/money/import/all`.

### Settings & Entity Sub-Pages
- `app/(shell)/money/(tabs)/settings/layout.tsx`, `page.tsx` — `/money/settings`.
- `app/(shell)/money/(tabs)/settings/accounts/{page,import/page}.tsx`
- `app/(shell)/money/(tabs)/settings/budgets/{page,import/page}.tsx`
- `app/(shell)/money/(tabs)/settings/categories/{page,import/page}.tsx`
- `app/(shell)/money/(tabs)/settings/merchants/{page,import/page}.tsx`
- `app/(shell)/money/(tabs)/settings/recurrence/{page,import/page}.tsx`
- `app/(shell)/money/(tabs)/settings/recurrency/page.tsx`
- `app/(shell)/money/(tabs)/settings/rules/{page,import/page}.tsx`
- `app/(shell)/money/(tabs)/settings/tags/{page,import/page}.tsx`
- `app/(shell)/money/(tabs)/settings/transactions/import/page.tsx`

## Existing `style === "2036"` Branching Found in Money

1. `components/money-transactions-page.tsx:111` — `const use2036Stream = !isSection && preset?.title === "Spending" && style === "2036";`
2. `components/money-transaction-form.tsx:384` — `const use2036Form = style === "2036" && !isRecurrenceMode;`
3. `components/analytics-dashboard.tsx:1100` — `{style === "2036" ? (<Analytics2036Horizon ...`
4. `components/money-workspace-settings.tsx:181` — `{style === "2036" ? (...` (2036 workspace prefs toggles)

## Key Shared Money UI Components

- **Shell & Nav:** `components/money-section-tabs.tsx`, `components/money-route-layout.tsx`, `components/money-page-header.tsx`, `components/money-family-route-chrome.tsx`, `components/page-heading.tsx`
- **Ledger & Stream:** `components/money-transactions-page.tsx`, `components/money-transaction-stream.tsx`, `components/money-ledger-summary-stats.tsx`, `components/money-ledger-trend-card.tsx`, `components/transaction-selection-bar.tsx`, `components/transaction-bulk-edit-modal.tsx`
- **Forms & Detail:** `components/money-transaction-form.tsx`, `components/transaction-edit-form.tsx`, `components/transaction-edit-form-lazy.tsx`, `components/transaction-edit-header-sync.tsx`, `components/transaction-edit-modal.tsx`
- **Import & Settings:** `components/money-workspace-settings.tsx`, `components/money-settings/money-csv-import-wizard.tsx`, `components/money-settings/money-settings-{accounts,budgets,categories,merchants,named-entity,recurrence,rules,tags}.tsx`
- **Skeletons:** `components/money-overview-skeleton.tsx`, `components/money-dashboard-skeleton.tsx`, `components/money-analytics-skeleton.tsx`, `components/money-csv-import-wizard-skeleton.tsx`, `components/money-tab-content-fallback.tsx`, plus route `loading.tsx` files.

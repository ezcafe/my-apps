# 04 — Tasks (TDD-Ready)

## Task 1: Money Shell & Navigation (`MoneySectionTabs`, `MoneyRouteChrome`, `MoneySectionChromeSkeleton`)
- **Files:**
  - `components/money-section-tabs.tsx`
  - `components/money-route-layout.tsx`
  - `components/money-page-header.tsx`
  - `components/money-family-route-chrome.tsx` (verify shared header/menu alignment only; no Investments/Loans body edits)
  - `app/(shell)/money/(tabs)/loading.tsx`
- **Changes:**
  - Keep `MoneyAppMenu` (hamburger → popup menu) + `PageHeading` + breadcrumbs + primary CTA (`+ New`) as the unified 2036 navigation across Money and `MoneyFamilyRouteChrome` (no horizontal pill-tab strip, per `DESIGN_GUIDE.md`).
- **Skeleton parity:** Keep `MoneySectionChromeSkeleton` and `app/(shell)/money/(tabs)/loading.tsx` aligned with `MoneyAppMenu` + `PageHeading`.
- **Planned tests:**
  - Verify `components/money-section-tabs.test.ts` passes for `MoneyAppMenu`, `PageHeading`, breadcrumbs, and CTA rendering.

## Task 2: Ledger Presets & Embedded Stream (`MoneyTransactionsPage` + `MoneyTransactionStream`)
- **Files:**
  - `components/money-transactions-page.tsx`
  - `components/money-transaction-stream.tsx`
  - `components/transaction-selection-bar.tsx`
  - `components/transaction-bulk-edit-modal.tsx`
  - `components/money-analytics-skeleton.tsx`
  - `components/money-overview-skeleton.tsx`
  - `components/money-dashboard-skeleton.tsx`
  - `app/(shell)/money/(tabs)/{bills,savings,spending,transactions}/loading.tsx`
- **Changes:**
  - Replace `AnalyticsTransactionsTableLazy` in `MoneyTransactionsPage` with `MoneyTransactionStream` for all presets (`/money`, `/money/spending`, `/money/bills`, `/money/savings`, `/money/transactions`) and for `variant="section"` (`compact={isSection}`).
  - Remove `useMoneyDetailsDisclosure` / `useMoneyDetailsHeaderActions` from `MoneyTransactionsPage` so `"Filters & actions"` is the single disclosure control.
  - Extend `MoneyTransactionStream` with `compact`, `tags`, `filters`, and `onExportCsv` props; house `AnalyticsFiltersBar`, bulk selection toggle + `TransactionSelectionBar`, and CSV export inside the collapsed `"Filters & actions"` hairline disclosure.
  - Add a 2036 hairline summary strip for `showStats` on ledger pages.
  - Fix existing `DESIGN_GUIDE.md` violations in `MoneyTransactionStream`: use `Input` (`rounded-[var(--radius-md)]`, `text-base`) for search, replace `text-xs` with `text-sm`, replace `transition-colors duration-150 hover:opacity-90` with `transition-[color,opacity] duration-150 hover:opacity-90` (or `transition-colors`), and require a confirmation `Modal` before deleting.
  - Remove unused `AnalyticsTransactionsTableLazy` import from `MoneyTransactionsPage`.
- **Skeleton parity:** Add a dedicated `MoneyTransactionStreamSkeleton` (do **not** mutate `MoneyAnalyticsTransactionsTableSkeleton`); update `MoneyTransactionsPage`, `MoneyLedgerPageSkeleton` (hairline summary strip + `rounded-[var(--radius-md)]` search skeleton + `MoneyTransactionStreamSkeleton`), `money-overview-skeleton.tsx`, `money-dashboard-skeleton.tsx`, and `bills|savings|spending|transactions/loading.tsx` to match.
- **Planned tests:**
  - Unit test for `MoneyTransactionsPage` / `MoneyTransactionStream` (stream mode across all presets, `compact` mode for `variant="section"`, collapsed `"Filters & actions"` disclosure, delete confirmation `Modal`).
  - Verify `components/money-details-disclosure.test.ts` and `lib/money-stream-group.test.ts` pass.

## Task 3: Transaction Edit & Recurrence Form (`/money/transactions/[id]`, `MoneyTransactionForm`)
- **Files:**
  - `components/money-transaction-form.tsx`
  - `components/transaction-edit-form.tsx`
  - `components/transaction-edit-form-lazy.tsx`
  - `components/transaction-edit-modal.tsx`
  - `app/(shell)/money/transactions/[id]/page.tsx`
- **Changes:**
  - Enable the 2036 `max-w-2xl` hairline sheet + pill controls for `MoneyTransactionForm` in recurrence mode (`isRecurrenceMode = true`), and include `isRecurrenceMode` in `allFieldsOpen` (or render recurrence cadence fields outside `allFieldsOpen`) so cadence fields are directly visible by default.
  - Restyle `TransactionEditForm` and `TransactionEditModal` onto the `max-w-2xl` hairline sheet + pill controls with all edit fields directly visible in hairline sections.
- **Skeleton parity:** Update `TransactionEditFormLazy` (`components/transaction-edit-form-lazy.tsx`) loading fallback from `max-w-4xl` to the `max-w-2xl` hairline sheet skeleton.
- **Planned tests:**
  - Update `components/money-transaction-form-details.test.ts` to cover recurrence mode 2036 hairline sheet rendering, default visibility of recurrence fields, and edit form field visibility.

## Task 4: Settings Entity Sub-Pages & CSV Import (`/money/settings/*`, `/money/import/*`)
- **Files:**
  - `components/money-workspace-settings.tsx` (remove `style === "2036"` gate on `Autonomous Rules & Preferences`)
  - `components/money-tab-content-fallback.tsx`
  - `components/money-settings/money-settings-accounts.tsx`
  - `components/money-settings/money-settings-budgets.tsx`
  - `components/money-settings/money-settings-categories.tsx`
  - `components/money-settings/money-settings-merchants.tsx`
  - `components/money-settings/money-settings-named-entity.tsx`
  - `components/money-settings/money-settings-recurrence.tsx`
  - `components/money-settings/money-settings-rules.tsx`
  - `components/money-settings/money-settings-tags.tsx`
  - `components/money-settings/money-csv-import-wizard.tsx`
  - `components/money-csv-import-wizard-skeleton.tsx`
  - `app/(shell)/money/(tabs)/import/loading.tsx`
- **Changes:**
  - Unify `MoneyWorkspaceSettings`, all settings entity pages (`accounts`, `budgets`, `categories`, `merchants`, `recurrence`, `recurrency`, `rules`, `tags`), and `/money/import/*` step chrome/forms onto the `max-w-3xl` single-column hairline sheet (`divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface`) and pill controls (`rounded-[var(--radius-sm)]`).
  - Keep column mapping and preview `Table`s (`components/ui/table.tsx`) in `MoneyCsvImportWizard` sharp-edged (no outer radius) and outside rounded border boxes, per `DESIGN_GUIDE.md`.
  - Ensure all icon-only controls use `iconOnly` / `fx-hit-40` and stateful icons use `IconSwap`.
- **Skeleton parity:** Update `money-csv-import-wizard-skeleton.tsx` (`max-w-3xl`, remove `shadow-[var(--shadow-sm)]`), `money-tab-content-fallback.tsx`, and `app/(shell)/money/(tabs)/import/loading.tsx` to match the `max-w-3xl` single-column hairline sheet.
- **Planned tests:**
  - Unit tests verifying hairline sheet structure, sharp `Table` rules for CSV import, and pill controls for settings entity components.

## Task 5: End-to-End & Full Verification
- **Files:**
  - `e2e/money.spec.ts`
- **Changes:**
  - Update `e2e/money.spec.ts` to assert the unified 2036 Money UI across `/money`, `/money/bills`, `/money/savings`, `/money/spending`, `/money/transactions`, `/money/transactions/[id]`, `/money/import`, and `/money/settings/*` (including light & dark mode checks and collapsed `"Filters & actions"` disclosure).
- **Verification commands:**
  - `pnpm test` (unit tests)
  - `pnpm lint` (ESLint rules including `no-restricted-syntax`, design token checks)
  - `pnpm typecheck` (TypeScript)
  - `pnpm exec playwright test e2e/money.spec.ts` (E2E)

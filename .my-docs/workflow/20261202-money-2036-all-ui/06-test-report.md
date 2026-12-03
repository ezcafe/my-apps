# 06 — Test Report

- **Result:** `success`
- **Test path:** `lite`
- **Smoke source:** `Build-verify`

## Test-lite Verification

- **TypeScript (`pnpm typecheck`):** Passed (exit 0, 0 errors).
- **Unit & module-mock tests (`pnpm test`):** Passed (exit 0 — 1,657 passed, 27 pre-existing skipped DB integration tests, 0 failed; plus 24/24 module-mock tests passed).
- **Targeted ESLint (`pnpm lint` on all 25 touched/added files):** Passed (exit 0, 0 errors; 5 pre-existing warnings in `components/money-transaction-form.tsx` and `components/money-workspace-settings.tsx`).
- **Playwright E2E (`e2e/money.spec.ts`):**
  - Test discovery (`pnpm exec playwright test --list e2e/money.spec.ts`): Passed (exit 0, 7 tests discovered in `e2e/money.spec.ts`).
  - Live browser execution (`pnpm test:e2e e2e/money.spec.ts`): **Not run in sandbox** — sandbox blocks `nice` (`setpriority: Operation not permitted`), port binding, and `localhost:3000` connections (timed out at 60s and was cancelled). Run `pnpm test:e2e e2e/money.spec.ts` in an unsandboxed local environment with Postgres running to verify live UI rendering and light/dark mode.

## Smoke

- **TypeScript (`pnpm typecheck`):** Passed (exit 0, 0 errors).
- **ESLint (`pnpm lint` on all touched/added files):** Passed (exit 0, 0 errors).
- **Unit & module-mock tests (`pnpm test`):** Passed (exit 0 — 1,657 passed, 27 pre-existing skipped DB integration tests, 0 failed; plus 24/24 module-mock tests passed).

## TDD Coverage Summary

- **Task 1 (`MoneySectionTabs`, `MoneyRouteChrome`, `MoneySectionChromeSkeleton`):**
  - `components/money-section-tabs.test.ts` — 4/4 passed.
- **Task 2 (`MoneyTransactionsPage`, `MoneyTransactionStream`, `MoneyLedgerSummaryStats`, Skeletons):**
  - `components/money-transaction-stream.test.ts` — 12/12 passed (verifies `Input` search with `rounded-[var(--radius-md)]`, minimum `text-sm`, explicit transitions, confirmation `Modal` before delete, `compact`/`tags`/`filters`/`onExportCsv` props, collapsed `"Filters & actions"` disclosure, removal of `AnalyticsTransactionsTableLazy` and `useMoneyDetailsDisclosure`, hairline summary strip, and `MoneyTransactionStreamSkeleton`).
  - `components/money-details-disclosure.test.ts` — 11/11 passed.
  - `lib/money-stream-group.test.ts` — 2/2 passed.
- **Task 3 (`MoneyTransactionForm`, `TransactionEditForm`, `TransactionEditFormLazy`, `TransactionEditModal`):**
  - `components/money-transaction-form-details.test.ts` — 12/12 passed (verifies 2036 `max-w-2xl` hairline sheet in recurrence mode, `isRecurrenceMode` in `allFieldsOpen`, `TransactionEditForm` `max-w-2xl` hairline sheet + `rounded-[var(--radius-sm)]` pills, and `TransactionEditFormLazy` / `TransactionEditModal` skeleton parity).
  - `components/money-amount-category-field.test.ts` — passed.
- **Task 4 (`MoneyWorkspaceSettings`, Settings Entity Sub-Pages, `MoneyCsvImportWizard`, Skeletons):**
  - `components/money-settings/money-settings-2036.test.ts` — 11/11 passed (verifies removal of `style === "2036"` gate on `Autonomous Rules & Preferences`, minimum `text-sm`, `max-w-3xl` hairline sheet across all entity settings components, `MoneyCsvImportWizard` `max-w-3xl` + no `shadow-[var(--shadow-sm)]` + no `<Card>` summary + sharp `<Table>`s, and `MoneyCsvImportWizardSkeleton` / `MoneyTabContentFallback` parity).
- **Task 5 (`e2e/money.spec.ts`):**
  - Updated `e2e/money.spec.ts` to assert `MoneyTransactionStream` searchbox and collapsed `"Filters & actions"` disclosure across `/money`, `/money/bills`, `/money/savings`, `/money/transactions`, plus light/dark mode toggle survival. (Playwright E2E requires running server and is deferred to `test-lite` / `test-full`.)

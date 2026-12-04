# 04 — Tasks (TDD-Ready)

- **Workflow:** `20261203-money-2036-ui-nl-match`
- **Design:** [03-design.md](./03-design.md)

---

## Task 1 — NL Parser: Diacritic Folding, Word-Boundary/Prefix/Acronym Tiers & Transfer `toAccountId` (TDD)
- **Files:**
  - `lib/money-nl-parser.test.ts` (write failing tests first)
  - `lib/money-nl-parser.ts`
- **Steps:**
  1. Add failing unit tests in `lib/money-nl-parser.test.ts` for:
     - Vietnamese diacritic folding (`"an uong 50k"` → `"Ăn uống"`, `"tien luong 20m"` → `"Tiền lương"`).
     - Word-boundary safety (`"paid by card $10"` does NOT match category `"Car"`).
     - Prefix ≥ 3 chars (`"groc 40"` → `"Groceries"`) & acronym ≥ 2 chars (`"vcb 500k"` → `"Vietcombank"`).
     - Transfer source + destination (`"transfer 2m from Techcombank to Vietcombank"` → `accountId` = Techcombank, `toAccountId` = Vietcombank) while keeping `"Transfer 1.5m to Checking"` setting `accountId` = Checking (or `toAccountId` + backwards-compatible `accountId` when only one account is present).
     - Income kind inference from matched `kind: "income"` category without an `INCOME_RE` keyword.
  2. Implement `foldDiacritics`, tiered `matchBestByName` / `suggestMatchesByName`, preposition clause extraction (`from`/`on`/`via` vs. `to`/`into`), and `toAccountId` / `toAccountName` on `ParsedTransactionNL`.
  3. Run `node --test lib/money-nl-parser.test.ts` until green.

## Task 2 — NL Form Sync & `MoneyNLInputBar` Inline Suggestion Chips (TDD)
- **Files:**
  - `components/money-nl-input-bar.test.ts` (update `EMPTY_PARSED` + add failing tests for suggestion chips)
  - `components/money-transaction-form-nl.test.ts` (write failing tests for auto-matched `categoryId`/`accountId`/`toAccountId` clearing on text edit/clear while preserving manual user selections)
  - `components/money-nl-input-bar.tsx`
  - `components/money-transaction-form.tsx`
- **Steps:**
  1. Add failing tests in `components/money-nl-input-bar.test.ts` for inline Account/Category suggestion chips when typing partial/ambiguous text, and verify clicking a chip triggers `onSelectCategory` / `onSelectAccount`.
  2. Add failing tests in `components/money-transaction-form-nl.test.ts` verifying that editing/clearing the NL input clears stale auto-matched `categoryId`/`accountId`/`toAccountId` while preserving manual user selections.
  3. In `MoneyNLInputBar`, render lightweight inline suggestion chips (`rounded-[var(--radius-sm)] border border-border`) when `value` is non-empty and top suggestions exist that aren't already selected.
  4. In `MoneyTransactionForm`, track auto-matched vs. manual selections for `categoryId`, `accountId`, and `toAccountId` (transfers), clearing stale auto-matched selections when text is edited/cleared without overriding manual picks.
  5. Run `node --test components/money-nl-input-bar.test.ts components/money-transaction-form-nl.test.ts` until green.

## Task 3 — Unify `/money/insights` & Remaining Money Modals/Cards + Skeletons to 2036 Hairline
- **Files:**
  - `components/analytics-dashboard.tsx`
  - `components/analytics-stats.tsx`
  - `components/analytics-budgets-section.tsx`
  - `components/analytics-chart-drilldown-modal.tsx`
  - `components/transaction-bulk-edit-modal.tsx`
  - `components/money-analytics-skeleton.tsx`
  - `components/money-insights-details.test.ts` (update/verify contract)
- **Steps:**
  1. Remove `style === "2036"` layout gate in `components/analytics-dashboard.tsx` so `Analytics2036Horizon` is always rendered on `/money/insights` (keep `style` for chart color palette).
  2. Convert remaining legacy boxed `<Card>` layouts in `AnalyticsStats`, `AnalyticsBudgetsSection`, chart cards, `AnalyticsChartDrilldownModal`, and `TransactionBulkEditModal` to 2036 hairline sheets (`rounded-[var(--radius-md)] border border-border bg-surface`, `divide-y divide-border/70`, sharp tables).
  3. Update `MoneyAnalyticsSkeleton` / `AnalyticsStatsSkeleton` / `MoneyAnalyticsChartsSkeleton` in `components/money-analytics-skeleton.tsx` for zero-CLS parity.

## Task 4 — Upgrade Shared `FeatureImportAllWizard` to 2036 Hairline Sheet
- **Files:**
  - `components/feature-import-all-wizard.tsx`
- **Steps:**
  1. Restyle `FeatureImportAllWizard` in place to `mx-auto w-full max-w-3xl` with a `rounded-[var(--radius-md)] border border-border bg-surface` hairline sheet and `divide-y divide-border/70` sections.
  2. Verify `/money/import/all`, `/loans/import/all`, and `/baby/import/all` render cleanly in light & dark mode.

## Task 5 — Convert `/loans/*` Surfaces & Skeletons to 2036 Hairline
- **Files:**
  - `components/money-loans-home.tsx`, `components/loans-dashboard.tsx`, `components/loans-insights-dashboard.tsx`
  - `components/loan-detail-page.tsx`, `app/(shell)/loans/new/page.tsx`, `app/(shell)/loans/[id]/edit/page.tsx`, `app/(shell)/loans/settings/page.tsx`, `app/(shell)/loans/import/[kind]/page.tsx`
  - `components/loans-page-skeleton.tsx`, `components/loan-detail-skeleton.tsx`, `components/money-analytics-skeleton.tsx` (`FeatureInsightsPageSkeleton`)
- **Steps:**
  1. Convert `/loans` overview, `/loans/insights`, `/loans/new`, `/loans/[id]`, `/loans/[id]/edit`, `/loans/settings`, and `/loans/import/[kind]` to 2036 hairline sheets & summary strips while preserving all charts, urgency strips, and routes.
  2. Update `LoansOverviewPageSkeleton`, `LoanDetailPageSkeleton`, and `FeatureInsightsPageSkeleton` (keeping `showUrgencyStrip` & duo hero contract tests green).

## Task 6 — Convert `/investments/*` Surfaces & Skeletons to 2036 Hairline
- **Files:**
  - `components/investment-overview-page.tsx`, `components/investment-insights-dashboard.tsx`
  - `app/(shell)/investments/new/page.tsx`, `app/(shell)/investments/instruments/page.tsx`, `app/(shell)/investments/instruments/new/page.tsx`, `app/(shell)/investments/settings/page.tsx`, `app/(shell)/investments/settings/import/page.tsx`, `app/(shell)/investments/import/page.tsx`
  - `components/investment-page-skeleton.tsx`, `components/investment-open-close-form-skeleton.tsx` (or equivalent), `components/investment-statement-import-skeleton.tsx`
- **Steps:**
  1. Convert `/investments` overview, `/investments/insights`, `/investments/new`, `/investments/instruments/*`, `/investments/settings/*`, and `/investments/import` to 2036 hairline sheets & summary strips while preserving all charts and forms.
  2. Update `MoneyInvestmentsPageSkeleton` and investment form/import skeletons for zero-CLS parity (keeping `components/investment-insights-hero.test.ts` green).

---

## Planned Tests

- **Unit / Contract:**
  - `lib/money-nl-parser.test.ts` (diacritics, word-boundary, prefix/acronym, transfer `toAccountId`, category-driven `income` kind, `suggestMatchesByName` ranking for partial-input chip candidates)
  - `components/money-nl-input-bar.test.ts` (pill labels, activePanel, inline suggestion chips, `ParsedTransactionNL` fixture)
  - `components/money-transaction-form-nl.test.ts` (auto-matched `categoryId`/`accountId`/`toAccountId` clearing on text edit/clear while preserving manual user selections)
  - `components/money-insights-details.test.ts`
  - `components/loans-insights-hero.test.ts` & `components/loans-insights-urgency-skeleton.test.ts`
  - `components/investment-insights-hero.test.ts`
  - `components/analytics-dashboard-mom-wiring.test.ts`
- **Verification:**
  - `npm run lint`
  - `npx tsc --noEmit`
  - `npm test` (or `node --test` on affected suites + full unit test run)
  - Light & dark mode visual check on `/money/insights`, `/money/new`, `/money/import/all`, `/loans`, `/loans/insights`, `/investments`, `/investments/insights`.

# 02 — Codebase Skim

- **Result:** `done`

## Inventory

### Workstream A — Remaining 2036 Hairline UI Surfaces

1. **`/money/insights` & Money Modals/Cards:**
   - `components/analytics-dashboard.tsx` (line 1100): `style === "2036"` branch gates `Analytics2036Horizon` behind `style`; legacy boxed cards (`AnalyticsStats`, chart `<Card>`s, `AnalyticsBudgetsSection`, `AnalyticsChartDrilldownModal`, `TransactionBulkEditModal`) and `components/money-analytics-skeleton.tsx` need hairline audit.
2. **`/money/import/all` (shared `FeatureImportAllWizard`):**
   - `app/(shell)/money/import/all/page.tsx` and `app/(shell)/loans/import/all/page.tsx` render `components/feature-import-all-wizard.tsx`. Note: `/baby/import/all` also uses `FeatureImportAllWizard`, so any restyle must stay clean/compatible or be scoped appropriately.
3. **`/loans/*`:**
   - Overview: `app/(shell)/loans/page.tsx` → `MoneyLoansHome` + `LoansOverviewPageSkeleton`
   - Insights: `app/(shell)/loans/insights/page.tsx` → `LoansInsightsDashboard` + `FeatureInsightsPageSkeleton`
   - Create / Detail / Edit: `app/(shell)/loans/new/page.tsx`, `app/(shell)/loans/[id]/page.tsx` (`LoanDetailPageSkeleton`), `app/(shell)/loans/[id]/edit/page.tsx`
   - Settings & Import: `app/(shell)/loans/settings/page.tsx`, `app/(shell)/loans/import/[kind]/page.tsx` (`FeatureCsvImportWizard`), `app/(shell)/loans/import/all/page.tsx`
4. **`/investments/*`:**
   - Overview: `app/(shell)/investments/page.tsx` → `InvestmentOverviewPage` + `MoneyInvestmentsPageSkeleton`
   - Insights: `app/(shell)/investments/insights/page.tsx` → `InvestmentInsightsDashboard` + `FeatureInsightsPageSkeleton`
   - Create / Instruments: `app/(shell)/investments/new/page.tsx`, `app/(shell)/investments/instruments/page.tsx`, `app/(shell)/investments/instruments/new/page.tsx`
   - Settings & Import: `app/(shell)/investments/settings/page.tsx`, `app/(shell)/investments/settings/import/page.tsx`, `app/(shell)/investments/import/page.tsx`

### Workstream B — Natural Language Transaction Input

1. **`lib/money-nl-parser.ts` (150 lines) + `lib/money-nl-parser.test.ts`:**
   - `matchBestByName` uses `textLower.includes(nameLower)` / `textLower.includes(w)` for words `>= 3` chars — no diacritic folding (`NFD` + `đ`/`Đ`), no word-boundary safety, no prefix/acronym/fuzzy scoring, no preposition priority (`on`, `from`, `to`, `into`, `via`), and `detectKind` runs before category matching.
2. **`components/money-nl-input-bar.tsx` + `components/money-nl-input-bar.test.ts`:**
   - Renders NL input bar with inline pickers + pill labels; currently has no inline Account/Category suggestion chips while typing.
3. **`components/money-transaction-form.tsx`:**
   - `handleNlChange` applies matched `categoryId`/`accountId` but does not distinguish auto-matched vs. manually selected values (stale pills persist when text is edited/cleared).

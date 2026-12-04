# 02 — Analysis: 2036 Hairline UI Unification & NL Account/Category Matching

- **Result:** `done`

## Context

1. **Workstream A — Complete 2036 Hairline UI Unification (`/money/*`, `/loans/*`, `/investments/*`):**
   - Recent commits (`ccd733a`, `606da22`, `c238c8c`) unified `/money`, `/money/spending`, `/money/bills`, `/money/savings`, `/money/transactions`, `/money/new`, `/money/transactions/[id]`, `/money/settings/*`, and `/money/import/[kind]` onto 2036 hairline sheets (`rounded-[var(--radius-md)] border border-border bg-surface`, `divide-y divide-border/70` rows, sharp tables, hairline summary strips).
   - Remaining gaps:
     - `/money/insights`: `AnalyticsDashboard` (`components/analytics-dashboard.tsx:1100`) still gates `Analytics2036Horizon` behind `style === "2036"`, and expanded cards (`AnalyticsStats`, chart `<Card>`s, `AnalyticsBudgetsSection`) + `AnalyticsChartDrilldownModal` / `TransactionBulkEditModal` + `MoneyAnalyticsSkeleton` need hairline parity.
     - `/money/import/all` & `/loans/import/all`: both use `FeatureImportAllWizard` (`max-w-lg` un-sheeted layout instead of `max-w-3xl` hairline sheet).
     - `/loans/*`: overview (`MoneyLoansHome`), insights (`LoansInsightsDashboard`), create/detail/edit, settings, import, and skeletons (`LoansOverviewPageSkeleton`, `LoanDetailPageSkeleton`, `FeatureInsightsPageSkeleton`).
     - `/investments/*`: overview (`InvestmentOverviewPage`), insights (`InvestmentInsightsDashboard`), create/instruments, settings/import, and skeletons (`MoneyInvestmentsPageSkeleton`, `InvestmentStatementImportSkeleton`, `InvestmentOpenCloseFormSkeleton`).

2. **Workstream B — Natural Language Transaction Input (`MoneyNLInputBar` + `MoneyTransactionForm` + `parseTransactionNL`):**
   - `lib/money-nl-parser.ts`: `matchBestByName` uses `textLower.includes(nameLower)` / `textLower.includes(w)` (length ≥ 3), causing substring false positives (`"car"` in `"card"`), missing Vietnamese/diacritic folding (`"an uong"` ≠ `"Ăn uống"`), missing prefix/acronym/fuzzy matching (`"groc"`, `"tcb"`), no preposition context (`on`, `from`, `to`, `into`, `via`), and `detectKind` runs before category matching.
   - `components/money-transaction-form.tsx`: `handleNlChange` sets `selectedCategoryId` / `selectedAccountId` on match, but never clears stale auto-matched selections when the user edits/deletes text, and doesn't distinguish auto-matched vs. manually-picked values.
   - `components/money-nl-input-bar.tsx`: has inline pickers and pill labels, but no lightweight inline Account/Category suggestion chips while typing.

## Risks & Constraints

- **Shared `FeatureImportAllWizard`:** Also used by `/baby/import/all`. Restyling it to a `max-w-3xl` 2036 hairline sheet is clean and backwards-compatible, but we must ensure `/baby/import/all` remains visually sound.
- **Skeleton Parity (Mandatory per `AGENTS.md`):** Every UI layout/card/sheet change in `/money/insights`, `/loans/*`, and `/investments/*` must update its corresponding `loading.tsx` / skeleton component so element order, grid, and radii match with zero CLS.
- **Light & Dark Mode + Semantic Tokens:** No hardcoded hex colors, no `rounded-md` or `shadow-lg`, concentric `--radius-md` / `--radius-sm`, CSS-only microinteractions, and `repeat(auto-fit, minmax(...))`.
- **NL Matching Precision vs. Recall:** Over-aggressive fuzzy matching could auto-select the wrong Account or Category while typing; scoring tiers and clear manual-override precedence are essential.
- **TDD (Mandatory per `AGENTS.md`):** Parser matching gaps and stale form-sync behavior are bugs/regressions — write failing unit tests before fixing.

## Open Questions (For Grill)

1. Removing the `style === "2036"` layout gate in `AnalyticsDashboard` vs. keeping a `quiet` layout branch.
2. Upgrading shared `FeatureImportAllWizard` for all callers (`/money/import/all`, `/loans/import/all`, `/baby/import/all`) vs. Money/Loans-only wrapper.
3. Scope of 2036 hairline conversion on `/loans/*` and `/investments/*` (full overview + insights + detail/edit + settings/import + skeletons).
4. NL transfer destination account (`toAccountId` on `from X to Y`) and conservative fuzzy/acronym matching rules.

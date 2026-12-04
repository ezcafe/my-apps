# 05 — Code Review Log (`code-review-phase`)

- **Workflow:** `20261203-money-2036-ui-nl-match`
- **Profile:** `lite` (`Adv + Quality` bundled)
- **Has UI / API / DB / auth/PII/schema:** `yes | no | no | no`

---

## Adversarial

- **Result:** `clean`
- **Checks:**
  - **NL Parser (`lib/money-nl-parser.ts`):** `foldDiacritics` uses `NFD` + combining mark strip + `[đĐ]` → `d`; `escapeRegExp` escapes regex metacharacters before building word-boundary `RegExp`; `SOURCE_CLAUSE_RE` / `DEST_CLAUSE_RE` handle `from X to Y` transfers and preserve single-account `"Transfer 1.5m to Checking"` backwards compatibility; `scoreNameMatch` prevents substring false positives (`"card"` no longer matches `"Car"`).
  - **Form Sync (`lib/money-nl-form-sync.ts` & `components/money-transaction-form.tsx`):** `autoMatchedRef` is updated in `handleNlChange` and cleared in manual pick handlers (`handleManualCategorySelect`, `handleManualAccountSelect`, `handleManualToAccountSelect`) — never mutated during render. Stale auto-matched `categoryId`/`accountId`/`toAccountId` clear when NL text is edited/cleared, while manual user picks are preserved.
  - **Inline Suggestion Chips (`components/money-nl-input-bar.tsx`):** Uses native `<button type="button">` with `aria-label`, `min-h-7` (28px ≥ 24px WCAG 2.2 SC 2.5.8 target size), `focus-visible:ring-2`, and explicit `transition-[background-color,border-color,transform]`.

---

## Quality

- **Result:** `clean` *(re-run after `fix-review`)*
- **Resolved Finding:**
  1. **[P2 — Skeleton Parity & 2036 Hairline Consistency] `components/loans-insights-stats.tsx`:**
     - Verified `LoansInsightsStats` now uses the unified 2036 hairline strip (`grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] divide-y divide-border/70 overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface sm:divide-x sm:divide-y-0`, `px-4 py-3.5` cells, `mt-1.5` values), matching `AnalyticsStats`, `InvestmentInsightsStats`, `LoanDetailStats`, `AnalyticsStatsSkeleton`, `LoansOverviewPageSkeleton`, and `FeatureInsightsPageSkeleton`.
- **5-Axis Pass (re-verified):**
  - **Correctness & Skeleton Parity:** Live strip and `AnalyticsStatsSkeleton` share identical grid track sizing, radii (`rounded-[var(--radius-md)]`), padding (`px-4 py-3.5`), and value spacing (`mt-1.5`).
  - **Readability & Architecture:** Clean JSX with unused `Card` import removed; `lib/money-nl-form-sync.ts`, `AnalyticsDashboard`, and `FeatureImportAllWizard` remain clean.
  - **Security & Performance:** Pure presentation with semantic tokens (`border-border`, `bg-surface`, `text-muted`) and CSS-only `fx-fade-in`.

---

## Fix-Review

- **Result:** `verify-pass`
- **Fix applied:** Updated `components/loans-insights-stats.tsx` to use the unified 2036 hairline strip (`divide-y divide-border/70 overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface sm:divide-x sm:divide-y-0`, `px-4 py-3.5`, `mt-1.5`), matching `AnalyticsStats`, `InvestmentInsightsStats`, `LoanDetailStats`, `LoansOverviewPageSkeleton`, and `FeatureInsightsPageSkeleton`.
- **Verification:**
  - `npm run lint`: Pass (0 errors, 54 pre-existing warnings)
  - `npm run typecheck`: Pass (0 errors)
  - `npm test`: Pass (1671 passed, 0 failed, 27 skipped DB integration; 24/24 module-mocked suites passed)

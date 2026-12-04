# 03 — Design: 2036 Hairline UI Unification & Smart NL Account/Category Matching

- **Result:** `done`
- **Mode:** `full` · **Review profile:** `lite`
- **Has UI / API / DB / auth/PII/schema:** `yes | no | no | no`

---

## Summary & Core Decisions (From Grill)

All 4 frontier questions are settled (`02b-grill.md` `Result: frontier-empty`):
1. **`/money/insights`:** Always render the 2036 hairline layout (`Analytics2036Horizon`), removing the `style === "2036"` layout gate in `AnalyticsDashboard` while keeping `/settings` `2036` / `quiet` color/token presets working.
2. **`FeatureImportAllWizard`:** Upgrade in place to the `max-w-3xl` 2036 hairline sheet (shared across `/money/import/all`, `/loans/import/all`, `/baby/import/all`).
3. **`/loans/*` & `/investments/*`:** Convert all overview, insights, create/detail/edit, instruments, settings, and import surfaces plus their matching loading skeletons to 2036 hairline sheets.
4. **NL Parser & Form/Bar:** Support `toAccountId` / `toAccountName` on transfers (`to`/`into`), conservative diacritic-folded word-boundary > prefix ≥ 3 chars > acronym ≥ 2 chars matching, manual-override-safe auto-clear in `MoneyTransactionForm`, and lightweight inline Account/Category suggestion chips in `MoneyNLInputBar`.

---

## Workstream A — 2036 Hairline UI Unification

### Options Considered

#### Option A1 (Recommended): Unify Shared Primitives + In-Place Hairline Sheets
- **Explanation:** Remove the `style === "2036"` layout branch in `AnalyticsDashboard`, convert remaining legacy `<Card>` boxes in Money insights (`AnalyticsStats` / `AnalyticsBudgetsSection` / chart cards / `AnalyticsChartDrilldownModal` / `TransactionBulkEditModal`), upgrade `FeatureImportAllWizard` in place to `max-w-3xl` hairline sheet, and convert `/loans/*` and `/investments/*` pages + skeletons to the same `rounded-[var(--radius-md)] border border-border bg-surface` + `divide-y divide-border/70` hairline sheet system.
- **Concrete Example:**
  ```tsx
  // Hairline sheet container used across settings, import, detail, and overview sections
  <section className="overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface">
    <div className="border-b border-border/70 px-4 py-3">...</div>
    <div className="divide-y divide-border/70">...</div>
  </section>
  ```
- **Pros:** Zero duplicate components; `/money/import/all`, `/loans/import/all`, and `/baby/import/all` share one consistent `FeatureImportAllWizard`; one visual grammar across all Money, Loans, and Investments routes; preserves all existing charts (`visx`), forms, and routes.
- **Cons:** Touches more files across `/loans/*` and `/investments/*`, requiring careful skeleton parity updates (`AGENTS.md`) and contract-test updates where `style === "2036"` or hero skeletons are asserted.

#### Option A2: Wrapper Components Only for `/money/*`
- **Explanation:** Leave `FeatureImportAllWizard` and `/loans/*` + `/investments/*` untouched, and wrap `/money/import/all` in a separate 2036 shell.
- **Concrete Example:** Duplicating `MoneyImportAllWizard` from `FeatureImportAllWizard`.
- **Pros:** Smaller diff.
- **Cons:** Rejected by user in ideation + grill; leaves `/loans/*` and `/investments/*` visually inconsistent and duplicates import wizard logic.

### Design Details for Workstream A

1. **Money Insights & Modals (`/money/insights`, `components/analytics-dashboard.tsx`, etc.):**
   - Remove `style === "2036" ? <Analytics2036Horizon ...> : ...` branch in `components/analytics-dashboard.tsx` so `Analytics2036Horizon` always wraps the insights view. (Keep `style` passed to chart palette `colorByIndex(resolved, i, style)` so `/settings` `2036` / `quiet` token presets continue to work.)
   - Align `AnalyticsStats`, `AnalyticsBudgetsSection`, chart cards inside `AnalyticsInsightsBody`, `AnalyticsChartDrilldownModal`, and `TransactionBulkEditModal` to 2036 hairline surfaces (`border-border bg-surface rounded-[var(--radius-md)]`, `divide-y divide-border/70`, sharp tables, `rounded-[var(--radius-sm)]` inner chips/controls).
   - Update `components/money-analytics-skeleton.tsx` (`AnalyticsStatsSkeleton`, `MoneyAnalyticsChartsSkeleton`, `MoneyAnalyticsSkeleton`) so skeletons mirror the hairline layout with zero CLS.

2. **Shared Import All Wizard (`components/feature-import-all-wizard.tsx`):**
   - Upgrade container from `max-w-lg` un-sheeted layout to `mx-auto w-full max-w-3xl` with a `rounded-[var(--radius-md)] border border-border bg-surface` hairline sheet, `divide-y divide-border/70` sections (upload, preview summary, commit action), and `rounded-[var(--radius-sm)]` inner status chips.
   - Verify `/money/import/all`, `/loans/import/all`, and `/baby/import/all` all render cleanly.

3. **Loans (`/loans/*`):**
   - **Overview (`MoneyLoansHome` / `LoansDashboard`):** Hairline summary strip + `rounded-[var(--radius-md)] border border-border bg-surface` sheet for urgency/schedule/loans table (sharp table inside hairline container).
   - **Insights (`LoansInsightsDashboard`):** Always use hairline summary strip + hairline chart sheets while preserving `showUrgencyStrip` + duo hero chart structure (`components/loans-insights-hero.test.ts`, `components/loans-insights-urgency-skeleton.test.ts`).
   - **Create / Detail / Edit / Settings / Import:** Convert `/loans/new`, `/loans/[id]`, `/loans/[id]/edit`, `/loans/settings`, `/loans/import/[kind]` (`FeatureCsvImportWizard` if needed) to `max-w-3xl` / `max-w-2xl` hairline sheets.
   - **Skeletons:** Update `LoansOverviewPageSkeleton`, `LoanDetailPageSkeleton`, `FeatureInsightsPageSkeleton`, and route `loading.tsx` files to match live hairline geometry.

4. **Investments (`/investments/*`):**
   - **Overview (`InvestmentOverviewPage`):** Hairline summary strip + hairline portfolio snapshot sheets (Holdings, Watchlist/Accounts) + sharp transactions table.
   - **Insights (`InvestmentInsightsDashboard`):** Hairline summary strip + hairline duo hero chart sheets + breakdown sheets (preserving `FeatureInsightsPageSkeleton` duo hero contract in `components/investment-insights-hero.test.ts`).
   - **Create / Instruments / Settings / Import:** Convert `/investments/new`, `/investments/instruments`, `/investments/instruments/new`, `/investments/settings`, `/investments/settings/import`, `/investments/import` to `max-w-3xl` / `max-w-2xl` hairline sheets.
   - **Skeletons:** Update `MoneyInvestmentsPageSkeleton`, `InvestmentOpenCloseFormSkeleton`, `InvestmentStatementImportSkeleton`, and `FeatureInsightsPageSkeleton` for zero-CLS parity.

---

## Workstream B — Smart Natural Language Account & Category Matching

### Options Considered

#### Option B1 (Recommended): Tiered Diacritic-Folded Scorer + Manual-Override-Safe Form Sync + Inline Suggestion Chips
- **Explanation:**
  1. **Parser (`lib/money-nl-parser.ts`):** Normalize text and entity names with `NFD` diacritic stripping + explicit `đ`/`Đ` → `d` folding. Score candidates using conservative, ordered tiers:
     - **Tier 4 (Exact full name, word-boundary):** full normalized name matches on word boundaries.
     - **Tier 3 (Word-boundary token match):** individual name word (≥ 2 chars) matches on word boundaries (prevents `"car"` matching `"card"` or `"eat"` matching `"seat"`).
     - **Tier 2 (Prefix match ≥ 3 chars):** input token (≥ 3 chars) is a prefix of entity name or entity word (e.g., `"groc"` → `"Groceries"`, `"techcom"` → `"Techcombank"`).
     - **Tier 1 (Acronym match ≥ 2 chars):** input token matches initials of multi-word/camelCase name (e.g., `"tcb"` → `"Techcombank"`, `"vcb"` → `"Vietcombank"` or `"Food & Dining"` → `"fd"`).
  2. **Preposition & Transfer Destination (`toAccountId`):**
     - Detect preposition-scoped account clauses: source (`from`, `on`, `via`, `with`, `using`) → `accountId`; destination (`to`, `into`) on transfers → `toAccountId` / `toAccountName` (when `kind === "transfer"`, or fallback to `accountId` when only `"to <Account>"` is given, preserving existing `"Transfer 1.5m to Checking"` test expectation!).
     - Infer `kind = "income"` if a matched category has `kind === "income"` even when the text has no keyword in `INCOME_RE`.
  3. **Suggestion Candidates:** Return top ranked `categorySuggestions` and `accountSuggestions` (or expose a lightweight helper `suggestNLEntities(input, context)`) so `MoneyNLInputBar` can show clickable inline chips while typing.
  4. **Form Sync (`MoneyTransactionForm`):** Track `autoMatchedCategoryId` and `autoMatchedAccountId` refs/state separately from manual user picks. When `nlInput` changes:
     - If `parsed.categoryId` matches, apply it and record it as auto-matched (unless user manually picked a different category).
     - If `parsed.categoryId` becomes `null` and the current selection was auto-matched (not manually picked), clear it back to default/empty so stale pills disappear. Same for `accountId` (and `toAccountId` on transfers).
- **Concrete Example:**
  ```ts
  // Diacritic folding (MDN NFD + Vietnamese đ/Đ)
  export function foldDiacritics(input: string): string {
    return input
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[đĐ]/g, "d")
      .toLowerCase();
  }
  ```
- **Pros:** Solves Vietnamese diacritics (`"an uong"` → `"Ăn uống"`), eliminates substring false positives (`"car"` ≠ `"card"`), handles `"from Techcombank to Vietcombank"` cleanly, preserves manual user overrides, and gives instant visual feedback via inline suggestion chips in `MoneyNLInputBar`.
- **Cons:** Slightly more state in `MoneyTransactionForm` to distinguish auto-matched vs. manual picks, and `ParsedTransactionNL` adds `toAccountId` / `toAccountName` (requiring test fixture updates in `components/money-nl-input-bar.test.ts`).

#### Option B2: Parser-Only Regex Improvements
- **Explanation:** Only update `matchBestByName` in `lib/money-nl-parser.ts` without form auto-clear or inline suggestion chips.
- **Pros:** Minimal code change.
- **Cons:** Rejected by user in ideation + grill; stale pills remain when editing text, and users get no inline autocomplete chips for partial names.

---

## Verification & Quality Plan

- **Unit tests (TDD first):**
  - `lib/money-nl-parser.test.ts`: diacritic folding (`"An uong"` / `"Tiền lương"`), word-boundary safety (`"card"` must not match `"Car"`), prefix ≥ 3 chars (`"groc"` → `"Groceries"`), acronym ≥ 2 chars (`"vcb"` → `"Vietcombank"`), transfer `from X to Y` (`accountId` + `toAccountId`), single `"Transfer 1.5m to Checking"` backwards compatibility, and category-driven `income` kind inference.
  - `components/money-nl-input-bar.test.ts`: update `EMPTY_PARSED` fixture for `toAccountId`/`toAccountName`, test inline Account/Category suggestion chips rendering and click callbacks.
  - `components/money-transaction-form-nl.test.ts` (or unit helper test): verify auto-matched selections clear when text is deleted/edited, while manual selections are preserved.
  - Existing UI contract tests (`money-insights-details.test.ts`, `loans-insights-hero.test.ts`, `loans-insights-urgency-skeleton.test.ts`, `investment-insights-hero.test.ts`, `analytics-dashboard-mom-wiring.test.ts`) + new/updated 2036 hairline contract assertions.
- **Light & Dark Mode + Typecheck + Lint:** Run `npm run lint`, `npx tsc --noEmit`, and unit test suite; visually verify `/money/insights`, `/money/new`, `/money/import/all`, `/loans`, `/loans/insights`, `/investments`, `/investments/insights` in light and dark modes.

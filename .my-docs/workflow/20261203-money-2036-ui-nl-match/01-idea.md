# 01 — Idea: Unify Remaining Money UI to 2036 & Optimize NL Account/Category Matching

- **Result:** `ok`
- **Has UI (tentative):** `yes` (client-side UI + NL parser; no API / DB / auth / schema changes expected)

## Confirmed Scope (User HITL)

1. **2036 UI Scope:** Include `/loans` and `/investments` as well as `/money/*` (`/money/insights`, `/money/import/all`, and remaining Money cards/modals/skeletons).
2. **Natural Language Input Scope:** Parser + form-sync + lightweight inline Account/Category suggestion chips in `MoneyNLInputBar`.

## Goal

1. **Replace remaining legacy Money UI with 2036 hairline UI everywhere** so every `/money/*` surface uses one consistent 2036 design (no `style === "2036"` fallback gates or legacy boxed layouts).
2. **Optimize `"Natural language transaction input"`** (`lib/money-nl-parser.ts`, `components/money-nl-input-bar.tsx`, `components/money-transaction-form.tsx`) so typing naturally reliably matches **Account** and **Category** names.

## Current State Inventory

### 1. Money 2036 UI — Already Done vs. Remaining Gaps
- **Already unified in recent commits (`ccd733a`, `606da22`, `c238c8c`):**
  - `/money`, `/money/spending`, `/money/bills`, `/money/savings`, `/money/transactions` (`MoneyTransactionsPage` → `MoneyTransactionStream` + hairline summary strip)
  - `/money/new` (`MoneyTransactionForm` + `MoneyNLInputBar` inline pickers + pill labels)
  - `/money/transactions/[id]` (`TransactionEditForm` `max-w-2xl` hairline sheet)
  - `/money/settings` & `/money/settings/*` (`MoneyWorkspaceSettings` & entity sub-pages on `max-w-3xl` hairline sheets)
  - `/money/import` & `/money/import/[kind]` (`MoneyCsvImportWizard` on `max-w-3xl` hairline sheet)
- **Still gated or using legacy/pre-2036 UI:**
  - `/money/insights` (`components/analytics-dashboard.tsx` line 1100 still gates `Analytics2036Horizon` behind `style === "2036"`; expanded breakdown cards in `AnalyticsStats` / chart cards / `AnalyticsBudgetsSection` still use legacy `<Card>` boxes).
  - `/money/import/all` (`app/(shell)/money/import/all/page.tsx` → `FeatureImportAllWizard` still uses legacy un-sheeted form layout instead of the `max-w-3xl` 2036 hairline sheet).
  - Modals/sections (`TransactionBulkEditModal`, `AnalyticsChartDrilldownModal`) — verify and align any remaining non-hairline surfaces and skeletons.
  - Note: `/money/analysis` redirects to `/money/insights`; `app/(shell)/money/(tabs)/investments/` has no page files.

### 2. Natural Language Transaction Input — Current Matching Gaps
- **Parser (`lib/money-nl-parser.ts`):**
  - `matchBestByName` only uses plain `textLower.includes(nameLower)` or `includes(word)` for words ≥ 3 chars.
  - **False positives:** Substring matching can match inside unrelated words (e.g., `"car"` inside `"card"`, `"eat"` inside `"seat"`).
  - **No diacritic/accent folding:** Accented names (e.g., Vietnamese `"Ăn uống"`, `"Tiền lương"`) fail to match unaccented input (`"an uong"`).
  - **No prefix, acronym, or fuzzy matching:** Partial names (`"groc"` → `"Groceries"`, `"techcom"` → `"Techcombank"`) or short abbreviations (`"tcb"`, `"vcb"`) do not match.
  - **No preposition/context priority:** Phrases like `"on Chase Visa"`, `"from Checking to Savings"`, or `"via MoMo"` do not prioritize account matching or distinguish source vs. destination accounts on transfers.
  - **Kind/category coupling:** `detectKind` only checks a fixed English regex (`INCOME_RE`, `TRANSFER_RE`) before filtering categories, so typing an income category name not in `INCOME_RE` can miss the match.
- **Form wiring (`components/money-transaction-form.tsx` & `components/money-nl-input-bar.tsx`):**
  - `handleNlChange` sets `selectedCategoryId` / `selectedAccountId` when matched, but **never clears** a previous auto-match when the user edits or deletes the matching text (leaving stale pills).
  - `MoneyNLInputBar` has no inline match suggestions/autocomplete when typing partial Account or Category names.

## Non-Goals / Constraints

- No backend API, GraphQL schema, or database schema changes (unless explicitly requested).
- Follow `AGENTS.md` and `docs/DESIGN_GUIDE.md`: semantic CSS tokens only, concentric `--radius-md` / `--radius-sm`, CSS-only microinteractions, `repeat(auto-fit, minmax(...))`, light & dark mode parity, and mandatory skeleton parity.

## Open Questions for User (Awaiting Confirmation)

1. **Remaining 2036 UI scope:**
   - **Recommended:** Remove the `style === "2036"` gate in `AnalyticsDashboard` (`/money/insights`), restyle `/money/import/all` (`FeatureImportAllWizard`) and expanded `/money/insights` cards (`AnalyticsStats` / chart cards / budgets) onto 2036 hairline sheets, and align any remaining Money modals/skeletons — keeping **Loans** (`/loans`) and **Investments** (`/investments`) out of scope unless you want them included too.
   - Should **Loans** or **Investments** also be updated, or strictly `/money/*`?

2. **Natural language Account & Category matching:**
   - **Recommended:** Upgrade both:
     - **Smart parser (`parseTransactionNL`):** Diacritic-insensitive + word-boundary + prefix/acronym/fuzzy scoring, preposition awareness (`on`/`from`/`to`/`into`/`via`), and smarter kind inference from matched category.
     - **Form & input bar (`MoneyTransactionForm` + `MoneyNLInputBar`):** Track auto-matched vs. manually-picked Account/Category (so editing text clears stale auto-matches without overriding manual picks) and show lightweight inline Account/Category match suggestions while typing.
   - Do you want those inline autocomplete/suggestion chips in `MoneyNLInputBar`, or parser-only improvements?
   - *(You can also reply **"just start"** to accept the recommended defaults and skip straight to design.)*

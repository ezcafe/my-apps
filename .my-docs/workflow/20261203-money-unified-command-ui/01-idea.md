# Ideation — Unified `/money` 2036 Command-Center UI

**Result:** `ideation-confirmed`

## Goal

Merge all core Money views into `/money` (`app/(shell)/money/(tabs)/page.tsx`) driven by a centered 2036 natural-language command bar with quick-jump chips (`Accounts`, `Categories`, `Transactions`, `Settings`) and recent transactions below when empty, while keeping all existing `/money/*` sub-routes working for deep-links and E2E tests.

## Core User Flows

1. **Empty / default state (`/money`):**
   - Centered 2036 command bar at the top (`max-w-4xl mx-auto`).
   - Quick-jump chips right below/around the bar: `Accounts`, `Categories`, `Transactions`, `Settings`.
   - Below the command bar: compact summary strip + recent transactions stream (`MoneyTransactionStream`) so the user immediately sees recent activity.
2. **Command navigation:**
   - `a` / `account` / `accounts` → **Accounts widget** with account balances (`rounded-[var(--radius-md)] border border-border bg-surface divide-y divide-border`); clicking an account fills `a <accountName>` (or selects it).
   - `a <account name>` (matched via `matchBestByName` / `foldDiacritics` from `lib/money-nl-parser.ts`) → **Account detail view**: account header + balance + `MoneyTransactionStream` pre-filtered to that account (with filter bar).
   - `c` / `category` / `categories` → **Categories widget** with period totals/balances (from `moneyAnalyticsDistribution` / `moneyAnalyticsBudgets` / `moneyAnalyticsSummary`) and budget progress; clicking a category fills `c <categoryName>`.
   - `c <category name>` (matched via `matchBestByName` / `foldDiacritics`) → **Category detail view**: category header + period spend/budget + `MoneyTransactionStream` pre-filtered to that category (with filter bar).
   - `t` / `transaction` / `transactions` → **Transactions widget + filter bar** (`MoneyTransactionStream` with full filters).
   - `s` / `setting` / `settings` → **Settings widget** (`MoneyWorkspaceSettings` + quick links to `/money/settings/*` sub-pages).
3. **Inline transaction quick-add (fallback for non-command input):**
   - Any non-empty input that does not match a navigation command (`a`, `c`, `t`, `s` forms) is parsed as a natural-language transaction via `parseTransactionNL` and reveals an inline `MoneyNLInputBar` quick-add experience right in the command center so the user can log a transaction immediately without leaving `/money`.
4. **Sub-route preservation:**
   - `/money/transactions`, `/money/new`, `/money/analytics`, `/money/insights`, `/money/settings/*`, `/money/bills`, `/money/savings`, `/money/investments`, `/money/import` remain intact and functional.

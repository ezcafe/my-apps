# Tasks — Unified `/money` 2036 Command-Center UI

**Result:** `done`

## Implementation Checklist

1. **Export `matchBestByName` in `lib/money-nl-parser.ts`**
   - Export `matchBestByName` so it can be reused by the command parser without duplicating matching logic.

2. **Create `lib/money-command-parser.ts`**
   - Implement `parseMoneyCommand(rawInput, context)` supporting:
     - `""` → `home`
     - `a` / `account` / `accounts` → `accounts`
     - `a <name>` / `account <name>` / `accounts <name>` → `account-detail` (via `matchBestByName`) or filtered `accounts`
     - `c` / `category` / `categories` → `categories`
     - `c <name>` / `category <name>` / `categories <name>` → `category-detail` (via `matchBestByName`) or filtered `categories`
     - `t` / `transaction` / `transactions` → `transactions`
     - `s` / `setting` / `settings` → `settings`
     - Any other non-empty text → `add-transaction`

3. **Add `MoneyCommandCenterSkeleton` to `components/money-analytics-skeleton.tsx`**
   - Mirror the `max-w-4xl mx-auto` centered command bar, 4 quick-jump chips, hairline summary strip, and transaction stream skeleton.
   - Update `app/(shell)/money/(tabs)/loading.tsx` to render `<MoneyCommandCenterSkeleton />`.

4. **Create `components/money-command-center.tsx`**
   - Centered 2036 command bar (`rounded-[var(--radius-md)] border border-border bg-surface`, `max-w-4xl mx-auto`) + quick-jump chips (`Accounts`, `Categories`, `Transactions`, `Settings`) with `fx-press` & `fx-fade-in`.
   - `home` view: `MoneyLedgerSummaryStats` + recent `MoneyTransactionStream`.
   - `accounts` & `account-detail` views: account balances list (clicking fills `a <name>`) and pre-filtered `MoneyTransactionStream` with filter bar.
   - `categories` & `category-detail` views: category period totals/budgets list (clicking fills `c <name>`) and pre-filtered `MoneyTransactionStream` with filter bar.
   - `transactions` view: `MoneyTransactionStream` with full filter bar.
   - `settings` view: `MoneyWorkspaceSettings` + quick links to `/money/settings/*`.
   - `add-transaction` view: inline `MoneyNLInputBar` + `MONEY_TRANSACTION_CREATE_MUTATION` submit right inside the command center.

5. **Wire `app/(shell)/money/(tabs)/page.tsx`**
   - Render `<MoneyCommandCenter userSub={userSub} authenticated={Boolean(userSub)} />` while keeping SSR prefetching (`prefetchMoneyLedger`).

## Planned tests

- **Unit tests (`lib/money-command-parser.test.ts`):**
  - Parses empty input as `home`.
  - Parses `a`, `account`, `accounts` as `accounts`, and `a <name>` / `account <name>` (including Vietnamese diacritics via `foldDiacritics` / `matchBestByName`) as `account-detail`.
  - Parses `c`, `category`, `categories` as `categories`, and `c <name>` / `category <name>` as `category-detail`.
  - Parses `t`, `transaction`, `transactions` as `transactions`.
  - Parses `s`, `setting`, `settings` as `settings`.
  - Parses arbitrary natural-language spending/income strings (e.g. `"Lunch $18"`, `"an uong 50k"`) as `add-transaction`.
- **Component / SSR smoke tests (`components/money-command-center.test.ts`):**
  - Verifies `MoneyCommandCenter` renders centered command bar, all 4 quick-jump chips (`Accounts`, `Categories`, `Transactions`, `Settings`), and `MoneyCommandCenterSkeleton` parity.
- **Verification commands:**
  - `pnpm test`
  - `pnpm typecheck`
  - `pnpm lint`

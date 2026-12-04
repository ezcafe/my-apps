# Design — Unified `/money` 2036 Command-Center UI

**Result:** `done`

## Design Options

### Option A: Pure Client-State Command Center with Optional `?cmd=` Sync (Recommended)

- **Explanation:** `MoneyCommandCenter` (`components/money-command-center.tsx`) manages the command bar input string in React state (with `useTransition` for view/filter switches) and optionally mirrors the active command view into `?cmd=` via `window.history.replaceState` (or `useSearchParams` on mount) without triggering full server re-renders on every keystroke.
- **Concrete example:**
  ```ts
  // lib/money-command-parser.ts
  export type MoneyCommandIntent =
    | { mode: "home" }
    | { mode: "accounts" }
    | { mode: "account-detail"; account: MoneyAccountLookup; query: string }
    | { mode: "categories" }
    | { mode: "category-detail"; category: MoneyCategoryRow; query: string }
    | { mode: "transactions" }
    | { mode: "settings" }
    | { mode: "add-transaction"; raw: string };
  ```
- **Pros:**
  - Instant keystroke responsiveness (0ms network/router round-trip while typing `a checking` or `Lunch 50k`).
  - Seamless transition between navigation commands (`a`, `c`, `t`, `s`) and inline quick-add (`Lunch $12`) in the same input box.
  - Zero risk of breaking SSR hydration or Next.js `searchParams` dynamic opt-out on `/money`.
- **Cons:**
  - Browser Back/Forward does not step through every intermediate keystroke (mitigated by syncing discrete chip clicks / entity selections to `?cmd=` if desired).

### Option B: URL-Driven Command State via `router.replace` on Every Change

- **Explanation:** Every change to the command bar updates `?q=...` via `useRouter().replace()`, and the component derives its active mode from `useSearchParams()`.
- **Concrete example:**
  ```ts
  const { replace } = useRouter();
  const handleInput = (val: string) => replace(`/money?q=${encodeURIComponent(val)}`);
  ```
- **Pros:**
  - Every state is trivially shareable by URL.
- **Cons:**
  - Triggers Next.js App Router transitions on every keystroke, causing input lag or focus jitter when typing natural-language transactions.
  - Pollutes URL with partial transaction drafts like `?q=Lunch%2024`.

### Recommendation

Choose **Option A**. Typing natural-language commands and transactions in a centered command bar demands instant local state updates. Quick-jump chips and entity clicks update the input cleanly, and `useTransition` keeps `MoneyTransactionStream` filter updates non-blocking.

---

## Architecture & Component Plan

### 1. Export `matchBestByName` in `lib/money-nl-parser.ts`
- Export the existing `matchBestByName` helper (`export function matchBestByName<T extends { id: string; name: string }>(text: string, items: readonly T[]): T | null`).

### 2. Pure Command Parser (`lib/money-command-parser.ts`)
- Export `parseMoneyCommand(rawInput: string, context: { accounts: readonly MoneyCommandAccount[]; categories: readonly MoneyCommandCategory[] }): MoneyCommandIntent`.
- Rules (case-insensitive, trimmed):
  - Empty string `""` → `{ mode: "home" }`.
  - Exact `a`, `account`, `accounts` → `{ mode: "accounts" }`.
  - Prefix `a <rest>` or `account <rest>` or `accounts <rest>`:
    - Run `matchBestByName(rest, context.accounts)`.
    - If matched → `{ mode: "account-detail", account, query: rest }`.
    - If no match → `{ mode: "accounts", query: rest }` (shows Accounts widget filtered/highlighted by `rest`, rather than accidentally treating `a xyz` as a transaction).
  - Exact `c`, `category`, `categories` → `{ mode: "categories" }`.
  - Prefix `c <rest>` or `category <rest>` or `categories <rest>`:
    - Run `matchBestByName(rest, context.categories)`.
    - If matched → `{ mode: "category-detail", category, query: rest }`.
    - If no match → `{ mode: "categories", query: rest }`.
  - Exact `t`, `transaction`, `transactions` → `{ mode: "transactions" }`.
  - Exact `s`, `setting`, `settings` → `{ mode: "settings" }`.
  - Otherwise (any other non-empty text, e.g. `"Lunch 50k"`, `"Coffee $4.50 on Visa"`) → `{ mode: "add-transaction", raw: trimmed }`.

### 3. Unified Command Center (`components/money-command-center.tsx`)
- Layout: `SHELL_FULL_SPAN` + `SHELL_DASHBOARD_STACK`, inner centered column `w-full max-w-4xl mx-auto flex flex-col gap-6`.
- **Centered 2036 Command Bar:**
  - Hairline container: `rounded-[var(--radius-md)] border border-border bg-surface p-3 sm:p-4 fx-fade-in`.
  - Single input with `placeholder="Type a command (a, c, t, s) or add a transaction (e.g. Lunch $18)..."`, clear button (`×` / `Escape` to return to `home`), and subtle mode indicator pill.
  - Quick-jump chips row directly beneath the input: `Accounts` (`a`), `Categories` (`c`), `Transactions` (`t`), `Settings` (`s`), using `fx-press` and `rounded-[var(--radius-sm)]` with active highlight when in that mode.
- **Mode Views below the Command Bar:**
  - **`home`:**
    - `MoneyLedgerSummaryStats` (3-cell hairline strip: Expenses, Net, Income).
    - Recent transactions via `MoneyTransactionStream` (`compact` mode, default current month filter).
  - **`accounts`:**
    - `rounded-[var(--radius-md)] border border-border bg-surface divide-y divide-border fx-fade-in`.
    - Lists all accounts (filtered by `query` if provided) with account type badge, name, and `formatMinor(account.balanceMinor, account.currency)` in `tabular-nums`.
    - Clicking an account row sets the command input to `a <account.name>` (entering `account-detail`).
  - **`account-detail`:**
    - Account header card (`rounded-[var(--radius-md)] border border-border bg-surface p-4 flex items-center justify-between`) showing account name, type, current balance, and a `"Back to accounts"` chip (`a`).
    - `MoneyTransactionStream` with `filterQuery` pre-filtered to `accountIds: [account.id]` and full `filters` bar enabled (`AnalyticsFiltersBar`) so the user can further refine dates/categories/kinds.
  - **`categories`:**
    - Queries `moneyAnalyticsDistributionQueryOptions` (`pieSpend`, `pieIncome`) and `moneyAnalyticsBudgetsQueryOptions` (`budgets`) for the current month.
    - `rounded-[var(--radius-md)] border border-border bg-surface divide-y divide-border fx-fade-in`.
    - Lists categories (filtered by `query` if provided) with kind label, period spend/income total, and budget progress bar/percentage when budgeted.
    - Clicking a category row sets the command input to `c <category.name>` (entering `category-detail`).
  - **`category-detail`:**
    - Category header card showing category name, kind, period total, and budget limit/progress (if any) + `"Back to categories"` chip (`c`).
    - `MoneyTransactionStream` with `filterQuery` pre-filtered to `categoryIds: [category.id]` and full `filters` bar enabled.
  - **`transactions`:**
    - Full `MoneyTransactionStream` with `filters` bar enabled (date range, account, category, merchant, tag, kind, recurrence, export CSV).
  - **`settings`:**
    - Renders `MoneyWorkspaceSettings` + quick links to `/money/settings/*` sub-pages.
  - **`add-transaction`:**
    - Renders an inline quick-add panel powered by `parseTransactionNL` and `MoneyNLInputBar` (with `MONEY_TRANSACTION_CREATE_MUTATION`), allowing one-click/Enter submission right from `/money`, invalidating `moneyRootQueryKey` and clearing/resetting to `home` with a success toast.

### 4. Entry Page & Skeleton Parity
- Update `app/(shell)/money/(tabs)/page.tsx` to render `<MoneyCommandCenter userSub={userSub} authenticated={Boolean(userSub)} />` inside `<HydrationBoundary>` while keeping `prefetchMoneyLedger(queryClient, MONEY_LEDGER_SPENDING, userSub, { includeSummary: moneyLedgerSsrIncludeSummary() })` so `home` mode has zero-flicker SSR data.
- Add `MoneyCommandCenterSkeleton` in `components/money-analytics-skeleton.tsx` matching `max-w-4xl mx-auto`: command bar skeleton + 4 quick-jump chip skeletons + `MoneyHairlineSummaryStripSkeleton` + `MoneyTransactionStreamSkeleton`.
- Update `app/(shell)/money/(tabs)/loading.tsx` to render `<MoneyCommandCenterSkeleton />`.

### 5. Sub-routes Preserved
- Keep `app/(shell)/money/(tabs)/transactions/`, `new/`, `analytics/`, `insights/`, `settings/*`, `bills/`, `savings/`, `investments/`, `import/` untouched so all deep-links and `e2e/money.spec.ts` continue to work.

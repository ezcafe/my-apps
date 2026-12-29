# Design — Money statement month chips & yesterday-only Activity

**Result:** done
**Confidence:** high — reuses `MoneyChipSelect`, `AnalyticsEmptyState`, `MoneyTransactionStream`, and `buildQuery`/`MONEY_LEDGER_SPENDING` with isolated pure helpers and clear test seams.
**Main uncertainty:** E2E test suite (`e2e/money-statement.spec.ts`) relies on Playwright auth storage and live server/browser rendering; local unit tests run without a browser.
**What would raise confidence:** Running `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`, and `e2e/money-statement.spec.ts` (if auth storage is configured) plus light/dark visual verification at 320px/390px and desktop after implementation.

## Change & reuse

- **Reuse / smallest change:**
  - Reuse `MoneyChipSelect` (`components/money-chip-select.tsx`) inside `MoneyStatementPeriod` (`components/money-statement.tsx`) with `required` and a pure 24-month generator `moneyStatementMonthChoices` in `lib/money-statement.ts`.
  - Reuse `buildQuery`, `defaultAnalyticsFilters`, and `mergeLedgerPresetQuery(..., MONEY_LEDGER_SPENDING)` in a pure `moneyYesterdayActivityQuery` / `moneyYesterdayBounds` helper in `lib/money-statement.ts`.
  - Reuse `AnalyticsEmptyState` (`components/analytics-empty-state.tsx`) extended with `icon="achievement"` and `tone="achievement"` (semantic `--accent` / `--surface` / `--border` tokens), passed via `emptyState` on `MoneyCommandCenter`'s `/money` `<MoneyTransactionStream>`.
- **What changes:**
  1. `lib/money-statement.ts`:
     - Add `moneyStatementMonthChoices(selectedMonth?: string | null, now = new Date(), count = 24): UsageRankedItem[]` returning the last `count` local calendar months in descending order (`YYYY-MM` id, `"MMMM YYYY"` UTC-formatted label), appending `selectedMonth` if it is a valid `YYYY-MM` outside that window.
     - Add `moneyYesterdayBounds(now = new Date()): { fromDate: string; toDate: string }` and `moneyYesterdayActivityQuery(now = new Date()): string` (local calendar yesterday bounds merged with `MONEY_LEDGER_SPENDING`).
     - Export `MONEY_YESTERDAY_ACTIVITY_EMPTY: MoneyLedgerEmptyState` (`title: "No transactions yesterday"`, `description: "Clean slate — zero spending activity yesterday."`, `icon: "achievement"`, `accentChartIndex: 0`, `tone: "achievement"`).
  2. `components/money-statement.tsx`:
     - In `MoneyStatementPeriod`, when `onChange` is provided, render `<p className="text-sm font-medium">Statement month</p>` + `<MoneyChipSelect aria-label="Statement month" items={choices} value={month} onSelect={(next) => { onChange(next); close(); }} required />` inside the `<details>` panel (`w-[min(24rem,100%)]` when interactive, `w-max max-w-full` when read-only).
     - Keep `aria-label` on `<summary>`, `Escape` -> `close()` focusing `monthButton.current`, and read-only rendering when `onChange` is omitted.
  3. `components/analytics-empty-state.tsx` & `lib/money-ledger-presets.ts`:
     - Add `"achievement"` to `AnalyticsEmptyStateIcon` / `MoneyLedgerEmptyStateIcon` (clean check-badge SVG icon, `strokeWidth={1.5}`) and optional `tone?: "default" | "achievement"` to `AnalyticsEmptyState` and `MoneyLedgerEmptyState`.
     - Style `tone === "achievement"` with hairline accent-tinted border and subtle accent surface (`border border-[color-mix(in_oklab,var(--accent)_30%,var(--border))] bg-[color-mix(in_oklab,var(--accent)_7%,var(--surface))]`) and teal icon circle (`bg-[color-mix(in_oklab,var(--accent)_16%,transparent)] text-accent ring-1 ring-[color-mix(in_oklab,var(--accent)_28%,var(--border))]`).
  4. `components/money-transaction-stream.tsx`:
     - Forward `icon={emptyState?.icon}`, `accentChartIndex={emptyState?.accentChartIndex}`, `tone={emptyState?.tone}`, `secondaryAction={emptyState?.secondaryAction}`, and `action={emptyState ? emptyState.primaryAction : { href: moneyHomeUrl("quick-add"), label: "New transaction" }}` to `AnalyticsEmptyState`.
     - Add optional `skeletonGroupCount?: number` prop (default `2`) forwarded to `MoneyTransactionStreamSkeleton` (`groupCount={skeletonGroupCount}`).
  5. `components/money-analytics-skeleton.tsx` & `app/(shell)/money/(tabs)/loading.tsx`:
     - Add optional `groupCount = 2` to `MoneyTransactionStreamSkeleton` (`Array.from({ length: groupCount }, ...)`).
     - Pass `groupCount={1}` in `app/(shell)/money/(tabs)/loading.tsx` so `/money` route loading mirrors a single-day Activity list / `min-h-[180px]` achievement state.
  6. `components/money-command-center.tsx`:
     - Keep `homeFilterQuery` (for `budgetsQuery`) and `statementTotalsQuery` (for `MoneyStatementTotals`) and `View all` (`moneyStatementLedgerHref`) + `detailReturnTo` tied to `applied` (selected statement month) (`D3`).
     - Compute `yesterdayActivityQuery = useMemo(() => moneyYesterdayActivityQuery(), [])` and pass it as `filterQuery={yesterdayActivityQuery}` to the `/money` Activity `<MoneyTransactionStream>` along with `emptyState={MONEY_YESTERDAY_ACTIVITY_EMPTY}` and `skeletonGroupCount={1}`, and pass `groupCount={1}` to the `!accountReady` `<MoneyTransactionStreamSkeleton compact showFilters={false} groupCount={1} />` (`D3`, `D4`, `D5`).
- **Concrete example:**
  - Today is `2026-12-29` (local). User navigates to `/money?month=2024-06`:
    - `MoneyStatementPeriod` shows `Spent in June 2024 ⌄`. Opening it renders `MoneyChipSelect` with chips `December 2026`, `November 2026`, `October 2026`, `September 2026`, `August 2026`, and `June 2024` (`aria-pressed="true"`), plus `<input type="search" aria-label="Search statement month">` covering 24 months + `June 2024`.
    - `MoneyStatementTotals` and `budgetsQuery` query `2024-06-01`–`2024-06-30`.
    - `View all` links to `/money/transactions?scope=spending&month=2024-06`.
    - `Activity` queries `2026-12-28T00:00:00.000` (local) to `2026-12-28T23:59:59.999` (local) with `excludeAccountTypes=savings&excludeAccountTypes=investment&excludeAccountTypes=loan`. If 0 rows return, Activity shows the achievement card `"No transactions yesterday"` / `"Clean slate — zero spending activity yesterday."` (`role="status"`).

## UI design and verification

- **User & entry view:** Busy parent checking `/money` on mobile (320px–390px) or desktop to see monthly spending totals at a glance, optionally switch the statement month via chips/search without wrestling a native month input, and quickly confirm yesterday's spending activity (or celebrate a zero-spend day).
- **Guiding components & tokens (`docs/DESIGN_GUIDE.md`):** `MoneyChipSelect` / `MoneyInlineChips`, `AnalyticsEmptyState` (`rounded-[var(--radius-md)]`, `fx-fade-in`, `fx-stagger-children`, semantic `--accent` / `--surface` / `--border` / `--foreground` / `--muted` tokens; zero hardcoded hex, zero `text-xs`, works in light and dark mode).
- **Responsive & states:**
  - `MoneyStatementPeriod` interactive disclosure uses `w-[min(24rem,100%)]` inside the full-width relative header row so chips wrap cleanly at 320px with zero horizontal overflow and stay compact on desktop.
  - Loading state (`MoneyTabsLoading` and `!accountReady` / `transactionsQuery.isLoading`) uses `MoneyTransactionStreamSkeleton` with `groupCount={1}` (~196px) to match both a 1-day transaction group and the `min-h-[180px]` achievement panel with zero CLS.
  - Read-only `MoneyStatementPeriod` (`components/investment-overview-page.tsx`) omits `MoneyChipSelect` when `onChange` is undefined.
- **Verification checks (from `04-tasks.md`):** `S1-1`, `S2-1`, `S3-1`, `UI-1` (statement month chips + search + Escape/focus return at 320px/desktop), `UI-2` (yesterday-only Activity query across selected months + achievement empty state + `View all` link + light/dark parity). Carries active Grill decisions `D1`–`D5`.

## Assumptions & risk

- `[assumed — reversible]` `D1` full month labels (`"December 2026"`) inside `MoneyChipSelect`; reversible to `"Dec 2026"` in `lib/money-statement.ts` if even narrower chips are preferred.
- `[assumed — reversible]` `MoneyTransactionStream` retains its existing UTC date bucketing (`lib/money-stream-group.ts`) so existing stream tests and `/money/transactions` stay unchanged; only `/money` Activity query range uses local yesterday bounds via `dateRangeParams`.
- **Test seam:** Pure functions (`moneyStatementMonthChoices`, `moneyYesterdayBounds`, `moneyYesterdayActivityQuery`) in `lib/money-statement.ts`; SSR markup & component contracts in `components/money-statement.test.ts` / `components/money-command-center.test.ts` / `components/money-transaction-stream.test.ts`; browser GraphQL route-mocked E2E in `e2e/money-statement.spec.ts`.
- **Verify:** `pnpm test && pnpm typecheck && pnpm lint` + `e2e/money-statement.spec.ts` (see `04-tasks.md`).

## Proposed Has (orchestrator applies to card)

- `Has UI`: `yes` (`components/money-statement.tsx`, `components/money-command-center.tsx`, `components/analytics-empty-state.tsx`, `components/money-transaction-stream.tsx`, `components/money-analytics-skeleton.tsx`, `app/(shell)/money/(tabs)/loading.tsx`)
- `Has API`: `no` (reuses existing `MoneyTransactions`, `MoneyAnalyticsSummary`, and `MoneyAnalyticsBudgets` GraphQL queries)
- `Has DB`: `no` (no schema or persistence changes)
- `Has auth/PII/schema`: `no` (client/SSR query-range & UI-primitive changes only)

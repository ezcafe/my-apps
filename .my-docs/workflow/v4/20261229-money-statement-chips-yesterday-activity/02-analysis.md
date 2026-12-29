# Analysis

**Result:** done

## Context

The user wants two updates to the Money Spending home page (`/money`):

1. Replace the native `<input type="month">` labeled **Statement month** in `MoneyStatementPeriod` (`components/money-statement.tsx`) with the shared chip selector (`MoneyChipSelect`) covering recent months plus built-in search across the past 24 months (and including any older selected URL month).
2. Scope the **Activity** section on `/money` (`components/money-command-center.tsx`) to **yesterday's local calendar date** only (with `MONEY_LEDGER_SPENDING` scope), regardless of the selected statement month, and show a quiet celebratory **achievement state** when yesterday has zero transactions.

## Existing reuse candidates

- **Codebase helpers/components/patterns:**
  - `MoneyChipSelect` (`components/money-chip-select.tsx`) wrapping `MoneyInlineChips` (`components/money-inline-chips.tsx`) and `visibleMoneyChipItems` (`lib/money-usage-quick-pick.ts`): renders up to `QUICK_PICK_N = 5` quick-pick chips, automatically preserves the currently selected ID in the visible chips even if outside the top 5, and renders a built-in `<Input type="search">` when `allItems.length > 5`.
  - `moneyStatementMonth`, `moneyStatementLedgerHref` (`lib/money-statement.ts`): existing month-range parser/validator (`YYYY-MM`) and `View all` href builder (`/money/transactions?scope=spending&month=YYYY-MM`).
  - `buildQuery`, `dateRangeParams` (`lib/analytics-build-query.ts`), `defaultAnalyticsFilters` (`lib/analytics-default-filters.ts`), and `mergeLedgerPresetQuery` + `MONEY_LEDGER_SPENDING` (`lib/money-ledger-presets.ts`): existing local-date-to-ISO query builders and spending account-type exclusion (`excludeAccountTypes: ["savings", "investment", "loan"]`).
  - `AnalyticsEmptyState` (`components/analytics-empty-state.tsx`) and `MoneyTransactionStream` (`components/money-transaction-stream.tsx`): existing empty-state and grouped transaction-stream primitives.
  - `MoneyTransactionStreamSkeleton` (`components/money-analytics-skeleton.tsx`) and `app/(shell)/money/(tabs)/loading.tsx`: existing loading skeletons for `/money` Activity.
- **Standard library/platform/installed dependencies:**
  - `Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" })` (already used in `components/money-statement.tsx:27`) for deterministic month labels.
  - Local `Date(year, month, day - 1)` arithmetic (already used in `components/money-date-quick-pick.tsx:31-35` and `lib/analytics-build-query.ts:8-15`) for DST-safe and month/year-boundary-safe local calendar yesterday bounds.

## Reach (blast radius)

- **Callers of `MoneyStatementPeriod`:**
  - `components/money-command-center.tsx:670` — interactive (`/money` Spending statement, passes `onChange`).
  - `components/investment-overview-page.tsx:45` — read-only (`/investments`, omits `onChange`; must keep showing date range + scope without month chips).
- **Callers of `homeFilterQuery` in `components/money-command-center.tsx`:**
  - Line 330: `budgetsQuery` uses `homeFilterQuery` when `intent.mode === "home"` to fetch the workspace budget for the **selected statement month**. Changing `homeFilterQuery` in place to yesterday would silently break workspace budget totals on `/money` when viewing another month or mid-month; `budgetsQuery` must stay on the selected month query while `<MoneyTransactionStream>` receives a separate yesterday-only query.
  - Line 694: `<MoneyTransactionStream>` in the Activity section.
- **Callers of `MONEY_LEDGER_SPENDING.emptyState` and `AnalyticsEmptyState`:**
  - `lib/money-ledger-presets.ts` (`MONEY_LEDGER_SPENDING.emptyState`) is shared with `/money/transactions?scope=spending` (`components/money-transactions-page.tsx`) and tested by `lib/money-cold-path-copy.test.ts` and `lib/money-section-primary-cta.ts`. We must keep `MONEY_LEDGER_SPENDING.emptyState` unchanged and pass a dedicated yesterday-achievement `emptyState` from `MoneyCommandCenter`.
  - `components/money-transaction-stream.tsx:639-650` currently passes only `title`, `description`, and `action={emptyState?.primaryAction ?? { ... "New transaction" }}` to `AnalyticsEmptyState`, dropping `icon`, `accentChartIndex`, and `secondaryAction`, and forcing a `"New transaction"` CTA whenever `primaryAction` is omitted.
- **Tests & skeletons:**
  - `lib/money-statement.test.ts`
  - `components/money-command-center.test.ts` (asserts `<MoneyTransactionStreamSkeleton compact showFilters={false} />` and `<MoneyStatementPeriod ... <MoneyStatementTotals ... >Activity<` order)
  - `components/money-transaction-stream.test.ts`
  - `e2e/money-statement.spec.ts` (currently drives `getByLabel("Statement month")` as `<input type="month">` with `.toHaveValue("2026-12")` and `.press("Escape")`)
  - `app/(shell)/money/(tabs)/loading.tsx` and `components/money-analytics-skeleton.tsx` (`MoneyTransactionStreamSkeleton` renders 2 date groups by default; Activity now fetches 1 calendar day max).
  - `app/(shell)/money/(tabs)/page.tsx` (`prefetchMoneyLedger` SSR prefetch still runs for `MONEY_LEDGER_SPENDING` current month; `money-command-center.test.ts:113` asserts `prefetchMoneyLedger` stays present).

## User & data breakage

- **Data that could be destroyed or exposed:** None (read-only UI selection and query-range changes; no mutations, API, DB, or auth changes).
- **Existing callers that could stop working:**
  - Read-only `MoneyStatementPeriod` in `components/investment-overview-page.tsx` if `onChange` gating or non-month `periodLabel` formatting were altered.
  - `budgetsQuery` in `MoneyCommandCenter` if it shared the new yesterday query instead of the selected month query.
  - `MoneyTransactionStream` default empty fallback if `emptyState` without `primaryAction` broke callers expecting `"New transaction"` (verified via grep: all `MONEY_LEDGER_*` presets in `lib/money-ledger-presets.ts` define `primaryAction`, and callers without `emptyState` still get the default `"New transaction"` action).

## Risks

- **Disclosure layout width on mobile (320px) and desktop:** `MoneyStatementPeriod` currently uses `w-max max-w-full` on its `<details>` panel. With `MoneyInlineChips`'s `flex-wrap` chip row + search input, `w-max` on desktop can expand wider than comfortable (`~650px`). Using a bounded responsive width (e.g. `w-[min(24rem,100%)]` when interactive) prevents both mobile horizontal overflow and overly wide desktop popovers.
- **UTC vs local grouping edge case in `MoneyTransactionStream`:** `MoneyTransactionStream` passes `todayKey = new Date().toISOString().slice(0, 10)` to `groupTransactionsByDate`, which buckets `occurredAt` by UTC date (`lib/money-stream-group.ts` contract tested by `lib/money-stream-group.test.ts`). Near UTC midnight in non-UTC timezones, a local-yesterday row whose UTC timestamp falls on the next UTC day will still display in `MoneyTransactionStream` under UTC grouping; leaving `lib/money-stream-group.ts` unchanged preserves existing stream contracts while `homeFilterQuery` accurately filters by local calendar yesterday via `dateRangeParams`.
- **Skeleton parity:** `MoneyTransactionStreamSkeleton` defaults to 2 date groups, whereas yesterday-only Activity can only ever contain 1 date group (or the `min-h-[180px]` achievement card). Adding an optional `groupCount` prop (`groupCount={1}` on `/money` loading and fallback) aligns skeleton height with live Activity.

## Open questions

- None unresolved — `01-idea.md#playback-1` settled choices `1A`, `2A`, and `3A`. Remaining implementation choices are reversible repo-convention defaults documented in `02b-grill.md`.

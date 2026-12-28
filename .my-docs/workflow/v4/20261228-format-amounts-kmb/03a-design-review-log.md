# Design Review Log (design-verify-phase)

**Result:** clean
**Run:** `.my-docs/workflow/v4/20261228-format-amounts-kmb`
**Mode / Profile:** `simple` / `lite`
**Has UI / API / DB / auth/PII/schema:** `yes | no | no | no`
**API / DB review artifacts:** skipped (`Has API=no`, `Has DB=no`)

## Verification Summary

| Check | Outcome | Evidence |
|-------|---------|----------|
| 1. `formatMinor(` & `Intl.NumberFormat` inventory | Pass | Independently verified via `git grep -n "formatMinor(" -- app components lib` (82 calls) and `git grep -n "Intl.NumberFormat" -- app components lib` (6 calls). Every display call site is accounted for in `02-analysis.md`, `03-design.md`, and `04-tasks.md` (`S1`–`S4`). Exactness contracts are preserved for `title={formatMinor(...)}` hover tooltips, `lib/loans-push-server.ts:21`, `lib/money-entry-amount.ts:31`, `lib/format-money.ts:133`, `lib/money-ledger.test.ts:69-70`, and `lib/loans-push-server.test.ts:96`. |
| 2. `/money` Activity reuse of `MoneyTransactionStream` | Pass | Verified `components/money-command-center.tsx:693-703` vs `:1071` and `components/money-transaction-stream.tsx:585-715`. Removing `statement` and passing `maxRows={5}` + `detailReturnTo` reuses the exact grouped stream (date `<section>` headers, dot indicators, `formatCompactMinor` + `title={formatMinor(...)}`, and detail-link behavior) while `compact` keeps filters/selection/pagination hidden. |
| 3. `docs/DESIGN_GUIDE.md` & skeleton parity | Pass | Design specifies semantic tokens (`text-sm text-muted`, `MONEY_RECORD_SURFACE`, `MONEY_RECORD_HEADER`, `MONEY_RECORD_ROW`), concentric radii (`--radius-md` / `--radius-sm`), CSS-only transitions, and updates all affected skeletons (`app/(shell)/money/(tabs)/loading.tsx`, `components/money-command-center.tsx:703`, `components/money-analytics-skeleton.tsx`, `components/money-statement.tsx`). Existing `components/money-command-center.test.ts:51` is updated in `S1`. |
| 4. Date grouping, time ordering & UTC `HH:mm` consistency | Pass | `lib/money-stream-group.ts:95-120` groups by UTC date key (`toISOString().slice(0, 10)`) and sorts newest-first (`occurredAt` desc, tie-break `id` desc). `formatStreamTime` uses UTC `HH:mm` so row times always match their date header. `AnalyticsTransactionsTable` (`components/analytics-transactions-table.tsx`) groups by date when `sort === "occurredAt"` (respecting `dir`) and shows row time in both desktop and mobile views. |
| 5. UI verification plan | Pass | `04-tasks.md` includes `UI-1` covering `/money`, `/money/transactions`, and `/money/insights` at `390px` and `1280px` in light & dark mode, verifying compact `k/m/b/t` amounts, exact `title` hover tooltips, grouped date headers + `HH:mm` ordering, zero horizontal overflow, and skeleton parity. |

## Findings

- **Critical:** 0
- **Major:** 0
- **Minor / Notes:** None.

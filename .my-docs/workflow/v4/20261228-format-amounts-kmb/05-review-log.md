# Code Review Log — Format amounts with k/m/b & group transactions by date/time

**Comparison:** `28c6936fbf3d25fbc264aeba0e72be0d389b5147` (build baseline) → `worktree:bb208a24dc7528bf5f7fbdf04a5ea34bc69c260d8a1c3c4b80ffc1c90445b743` (34 modified files + 1 new test file `components/analytics-transactions-table.test.ts`, 400 insertions / 151 deletions).
**Summary:** Replaces remaining bare `formatMinor` display calls and the `MoneyStatementFigures` raw `Intl.NumberFormat` hero across Money, Investment, and Loan components with `formatCompactMinor` + `title={formatMinor(...)}` hover tooltips, while keeping `lib/format-money.ts`, `lib/loans-push-server.ts`, and input helpers exact. Adds `formatStreamTime` (UTC `HH:mm`), reuses grouped `MoneyTransactionStream` (`maxRows={5}`) in `/money` Activity, groups `statement` mode and `AnalyticsTransactionsTable` (`sort === "occurredAt"`) by date with row times, and updates all corresponding skeletons.

## Adversarial

**Result:** clean
**Reviewed revision:** `worktree:bb208a24dc7528bf5f7fbdf04a5ea34bc69c260d8a1c3c4b80ffc1c90445b743`

- Checked `formatStreamTime` against valid UTC, offset (`+07:00`), and invalid timestamps (`""` returned on `NaN`, no throw).
- Checked `MoneyTransactionStream` `maxRows` slicing before `groupTransactionsByDate`, ensuring `<= maxRows` total items and accurate date headers; verified `compact` mode hides filters/pagination on `/money` Activity.
- Checked `AnalyticsTransactionsTable` grouping when `sort === "occurredAt"` (reversing groups and items for `dir === "asc"`) and flat rendering for non-date sorts.
- Confirmed zero bare `formatMinor(` display calls and zero `Intl.NumberFormat` money hero calls remain in `components/` or `app/`, and `lib/loans-push-server.ts` + input helpers remain exact.

No Critical, Major, or Minor findings.

## Quality

**Result:** clean
**Reviewed revision:** `worktree:bb208a24dc7528bf5f7fbdf04a5ea34bc69c260d8a1c3c4b80ffc1c90445b743`

- Verified `docs/DESIGN_GUIDE.md` and `AGENTS.md` compliance: semantic tokens (`text-muted`, `text-foreground`, `bg-muted-surface/50`), concentric radii (`--radius-sm` inside surfaces), `text-sm` minimum for `<time>` and group headers, container queries (`@md:hidden`), and `tabular-nums`.
- Verified skeleton parity across `app/(shell)/money/(tabs)/loading.tsx`, `MoneyTransactionStreamSkeleton` (`w-11` time placeholder), `MoneyStatementRowsSkeleton` (grouped layout for `!accountRows`), and `money-command-center.tsx` Activity fallback.
- Verified T1–T5 tests cover real behavior (`formatStreamTime` UTC/offset/invalid, `MoneyTransactionStream` props/grouping/compact amounts, `/money` Activity reuse, skeleton parity, `AnalyticsTransactionsTable` compact amounts + date grouping).

### SOLID (built-in checklist)

| Principle | Verdict | Reason |
|---|---|---|
| S | Pass | `formatStreamTime` is a pure single-purpose helper in `lib/money-stream-group.ts`; `FragmentRows` isolates table group header rendering. |
| O | Pass | `MoneyTransactionStream` extends via optional `maxRows?: number` without breaking existing callers. |
| L | Pass | `MoneyTransactionStream` and `MoneyStatementRowsSkeleton` preserve caller contracts across `/money` and `/investments`. |
| I | Pass | Callers pass only needed props (`maxRows={5}`, `compact`, `detailReturnTo`). |
| D | N/A | Pure UI formatting and presentation grouping; no new infrastructure dependencies. |

No Critical, Major, Minor, or Enhancement findings.

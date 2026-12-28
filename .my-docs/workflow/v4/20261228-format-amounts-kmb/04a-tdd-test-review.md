# TDD test plan review

**Result:** clean

## Review checks

- [x] **Vertical slices:** 4 cohesive slices (`S1`–`S4`) with tracer bullet `S1` (time helper, `MoneyTransactionStream` reuse + `maxRows` + skeleton parity) first, followed by `S2` (`AnalyticsTransactionsTable`), `S3` (Money display sites), and `S4` (Investment & Loan display sites).
- [x] **Right test level:** Pure unit tests for `formatStreamTime` and format invariants (`T1`, `T6`); source/SSR contract tests matching the repo's existing pattern (`components/money-transaction-stream.test.ts`, `components/money-command-center.test.ts`, `components/analytics-transactions-table.test.ts`) for `T2`–`T5`; plus `UI-1` browser verification.
- [x] **Public seams & behavior:** Tests target exported helpers (`formatStreamTime`, `formatCompactMinor`, `formatMinor`) and component contracts (`MoneyTransactionStream`, `MoneyTransactionStreamSkeleton`, `MoneyTabsLoading`, `AnalyticsTransactionsTable`).
- [x] **Boundary-only fakes/doubles:** No unnecessary mocks; pure unit and static/SSR assertions use real modules.
- [x] **No redundant mock-heavy plans:** Checked; no mock-heavy plans.
- [x] **Meaningful edge cases:** Covers UTC vs offset timestamp (`2026-12-02T02:00:00+07:00` → `19:00`), invalid timestamp (`"bad-date"` → `""`), `maxRows` slicing before grouping, statement mode grouping + compact formatting, and exactness preservation (`formatMinor`, `lib/loans-push-server.ts`).
- [x] **Spec-derived assertions:** Worked literal expectations in `T1`–`T6` match `03-design.md` concrete examples and `lib/format-money.ts` contracts.
- [x] **Right-reason Red:** `T1`–`T5` specify expected Red failures (missing export, source/SSR assertions failing before edit).
- [x] **Done evidence:** Every slice `S1`–`S4` and cross-slice checks `C1`, `C2`, `UI-1` have explicit commands and expected observable outcomes.
- [x] **Cross-slice checks:** `C1` (`git grep -n "formatMinor(" -- components app`), `C2` (`pnpm test && pnpm typecheck && pnpm lint`), and `UI-1` cover combined behavior.

## Planned cases

| Case | Seam / boundary check | Status (`ok` \| `needs fix`) | Notes |
|------|-----------------------|------------------------------|-------|
| T1 | `formatStreamTime` (`lib/money-stream-group.ts`) | ok | Pure UTC `HH:mm` + offset + invalid input. |
| T2 | `MoneyTransactionStream` (`components/money-transaction-stream.tsx`) | ok | `maxRows`, row `<time>`, grouped statement mode, `formatCompactMinor` + `title={formatMinor(...)}`. |
| T3 | `/money` Activity + `loading.tsx` (`components/money-command-center.tsx`, `app/(shell)/money/(tabs)/loading.tsx`) | ok | Standard grouped stream (`maxRows={5}`, no `statement` prop) + `MoneyTransactionStreamSkeleton` parity. |
| T4 | `MoneyTransactionStreamSkeleton` (`components/money-analytics-skeleton.tsx`) | ok | Time placeholder (`w-11`) matching live stream rows. |
| T5 | `AnalyticsTransactionsTable` (`components/analytics-transactions-table.tsx`) | ok | `formatCompactMinor` + `title={formatMinor(...)}`, date grouping when `sort === "occurredAt"`, row time on desktop & mobile. |
| T6 | Format invariants (`lib/format-money.test.ts`, `lib/money-ledger.test.ts`, `lib/loans-push-server.test.ts`) | ok | Preserves exact `formatMinor` and loan push reminder contracts. |

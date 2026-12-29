# TDD test plan review

**Result:** clean
**Review inputs:** `ab385c8e64ea86e920b8d045d6d0d11dc8983a9712dc4e4d51ae26ca45aff7c8`

## Review checks

Apply [testing.md](../references/testing.md) when reviewing planned cases:

- [x] **Vertical slices:** 3 vertical slices (`S1` pure helpers -> `S2` `MoneyStatementPeriod` chips -> `S3` yesterday Activity + achievement state + skeleton parity). Note: `scripts/run-unit-tests.mjs` auto-discovers `*.test.ts`, so no edit to it is needed for `components/money-statement.test.ts`.
- [x] **Right test level:** Pure date/month math in unit tests (`T1`–`T2`), SSR component contracts in component tests (`T3`–`T5`), browser GraphQL/URL/focus/overflow flow in Playwright E2E (`T6`).
- [x] **Public seams & behavior:** Tests target exported helpers (`moneyStatementMonthChoices`, `moneyYesterdayBounds`, `moneyYesterdayActivityQuery`, `MONEY_YESTERDAY_ACTIVITY_EMPTY`), `MoneyStatementPeriod`, `AnalyticsEmptyState`, `MoneyTransactionStream`, `MoneyCommandCenter`, `MoneyTabsLoading`, and `/money` UI.
- [x] **Boundary-only fakes/doubles:** External GraphQL API mocked only at `**/api/graphql` in Playwright (`T6`); pure helpers accept explicit `now: Date`.
- [x] **No redundant mock-heavy plans:** Lightweight static markup + route mock only; no unnecessary module mocking.
- [x] **Meaningful edge cases:** Older selected month appended, non-duplicate active month, year-rollover local yesterday (`2027-01-01` -> `2026-12-31`), read-only `onChange`-omitted `MoneyStatementPeriod`, achievement empty state without `"New transaction"` CTA, single-group skeleton parity.
- [x] **Spec-derived assertions:** Worked literals included (`"2026-12"` / `"December 2026"`, `"2022-05"` / `"May 2022"`, `["savings", "investment", "loan"]`, achievement copy).
- [x] **Right-reason Red:** Every planned test specifies the expected Red failure before editing production code.
- [x] **Done evidence:** `S1-1`, `S2-1`, `S3-1` map to concrete commands and observable outcomes.
- [x] **Cross-slice checks:** `C1` (`pnpm test && pnpm typecheck && pnpm lint`), `C2` (`pnpm build`), `C3` (Playwright `e2e/money-statement.spec.ts` + light/dark at 320px & desktop).

## Planned cases

| Case | Seam / boundary check | Status (`ok` \| `needs fix`) | Notes |
|------|-----------------------|------------------------------|-------|
| `T1` | `moneyStatementMonthChoices` | `ok` | Also cover invalid/`null` `selectedMonth` (returns 24 items, nothing appended) and ensure `Date.UTC` formatting passes regardless of host timezone (see `M1`). |
| `T2` | `moneyYesterdayBounds` & `moneyYesterdayActivityQuery` | `ok` | Compare `from`/`to` against `new Date(2026, 11, 28, 0, 0, 0, 0).toISOString()` and `new Date(2026, 11, 28, 23, 59, 59, 999).toISOString()` so assertions stay timezone-independent. |
| `T3` | `MoneyStatementPeriod` SSR markup | `ok` | Assert exact worked label `"December 2026"` (not `"Dec/December 2026"`) matching `D1`. Behavior (`onSelect`, `Escape` focus return) is exercised in `T6`. Note: React SSR may emit a harmless `useLayoutEffect` warning from `MoneyInlineChips`. |
| `T4` | `AnalyticsEmptyState` & `MoneyTransactionStream` | `ok` | Confirm `tone="achievement"` renders solid accent-tinted surface (not `border-dashed`), teal icon ring, `"No transactions yesterday"`, `role="status"`, and no CTA link; also confirm `emptyState` with `primaryAction` (e.g. `MONEY_LEDGER_SPENDING.emptyState`) still renders its action link. |
| `T5` | `MoneyCommandCenter` & `MoneyTabsLoading` | `ok` | Update the existing exact assertion at `components/money-command-center.test.ts:61` to match `groupCount={1}`; assert `MoneyTabsLoading` renders 1 skeleton group element in static HTML rather than matching source text only. |
| `T6` | `e2e/money-statement.spec.ts` (`UI-1`, `UI-2`) | `ok` | Keep existing non-empty row coverage (with dynamic local-yesterday `occurredAt`) **and** test empty `[]` yesterday achievement state; also assert `MoneyAnalyticsBudgets` still receives the selected month (`2026-11`) bounds while `MoneyTransactions` receives yesterday's bounds (`D3`). Note that `e2e/money-statement.spec.ts` skips without `hasAuthStorage()`, so record actual status honestly (`PASS` or `BLOCKED`/`NOT RUN`) for `C3` along with desktop & light/dark checks. |

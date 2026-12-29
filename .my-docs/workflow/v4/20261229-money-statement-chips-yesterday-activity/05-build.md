# Build — Money statement month chips & yesterday-only Activity

**Result:** `verify-pass`
**Attempt:** `716a8f32faeb4fc0aa4d25ca1d15dad4`
**Tested revision:** `worktree:4493f5730c689c6b2bf1d5c2daacdeb0044760bbf660d1f91436cc7f3f88a86a`
**Baseline:** `168d3fa803344c52fac618a68e216c1fe3a086ee` (`dirty:0`, `rev:7a1c00cbcc3aa454`)

## Changed files (all within Owned files)

- `lib/money-statement.ts` — added `moneyStatementMonthChoices` (24 local calendar months descending + out-of-window valid `YYYY-MM`, formatted with `Date.UTC` + `timeZone: "UTC"` per `M1`), `moneyYesterdayBounds`, `moneyYesterdayActivityQuery`, and `MONEY_YESTERDAY_ACTIVITY_EMPTY`.
- `lib/money-statement.test.ts` — added `T1` and `T2` unit tests (including invalid/`null` `selectedMonth` and year/month rollovers).
- `components/money-statement.tsx` — replaced `<input type="month">` in `MoneyStatementPeriod` with `MoneyChipSelect` (`required`, `aria-label="Statement month"`, `w-[min(24rem,100%)]`), keeping read-only mode when `onChange` is omitted and `Escape` focus return.
- `components/money-statement.test.ts` — added `T3` component test verifying exact `"December 2026"` chip markup (`aria-pressed="true"`), search input, and read-only rendering.
- `components/analytics-empty-state.tsx` & `lib/money-ledger-presets.ts` — added `icon="achievement"` (`IconAchievement`) and `tone?: "default" | "achievement"` using deterministic ternary border/icon-ring tokens (`--accent`, `--surface`, `--border`) per `M4`.
- `components/money-transaction-stream.tsx` — forwarded `icon`, `accentChartIndex`, `tone`, `secondaryAction`, and respected omitted `primaryAction` when `emptyState` is provided; added `skeletonGroupCount` (default `2`).
- `components/money-analytics-skeleton.tsx` & `app/(shell)/money/(tabs)/loading.tsx` — parameterized `MoneyTransactionStreamSkeleton` `groupCount = 2` and set `groupCount={1}` on `/money` loading skeleton.
- `components/money-command-center.tsx` — wired Activity `<MoneyTransactionStream>` to `yesterdayActivityQuery`, `MONEY_YESTERDAY_ACTIVITY_EMPTY`, and `skeletonGroupCount={1}` (plus `!accountReady` `groupCount={1}`) while keeping `budgetsQuery`, `MoneyStatementTotals`, `View all`, and `detailReturnTo` on the selected month.
- `components/money-transaction-stream.test.ts` & `components/money-command-center.test.ts` — added `T4` and `T5` tests (and updated `MoneyCommandCenter` skeleton assertion to `groupCount={1}`).
- `e2e/money-statement.spec.ts` — updated `T6` (`UI-1` & `UI-2`) with chip/search/Escape focus-return checks at 320px, dynamic local-yesterday `MoneyTransactions` bounds alongside `MoneyAnalyticsBudgets` `2026-11` bounds, non-empty yesterday row coverage, and `[]` achievement state assertions.

## TDD Red → Green summary

- **Red:** `pnpm exec tsx --import ./scripts/test-env.mjs --test lib/money-statement.test.ts components/money-statement.test.ts components/money-transaction-stream.test.ts components/money-command-center.test.ts` exited 1 with `T1` (`TypeError: moneyStatementMonthChoices is not a function`), `T2` (`TypeError: moneyYesterdayBounds is not a function`), `T3` (rendered `<input type="month"` without `role="group"`), `T4` (rendered `border-dashed` instead of `border-solid`), and `T5` (2 skeleton groups in `MoneyTabsLoading` and missing `yesterdayActivityQuery` / `MONEY_YESTERDAY_ACTIVITY_EMPTY` / `groupCount={1}`).
- **Green:** After `S1`–`S3`, the same 4-file targeted run passed `53/53` (`0` failed, `0` skipped).

## Verify commands & outcomes

| Check | Command | Outcome |
|-------|---------|---------|
| `C1` Unit/component tests | `pnpm test` | Pass (`1901` default tests: `1830` pass, `71` pre-existing skipped, `0` fail; `26` module-mock tests: `26` pass, `0` fail) |
| `C1` Typecheck | `pnpm typecheck` | Pass (`tsc.js --noEmit`, exit 0) |
| `C1` Lint | `pnpm lint` & owned-files `eslint` | Pass (`0` errors; `51` pre-existing repo warnings, `2` pre-existing warnings in `components/money-transaction-stream.tsx`) |
| `C2` Production build | `pnpm build` (Turbopack) / `pnpm exec next build --webpack` | `pnpm build` failed in Turbopack child-process loopback (`connect EPERM 127.0.0.1:58364`); `pnpm exec next build --webpack` (`BypassSandbox: true`) exited `0` (compiled in `14.5s`, TypeScript clean, `80/80` static pages generated) |
| `C3` E2E (`T6`) | `e2e/money-statement.spec.ts` | `NOT RUN` in browser (`playwright/.auth` storage not present; `hasAuthStorage()` skips) |

## Skipped / Risks

- `e2e/money-statement.spec.ts` (`UI-1`, `UI-2`) and live light/dark browser visual check at 320px/desktop could not be executed here because `playwright/.auth` storage is absent.
- `pnpm build` (default Turbopack) hit `connect EPERM 127.0.0.1:58364` on child-process IPC in this environment; production build parity was verified with `pnpm exec next build --webpack` (`exit 0`).

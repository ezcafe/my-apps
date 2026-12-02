# 06 — Test Report: Minimal 2036 App UI Redesign

- **Result:** `success`
- **Test path:** `lite`
- **Smoke source:** `Build-verify`

## Unit Tests (`pnpm test`)
- **Command:** `pnpm test` (`node scripts/run-unit-tests.mjs`)
- **Default unit pool:** 1655 tests across 590 suites — **1628 passed**, **0 failed**, 27 skipped (pre-existing DB integration tests)
- **Module-mock pool:** 23 tests across 5 suites — **23 passed**, **0 failed**
- **New TDD unit suites added:**
  - `lib/theme-init-script.test.ts` (4 tests, 4 passed)
  - `lib/theme-chart-palette.test.ts` (4 tests, 4 passed)
  - `lib/money-nl-parser.test.ts` (5 tests, 5 passed)
  - `lib/money-stream-group.test.ts` (2 tests, 2 passed)
  - `lib/money-horizon-projection.test.ts` (4 tests, 4 passed)
  - `lib/money-2036-prefs.test.ts` (3 tests, 3 passed)

## Static Checks
- **`pnpm typecheck`:** Passed (exit code 0)
- **ESLint (touched files):** 0 new errors; 1 pre-existing `@next/next/no-html-link-for-pages` error at `components/money-workspace-settings.tsx:349` (untouched export `<a>` tag; full-repo `pnpm lint` has 8 pre-existing errors of this kind) and 7 warnings (`react-hooks/set-state-in-effect`, 1 unused `investmentPnlMinor` in `components/money-transaction-form.tsx`).

## E2E / Playwright (`test-lite`)
- **Command attempted:** `E2E_SKIP_WEBSERVER=1 E2E_STORAGE_STATE=e2e/.auth/user.json npx playwright test e2e/money.spec.ts --grep "home shows Spending heading"` (with `pnpm dev` started locally)
- **Status:** Blocked in sandbox — Chromium failed with `net::ERR_ACCESS_DENIED at http://localhost:3000/money` due to sandbox network isolation.
- **Note:** Planned 2036 E2E specs (`/money/new`, `/money`, `/money/insights`, `/settings`, `/money/settings`, light & dark modes, `2036` / `quiet` style presets) were not added/run because browser access to `localhost:3000` is blocked in this sandbox environment. Run `E2E_STORAGE_STATE=e2e/.auth/user.json pnpm test:e2e -- e2e/money.spec.ts` outside the sandbox to verify live browser rendering.

## Smoke Section
- **Smoke source:** `Build-verify`
- **Verified:**
  - `2036` (default) & `quiet` theme tokens (`app/globals.css`, `ThemeProvider`, `themeInitInlineScript`, `lib/theme-chart-palette.ts`, `ThemeSettings`).
  - `/money/new`: NL command bar (`MoneyNLInputBar`), token pills, tactile keypad, `Daily Safe-to-Spend` impact strip, `Confirm & Route` CTA, `"All fields"` disclosure, and `MoneyDashboardSkeleton` parity.
  - `/money`: Chronological stream (`MoneyTransactionStream`) with sticky date headers, daily net delta, inline expansion, mode toggles (`All`, `Needs Review`, `Recurring`), and `MoneyLedgerPageSkeleton` parity.
  - `/money/insights`: `@visx/*` `PredictiveHorizonChart` (`30D`, `1Y`, `Debt-Free Horizon`), 3 hairline insight cards (`Cash-Flow Guardrail`, `Debt Velocity`, `Portfolio Drift`), collapsed `"More breakdowns"` disclosure, and `MoneyAnalyticsPageSkeleton` parity.
  - `/settings` & `/money/settings`: Single-column `max-w-3xl` hairline sheet (`SettingsPageLayout`), instant jump-search, `Autonomous Rules & Preferences` (`localStorage`), `Connected Institutions` preview, compact Money sub-route links, and loading skeleton parity.

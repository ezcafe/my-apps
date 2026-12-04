# 06 — Test Report

- **Workflow:** `20261203-money-2036-ui-nl-match`
- **Result:** `success`
- **Test path:** `lite` (`test-lite`)

## Test-lite

- **Result:** `success`
- **Checks:**

| Check | Command | Outcome | Notes |
|---|---|---|---|
| Lint | `npm run lint` | Pass (0 errors, 54 pre-existing warnings) | Verified in `test-lite` |
| Typecheck | `npm run typecheck` | Pass (0 errors) | `tsc --noEmit` |
| Unit tests (default pool) | `npm test` | Pass (1671 passed, 0 failed, 27 skipped DB integration) | All unit suites green |
| Unit tests (module mocks) | `npm test` | Pass (24 passed, 0 failed) | All 5 module-mocked suites green |
| Targeted Playwright E2E | `npx playwright test e2e/money.spec.ts e2e/loans.spec.ts e2e/investments.spec.ts` | Exit 0 (16 skipped — no `E2E_STORAGE_STATE` auth session in local env) | `e2e/money.spec.ts`, `e2e/loans.spec.ts`, `e2e/investments.spec.ts` |
| Next.js production build | `npx next build --webpack` | Pass (exit 0) | Compiled in 17.5s; 78/78 static pages generated |

## Smoke

- **Smoke source:** `Build-verify`
- **Result:** `verify-pass`

### Verify Commands

| Check | Command | Outcome | Notes |
|---|---|---|---|
| Lint | `npm run lint` | Pass (0 errors, 54 pre-existing warnings) | Verified after all edits |
| Typecheck | `npm run typecheck` | Pass (0 errors) | `tsc --noEmit` |
| Unit tests (default pool) | `npm test` | Pass (1671 passed, 0 failed, 27 skipped DB integration) | Includes new `lib/money-nl-parser.test.ts` (11/11), `components/money-nl-input-bar.test.ts` (5/5), `components/money-transaction-form-nl.test.ts` (3/3), `components/money-insights-details.test.ts` (15/15), `components/analytics-dashboard-mom-wiring.test.ts` (1/1), `components/loans-insights-hero.test.ts` (2/2), `components/loans-insights-urgency-skeleton.test.ts` (4/4), `components/investment-insights-hero.test.ts` (2/2) |
| Unit tests (module mocks) | `npm test` | Pass (24 passed, 0 failed) | All 5 module-mocked suites green |

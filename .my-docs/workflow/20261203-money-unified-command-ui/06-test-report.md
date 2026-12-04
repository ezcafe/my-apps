# Test Report — Unified `/money` 2036 Command-Center UI

## Smoke

- **Smoke source:** `Build-verify`
- **Verify commands:**
  - `pnpm typecheck` — passed (0 errors)
  - `pnpm lint` — passed (0 errors; 54 pre-existing warnings in unrelated files)
  - `pnpm test` — passed (1687 passed, 0 failed, 27 skipped in main suite; 24 passed, 0 failed in module-mocks suite; includes 10 new tests in `lib/money-command-parser.test.ts` and 6 new tests in `components/money-command-center.test.ts`)
- **Result:** `verify-pass`

## Test-lite

- **Test path last run:** `lite`
- **Verify commands:**
  - `pnpm typecheck` — passed (0 errors)
  - `pnpm lint` — passed (0 errors; 54 pre-existing warnings in unrelated files)
  - `pnpm test` — passed (1687 passed, 0 failed, 27 skipped in main suite; 24 passed, 0 failed in module-mocks suite)
  - `npx next build --webpack` — passed (compiled in 16.8s; 78/78 static pages generated)
  - `E2E_STORAGE_STATE=e2e/.auth/user.json npx playwright test e2e/money.spec.ts` — attempted; skipped/blocked on expired auth storage state (`e2e/.auth/user.json` redirected to `/login`)
- **Result:** `success`

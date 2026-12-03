# Verification Log

## `test-lite` Verification (`2026-12-02T23:44Z` / `2026-12-03T06:44+07:00`)

### Environment

- **`DATABASE_URL`:** unset (expected skips per Q3 agreement, including RLS case in [lib/graphql/money-yoga.test.ts](../../../lib/graphql/money-yoga.test.ts))
- **`E2E_STORAGE_STATE`:** unset (expected skips for 40 auth-gated Playwright E2E tests across 7 specs per Q3 agreement)

### Commands & Results

| Check | Command | Exit | Counts / Notes |
|---|---|---|---|
| TypeScript | `pnpm typecheck` | `0` | `node ./node_modules/typescript/lib/tsc.js --noEmit` — 0 errors |
| ESLint | `pnpm lint` | `0` | `53 problems (0 errors, 53 warnings)` |
| Unit tests (default pool) | `pnpm test` (`node scripts/run-unit-tests.mjs`) | `0` | `1660` tests across `591` suites: `1633` passed, `0` failed, `27` skipped (`DATABASE_URL` unset) |
| Unit tests (runner mock pool) | `pnpm test` (`node scripts/run-unit-tests.mjs`) | `0` | `24` tests across `5` suites: `24` passed, `0` failed, `0` skipped |
| Module-mock tests | `pnpm test:module-mocks` | `0` | `23` tests across `4` suites: `23` passed, `0` failed, `0` skipped |
| Production build | `pnpm build` | `0` | `Next.js 16.4.6 (Turbopack)`, `78/78` static pages generated (after `rm -rf .next` to clear partial `.next` from initial sandboxed build error; `BypassSandbox: true` for `next/font/google`) |
| Playwright E2E | `pnpm test:e2e` | `1` | `144` tests: `102` passed, `40` skipped (`E2E_STORAGE_STATE` unset), `2` failed (`e2e/baby-care.spec.ts:1654`, `e2e/baby-home-option-b.spec.ts:2894` — pre-existing `ccd733a` `2036` settings-layout selector mismatch on `/baby/settings`; `BypassSandbox: true` required for `localhost:3000` dev server) |

---

## `Build-verify` Verification (`2026-12-03T06:18+07:00`)

## Environment

- **Date:** 2026-12-03T06:18+07:00
- **`DATABASE_URL`:** unset (expected skips for DB/RLS integration tests, including `lib/graphql/money-yoga.test.ts` RLS case)
- **`E2E_STORAGE_STATE`:** unset (expected skips for 40 auth-gated Playwright E2E test cases across 7 specs)

## Commands & Results

| Check | Command | Exit | Counts / Notes |
|---|---|---|---|
| TypeScript | `pnpm typecheck` | `0` | `node ./node_modules/typescript/lib/tsc.js --noEmit` — 0 errors |
| ESLint | `pnpm lint` | `0` | `53 problems (0 errors, 53 warnings)` after fixing 8 `@next/next/no-html-link-for-pages` errors across 5 settings components |
| Unit tests (default pool) | `pnpm test` (`node scripts/run-unit-tests.mjs`) | `0` | `1660` tests across `591` suites: `1633` passed, `0` failed, `27` skipped (`DATABASE_URL` unset) |
| Unit tests (runner mock pool) | `pnpm test` (`node scripts/run-unit-tests.mjs`) | `0` | `24` tests across `5` suites: `24` passed, `0` failed, `0` skipped |
| Module-mock tests | `pnpm test:module-mocks` | `0` | `23` tests across `4` suites: `23` passed, `0` failed, `0` skipped |
| Production build | `pnpm build` | `0` | `Next.js 16.4.6 (Turbopack)`, `78/78` static pages generated (`BypassSandbox: true` required for `next/font/google` network fetch) |
| Playwright E2E | `pnpm test:e2e` | `1` | `144` tests: `102` passed, `40` skipped (`E2E_STORAGE_STATE` unset), `2` failed (pre-existing `ccd733a` `2036` settings-layout selector mismatch on `/baby/settings` in `e2e/baby-care.spec.ts:1654` and `e2e/baby-home-option-b.spec.ts:2894`; `BypassSandbox: true` required to bind `localhost:3000` dev server) |

## Planned Test Cases Verification

| # | Case | File | Result |
|---|---|---|---|
| 1 | `loads web-push@4.0.0 ESM exports, exercises VAPID/request generation, and imports sendLoanDuePush cleanly` | [lib/loans-push-server.test.ts](../../../lib/loans-push-server.test.ts) | Pass (after TDD Red confirmed `import webpush from "web-push"` runtime failure) |
| 2 | `sendLoanDuePush returns zeros without fetching subscriptions when VAPID env vars are missing` | [lib/loans-push-server.test.ts](../../../lib/loans-push-server.test.ts) | Pass |
| 3 | `sendLoanDuePush configures VAPID and returns zeros when user has no subscriptions` | [lib/loans-push-server.test.ts](../../../lib/loans-push-server.test.ts) | Pass (TDD Red → Green) |
| 4 | `sendLoanDuePush formats JSON payload and tallies sent and failed counts` | [lib/loans-push-server.test.ts](../../../lib/loans-push-server.test.ts) | Pass (TDD Red → Green) |
| 5 | `handleMoneyGraphQL executes query through response-cache and armor pipeline` | [lib/graphql/money-yoga.test.ts](../../../lib/graphql/money-yoga.test.ts) | Pass |
| 6 | `GraphQL HTTP path: non-POST QUERY method → 405 Allow: POST` | [lib/api-http-transport.test.ts](../../../lib/api-http-transport.test.ts) | Pass |

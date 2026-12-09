# Test log

**Result:** success
**Test path last run:** lite
**Smoke source:** Build-verify
**Updated:** 2026-12-09
**Build result** verify-pass

## Build verification

- Both overview heading unit tests failed on the old action labels. A signed-in Chromium test at 320 px failed because Investments did not expose Add activity. Both failures were recorded before changing application code.
- TypeScript and the diff whitespace check passed. The full unit suite passed 1,792 default tests and 25 module mock tests, with 32 skips. The focused heading, Insights hero, and urgency skeleton tests passed on the final changes.
- Focused ESLint reported zero errors and two existing React hook warnings in Investments Insights and the installment table.
- The Chromium fixtures use the existing local signed-in workspace and read-only responses. The browser checks cover both overview and both Insights pages, including actual theme, statement hierarchy, teal text actions, width, overview filter behavior, installment paging, and the Paid filter. An intercepted first Investments summary verifies that the live and loading elements occupy the same height.
- App Router fallback structure was checked against the matching live layouts in source. The browser delay checks cover the Investments client summary and the installment client request. The fixture run does not verify live writes or CSV commits.
- Final Chromium fixture matrix passed all four combinations of light and dark at 320 px and 1280 px. Reviewed money amounts, visible text actions, list dividers, and the schedule on captured browser frames.

## Independent test-lite

- `pnpm typecheck` and `git diff --check` passed. `pnpm test` passed 1,793 default tests and 25 module mock tests, with 32 skips.
- The warm serial Chromium run passed all five tests. It verified the authenticated Investments route fallback and read-only fixtures for both themes at 320 px and 1280 px, covering both overviews, both Insights pages, and the loan detail schedule.
- The first run passed four of five tests. The 320 px light case rendered an empty Loans Insights summary during the cold compile. The dev log showed a 25.2-second compile with no `LoansInsightsAtf` GraphQL POST reaching the server. The fixture relies on a browser clock fixed ahead of server time to trigger a client refetch, so a late server seed can leave the fixture unused. The warm rerun passed that case in 18.2 seconds. [Playwright clock](https://playwright.dev/docs/clock)
- The Chromium checks use read-only fixture data. Live payments, investment activity writes, and CSV commits remain unverified.

## Broader redesign verification

- Verified the working-tree follow-up on top of `c7b3eca`. TypeScript, the full unit suite, and `git diff --check` passed.
- The isolated Kiri stack was healthy on port 3000. All 13 Chromium tests passed, covering overviews, Insights, loan schedules, entry forms, instruments, settings, and import steps in light and dark at 320 px and 1280 px. The run also checked the streamed Investments loading state.
- The two Compose database scripts are still absent from the checkout. The running stack uses temporary copies. The browser run covered read-only flows and form interactions. Live saves and CSV commits remain unverified.

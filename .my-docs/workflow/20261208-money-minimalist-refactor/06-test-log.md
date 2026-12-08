# Test log

**Result:** success
**Test path last run:** full
**Smoke source:** Smoke-Task
**Updated:** 2026-12-09

## Smoke

- **Result:** smoke-pass
- Independent authenticated Chromium run passed the Money fixture spec in 3.5 seconds. It exercised the populated 320-pixel statement, keyboard access to the month picker, and the scoped Transactions destination. The spec uses intercepted responses. [Playwright API mocking](https://playwright.dev/docs/mock)

### Build checks

- TypeScript and the diff whitespace check passed.
- The default unit pool passed 1,786 tests with 32 skipped. The separate module-mock pool passed 25 in the prior repository run.
- Focused lint reported zero errors and two existing React compiler warnings.
- The authenticated Playwright statement check passed at 320 CSS pixels against fixture data. It covered the populated statement, keyboard month disclosure, and navigation into the selected period and account scope.

## Suite / e2e

- TypeScript and the diff whitespace check passed. The default unit suite passed 1,787 tests with 32 skipped and zero failures. All 25 module-mock tests passed.
- An authenticated Chromium fixture run passed all four combinations of light and dark themes at 320 and 1,280 CSS pixels. Each run checked for horizontal overflow on the populated statement, opened the month control by keyboard, followed View all into the selected scope, and returned from standalone transaction detail with month, scope, account and kind intact.
- The local database was unavailable. The browser run used intercepted responses for read-only checks. Live transaction writes, import commits, and delayed-loading visual checks across every Money route remain unverified.

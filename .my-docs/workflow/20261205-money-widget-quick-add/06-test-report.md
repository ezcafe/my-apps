# Money quick add test report

- **Result:** success
- **Test path:** lite
- **Updated:** 2026-12-05T09:29:34Z

## Results

| Check | Result |
|---|---|
| Default unit suites | 1,709 passed, 27 skipped, zero failures. |
| Module mock suites | 24 passed, zero failures. |
| Browser component fixtures | 15 general checks and 9 scoped checks passed in Chromium. The fixtures used real application components and test data. |
| TypeScript and whitespace | `pnpm typecheck` and `git diff --check` passed. |
| Authenticated Money Playwright specs | All 14 were discovered and skipped by the auth guard. The saved local session cookie has expired. |

The browser checks covered both quick-add submit actions, one command input, grouped account and category pickers, VND and USD keypad behavior, duplicate submission, retry, and saving the selected record. They also covered Full edit within the originating row, cancel, Back and Forward in the dedicated Transactions widget, and layout in both light and dark themes. The live route checks, including legacy redirects and authenticated writes, remain unverified. [Playwright authentication](https://playwright.dev/docs/auth)

The unit suites used `node --import tsx --import ./scripts/test-env.mjs --test` with the repository runner's file groups, plus `--experimental-test-module-mocks` for the separate mock group. Local evidence is in `/tmp/money-test-lite-unit.log`, `/tmp/money-test-lite-mocks.log`, `/tmp/money-test-lite-browser.log`, and `/tmp/money-test-lite-browser-scoped.log`.

## Verify before commit

The final working tree passed 1,711 unit tests and 24 module-mock tests, with 27 unit tests skipped. TypeScript and whitespace checks passed. The follow-up browser fixture passed in light and dark modes and covered successful, failed, and partial deletes. Authenticated route tests still need a valid session.

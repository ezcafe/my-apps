# Test log

**Result:** success  
**Test path last run:** lite  
**Smoke source:** Build-verify  

## Smoke

- Replayed the original SQL read-only. PostgreSQL rejected `Asia/Saigon` with `22023`. The same SQL succeeded with `Asia/Ho_Chi_Minh`.
- Confirmed the red focused regressions for nested category grouping, timezone mapping, and frequent chip order. Confirmed the old budget scope menu did not render selectable chips.
- TypeScript passed. The selected Money unit suites passed 109 tests. `git diff --check` passed.
- Authenticated Playwright passed five cases for the dashboard and settings chips, inline search keyboard focus, the Categories widget, and the reported December Distribution and Insights requests.
- Scoped ESLint reported no errors. Existing Money form and workspace warnings remain.

## Suite / e2e

- Typecheck and `git diff --check` passed. All 92 independently selected unit tests passed.
- The full authenticated browser attempt passed ten cases, including all nine light and dark route checks. It stalled before completing the CSV import case and was stopped. The standalone CSV import case passed, including preview, review, failed commit, and retry.
- The focused authenticated browser run passed five cases. These covered chip styling across pages, the budget scope chips, the December Distribution and Insights responses, frequent chips and inline search with keyboard focus, and Categories widget grouping.
- Two existing browser cases failed twice. The Reports command click left the URL at `/money` (`e2e/money.spec.ts:175`). The Bills Filters & actions click left the disclosure collapsed, so Search transactions never appeared (`e2e/money.spec.ts:341`).
- An authenticated browser probe reproduced both ignored first clicks on fresh navigation. After page activity settled and the clicks were repeated, Reports opened with Projected Horizon visible and the Bills disclosure expanded with Search transactions visible. This points to interaction timing before the page is ready.


## Independent rerun after the browser timing fix

- TypeScript and the Git diff check passed. All 100 focused unit tests passed.
- All 17 selected authenticated Chromium cases passed against a fresh local Next.js server. This covered nine light and dark route layouts, cross-page picker styling, budget scope chips, December Distribution and Insights responses, frequent chips and inline search with keyboard focus, Categories widget grouping, CSV preview and commit retry, Reports navigation with reload and Back, and ledger preset filters in both themes.
- The first rerun attempt could not connect to the stopped development server. The fresh server resolved the connection issue. The complete 35-case Money selection was outside this targeted rerun.

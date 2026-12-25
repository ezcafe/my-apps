# Money test report

**Result:** success  
**Test path:** lite

| Check | Result |
| --- | --- |
| Final targeted suite | 74 passed, zero failures, one existing database-transaction test skipped. Covered dashboard widgets and filters, URL and header handling, category parent ordering, the real Yoga summary cache, settings and loader layout, and import helpers. |
| Typecheck and lint | Build typecheck and lint passed. Targeted lint and typecheck passed again after the settings loading fix. |
| Authenticated Playwright | 17 passed in Chromium with the refreshed local session. See the final rerun below for live and mocked coverage. |

## First authenticated run

The refreshed Pocket ID session worked. Chromium ran 15 focused tests: 9 passed and 6 failed.

| Check | Result |
| --- | --- |
| Accounts, Categories, Merchants, Tags, Budgets, Rules, Recurrence, CSV import, ZIP import | All nine route layout checks passed with the 2036 preset in light and dark. |
| Summary totals | Expense creation changed Expenses and Net without a reload and left Income unchanged. The test stopped in the full editor because it had to open the Amount chip before filling the input. Edits and income creation still needed verification. |
| Widget navigation | First Accounts button click did not change the URL. It ran immediately after DOM content loaded. Check again once the browser has attached the widget's event handlers. |
| Category grouping and filter arrow | The page showed the real workspace categories already grouped beneath Necessities. The test expected different browser-mocked categories, but the chart lookup came from the server-hydrated query cache. The test stopped before checking the arrow. |
| CSV import | GraphQL rejected the live parse request because the MoneyParseCsvResult return type requires a field selection. The wizard stayed on Upload. |
| ZIP import and merchant editing | The ZIP Preview button stayed disabled after file selection. The merchant form performed a native GET on submit. Both are consistent with the tests interacting before React attached event handlers. |

The local database was reachable and had the workspace membership table. This run created one local expense during the summary check.

## Final authenticated run

**17 passed** in Chromium with a local Pocket ID session and local Money workspace.

| Coverage | Evidence |
| --- | --- |
| Summary tiles | Real local transaction creation and edit refreshed Expenses, Net, and Income without reloading. |
| Widget navigation | Accounts and Categories opened their expected URLs and returned to Transactions. Reload, browser history, and command entry were exercised. |
| Categories and filters | Checked real category sibling grouping, search, and the disclosure arrow. |
| Settings and import layout | All seven settings pages and both import pages passed under the 2036 preset in light and dark. Settings hub navigation and the import entry passed. |
| Settings and import actions | Merchant add and edit ran against mocked GraphQL requests. CSV parsing and review used the live app, with commit error, retry, and success covered by mocked responses. ZIP preview error, retry, and confirmation used mocked responses. |

The CSV parse operation now selects its required GraphQL fields. Its focused schema regression, typecheck, scoped lint, and diff check passed during the fix stage.

## Follow-up category and visual checks

Parent-name search failed in Chromium before the fix because matching used only the child name. The follow-up test passed after matching the displayed category path. It also checked the Expense filter and selecting a parent. Compact currency tests cover lowercase k, m, and b in USD and VND.

All 78 focused tests and all 17 authenticated Chromium tests passed. The nine route tests now check the computed surface, border, radius, and padding in both 2036 theme modes. Typecheck, scoped lint, and diff checks passed.

## Component parity follow-up

Shared the Money widget section, list, row, and picker styling with the settings and import controls. Verified all nine routes in light and dark. Chromium compared computed picker and field styles between the dashboard, Categories, and Budgets. The CSV check also verified rendered table header typography and padding. All 18 browser cases passed across the suite and the targeted rerun. Typecheck, scoped lint, and all 87 focused unit tests passed.

# TDD tasks

Reproduce each reported issue, then add and run the failing unit or focused integration test and the browser regression before changing its production code. Keep the regression tests. Use the current Playwright Money setup and a disposable or seeded workspace for writes.

| Case | Failing test name | Where to work | Done evidence |
| --- | --- | --- | --- |
| Summary freshness | `reads fresh summary totals after transaction create and update` | Yoga cache configuration, focused integration tests, Money browser tests | An identical summary query after each write gets fresh totals. Browser tiles update after add and edit without reload. An expense changes Expenses and Net, and income changes Income and Net. The selected workspace and period still apply. |
| Widget URLs | `opens Transactions from Accounts and Categories and restores the widget through history` | Money view parser, dashboard command center, parser tests, Money browser tests | Parser accepts both new values, both exact URLs work on click and reload, and either widget opens Transactions on click. Back and Forward restore the widget. Existing command input, quick add, and transaction edit links work. |
| Category order | `keeps siblings together within each category type` | Dashboard category widget and focused grouping tests, Money browser tests | Interleaved expense groups render together. Income stays separate and searching for a child keeps it visible when its parent is filtered out. |
| Filter arrow | `shows a disclosure arrow that follows Filters & actions state` | Shared disclosure button and its existing dashboard callers, focused rendering and Money browser tests | Arrow appears when open and closed, count fits, and the button continues to toggle filters from all three widgets. Update its placeholder shape if present. |
| 2036 pages | `uses the Money 2036 layout on all settings and import pages and keeps their workflows usable` | Seven settings sections and shared page layout, two import wizards, corresponding loading views, Money browser tests | Named routes share dashboard treatments in light and dark. Confirm settings add/edit and existing actions where applicable. Exercise preview, error feedback, confirmation, and successful completion in each import wizard with test data. Loading views match the live order, spacing, and radii. |

Run focused tests while implementing. Run repository typecheck, lint, unit tests, and Money browser tests at verification. Record any environment blocker and report which functional or visual checks it prevented.

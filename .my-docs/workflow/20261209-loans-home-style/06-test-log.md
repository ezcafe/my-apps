# Test log

**Result:** success  
**Test path last run:** lite  
**Smoke source:** Build-verify

## Smoke

- **Red** — The focused layout test failed because the old dashboard and skeleton did not share the table. Playwright at 320px in light mode failed because the old loan list had no column headers.
- **Green** — Playwright passed all four Finance home statement cases across 320px and 1280px in light and dark. The cases check metric typography and color, the six column headings and row values, picker options and focus, the loan link, and scroll containment.
- **Static checks** — All 29 focused unit tests passed. TypeScript, lint for touched files, and `git diff --check` passed.

## Suite / e2e

- **Browser** — All four Finance home statement cases passed at 320px and 1280px in light and dark mode. The authenticated Loans home smoke test passed.
- **Focused tests** — All 42 tests passed across Loans home layout, Loans Insights, and Money statement and command center coverage.
- **Full unit suite** — 1,796 passed, 32 skipped, and zero failed. All 25 separate module-mock tests passed.
- **Static checks** — TypeScript, lint for all eight touched source and test files, and the Git whitespace check passed.
- **Supplemental coverage** — Four Insights and loan schedule cases stopped at the More insights toggle before reaching the schedule. The same failure reproduced at 320px in light mode with the original Loans Insights summary component.

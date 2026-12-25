# Tasks

## Planned tests

| Case | Failing test name | Covers |
|------|-------------------|--------|
| Detail on a seeded active loan | Loan detail follows the Loans home statement pattern | Page region order, compact next-payment row with existing action, schedule filter, chart presence |
| Loading layout | loan detail loading follows the statement page order | Shared fallback region order and the same layout recipe for live and loading views |

Start with one existing authenticated Playwright fixture or a deterministic detail/schedule response in an authenticated context. Prefer meaningful role and order assertions. Add a focused layout or skeleton test using the existing test runner and patterns such as `components/loans-insights-urgency-skeleton.test.ts`. Run targeted tests before production edits and record the intended failure. Then run payment and pagination regression coverage and check narrow and wide layouts in light and dark. Keep test edits in new focused specs or untouched related specs so adjacent statement test changes stay intact.

## Build boundaries

- Change detail presentation, stats, schedule heading/row shape as needed, and matching skeletons. Keep payment, mutation, query, chart, and management behavior wired to the same handlers.
- Reuse the detail skeleton in all existing entry points. Make layout sharing local to detail where needed to keep parity; keep shared home code changes narrowly justified.
- Run the focused tests, typecheck or equivalent workflow verify, and check for whitespace issues.

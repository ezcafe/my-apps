Result: clean

# 04a — TDD Plan Review

- **Workflow:** `20261203-money-2036-ui-nl-match`
- **Reviewed:** [04-tasks.md](./04-tasks.md) against [03-design.md](./03-design.md)

---

## Summary

All planned tests in [04-tasks.md](./04-tasks.md) now cover every required behavior from [03-design.md](./03-design.md), including the previously missing `MoneyTransactionForm` auto-clear/manual-override tests and `suggestMatchesByName` ranking cases.

---

## Coverage Verified

- **Task 1 (`lib/money-nl-parser.test.ts`):**
  - Vietnamese diacritic folding (`"an uong 50k"` → `"Ăn uống"`, `"tien luong 20m"` → `"Tiền lương"`).
  - Word-boundary safety (`"paid by card $10"` does not match `"Car"`).
  - Prefix ≥ 3 chars (`"groc 40"` → `"Groceries"`) and acronym ≥ 2 chars (`"vcb 500k"` → `"Vietcombank"`).
  - Transfer source + destination (`accountId` + `toAccountId`) with single-account `"Transfer 1.5m to Checking"` backwards compatibility.
  - Category-driven `income` kind inference without an `INCOME_RE` keyword.
  - `suggestMatchesByName` ranking for partial-input chip candidates.
- **Task 2 (`components/money-nl-input-bar.test.ts` & `components/money-transaction-form-nl.test.ts`):**
  - `EMPTY_PARSED` fixture updated for `toAccountId`/`toAccountName`.
  - Inline Account/Category suggestion chips rendering and click callbacks (`onSelectCategory` / `onSelectAccount`).
  - Auto-matched `categoryId`/`accountId`/`toAccountId` clearing on NL text edit/clear while preserving manual user selections.
- **Tasks 3–6 (UI & Skeletons):**
  - Existing contract suites (`components/money-insights-details.test.ts`, `components/loans-insights-hero.test.ts`, `components/loans-insights-urgency-skeleton.test.ts`, `components/investment-insights-hero.test.ts`, `components/analytics-dashboard-mom-wiring.test.ts`).
  - `npm run lint`, `npx tsc --noEmit`, unit test suite, and light & dark mode visual verification across `/money/insights`, `/money/new`, `/money/import/all`, `/loans`, `/loans/insights`, `/investments`, and `/investments/insights`.

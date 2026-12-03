# TDD Plan Review

Result: clean

## Coverage vs `03-design.md`

- **Date formatting helper (`lib/money-date-calendar.ts`)**: `components/money-nl-input-bar.test.ts` covers `formatDateDDMMYYYY("2026-12-03") === "03/12/2026"` (plus fallback behavior for non-`YYYY-MM-DD` strings).
- **Pill labels & interactive Date button (`components/money-nl-input-bar.tsx`)**: `components/money-nl-input-bar.test.ts` verifies that Category, Account, and Date pills omit `"Category:"`, `"Account:"`, and `"Date:"` prefixes and that all 4 picker pills expose `aria-expanded`.
- **Mutually-exclusive inline pickers (`components/money-nl-input-bar.tsx`)**: `components/money-nl-input-bar.test.ts` covers `activePanel: "keypad" | "category" | "account" | "date" | null` state transitions and picker groups (`Category picker`, `Account picker`, `Date picker`).
- **`MoneyDetailsToggle` placement (`components/money-transaction-form.tsx`)**: `components/money-transaction-form-details.test.ts` updates the existing assertion to verify `useMoneyDetailsHeaderActions` is removed and `<MoneyDetailsToggle` is rendered next to the `Save transaction` submit button.
- **Regression & typecheck**: `components/money-details-disclosure.test.ts` and `npx tsc --noEmit` remain in the planned verification list.

## Verdict

All design requirements in `03-design.md` have corresponding planned test assertions in `04-tasks.md`. Ready for `gate-b`.

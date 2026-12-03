# Analysis: `/money/new` Inline Pickers, Pill Labels & "Show more information" Placement

## Existing Flow & Files

1. **`components/money-nl-input-bar.tsx` (`MoneyNLInputBar`)**:
   - Currently manages `const [keypadOpen, setKeypadOpen] = useState(false);`.
   - Renders 5 pills in a `flex-wrap` row:
     - `kind` button (`cycleKind`)
     - `Amount` button (toggles `keypadOpen`)
     - `Category` button (`onClick={onToggleAllFields}`, label `<span className="text-muted">Category:</span><span>{categoryLabel || "Auto"}</span>`)
     - `Account` button (`onClick={onToggleAllFields}`, label `<span className="text-muted">Account:</span><span>{accountLabel || "Default"}</span>`)
     - `Date` non-interactive `<span>` (`<span className="text-muted">Date:</span><span>{dateLabel}</span>`)
   - Below the pill row, renders the Tactile numeric keypad (`role="group" aria-label="Tactile numeric keypad"`) when `keypadOpen` is true.
   - Props currently only pass `categoryLabel`, `accountLabel`, `dateLabel` (no selection callbacks or item lists for Category, Account, or Date).

2. **`components/money-transaction-form.tsx` (`MoneyTransactionForm`)**:
   - Calls `useMoneyDetailsHeaderActions(showDetails, setShowDetails);` at line 380, which registers `<MoneyDetailsToggle>` into the page header.
   - Passes `categoryLabel`, `accountLabel`, `dateLabel={splitDateTimeLocal(occurredAt).date}` into `<MoneyNLInputBar />`.
   - When `allFieldsOpen` is true, renders the full form fields and ends with the bottom action row containing `<Button type="submit" size="sm" ...>{submitLabel}</Button>` (`"Save transaction"` in transaction mode).

3. **`lib/money-date-calendar.ts`**:
   - Exports `toLocalDateString`, `parseLocalDateString`, `addCalendarMonths`, `calendarMonthCells`, and `CALENDAR_WEEKDAY_LABELS` — reusable pure helpers for a compact 2036 month-grid calendar without duplicating calendar math.

4. **Affected Tests**:
   - `components/money-transaction-form-details.test.ts` currently asserts `useMoneyDetailsHeaderActions` is present and `<MoneyDetailsToggle` is absent in `components/money-transaction-form.tsx`. This test must be updated to assert `<MoneyDetailsToggle` is rendered in the form's bottom action row next to `Save transaction` and `useMoneyDetailsHeaderActions` is removed from `MoneyTransactionForm`.
   - `components/money-details-disclosure.test.ts` tests `MoneyDetailsToggle` a11y and `analytics-dashboard.tsx` / `money-insights-details.test.ts` — unaffected.
   - `e2e/money.spec.ts` clicks `page.getByRole("button", { name: "Save transaction" })` — unaffected as long as `Save transaction` remains a button with that accessible name.

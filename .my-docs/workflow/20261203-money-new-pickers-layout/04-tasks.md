# Tasks: `/money/new` Inline Pickers, Pill Labels & "Show more information" Placement

## Implementation Tasks

1. **`lib/money-date-calendar.ts`**:
   - Add and export `formatDateDDMMYYYY(isoDate: string): string`.
2. **`components/money-nl-input-bar.tsx`**:
   - Replace `keypadOpen` with `activePanel: "keypad" | "category" | "account" | "date" | null`.
   - Update Category, Account, and Date pill labels to drop `"Category:"`, `"Account:"`, and `"Date:"` prefixes, format Date as `DD/MM/YYYY`, and make Date an interactive `<button type="button">`.
   - Add `categories`, `selectedCategoryId`, `onSelectCategory`, `accounts`, `selectedAccountId`, `onSelectAccount`, `dateValue`, `onChangeDate` props.
   - Render 2036 minimal hairline/pill Category, Account, and Date picker panels in the mutually-exclusive slot below the pills.
3. **`components/money-transaction-form.tsx`**:
   - Remove `useMoneyDetailsHeaderActions(showDetails, setShowDetails)`.
   - Wire Category, Account, and Date props into `<MoneyNLInputBar />`.
   - Render `<MoneyDetailsToggle showDetails={showDetails} onToggle={() => setShowDetails((v) => !v)} />` next to the `Save transaction` button in the bottom action row.
4. **Tests**:
   - Update `components/money-transaction-form-details.test.ts` to assert `<MoneyDetailsToggle` is next to `Save transaction` and `useMoneyDetailsHeaderActions` is not called in `MoneyTransactionForm`.
   - Add unit tests in `components/money-nl-input-bar.test.ts` covering:
     - `formatDateDDMMYYYY("2026-12-03") === "03/12/2026"`
     - Pill labels omit `"Category:"`, `"Account:"`, and `"Date:"` prefixes
     - Mutually-exclusive `activePanel` state (`"keypad" | "category" | "account" | "date" | null`) and `aria-expanded` attributes on all 4 picker pills.

## Planned Tests

- `node --test components/money-nl-input-bar.test.ts`
- `node --test components/money-transaction-form-details.test.ts`
- `node --test components/money-details-disclosure.test.ts`
- `npx tsc --noEmit`

## Skeleton Parity Check

- `components/money-dashboard-skeleton.tsx` (`MoneyDashboardSkeleton`) renders the collapsed `MoneyNLInputBar` placeholder: input line, 5 pills (`flex-wrap items-center gap-2`), Safe-to-Spend row, and bottom action buttons.
- Because all 4 inline panels (`keypad`, `category`, `account`, `date`) start closed (`null`) and `allFieldsOpen` starts `false` in transaction mode, the collapsed skeleton layout, element order, and radii remain in parity with the live UI (zero CLS).

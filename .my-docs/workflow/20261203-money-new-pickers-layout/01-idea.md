# Idea: `/money/new` Inline Pickers, Pill Labels & "Show more information" Placement

Result: confirmed
Has UI (tentative): yes

## Summary & Scope

Update the `/money/new` transaction form (`components/money-nl-input-bar.tsx` and `components/money-transaction-form.tsx`) so the Category, Account, and Date pills open inline pickers in the same toggleable slot as the Tactile numeric keypad, rename the three pills to drop prefixes and format the date as `DD/MM/YYYY`, and move `"Show more information"` next to the `Save transaction` button.

### Planned Changes

1. **Pill labels in `MoneyNLInputBar`** (`components/money-nl-input-bar.tsx`):
   - Category pill: `categoryLabel || "Auto"` (drops `"Category:"` prefix).
   - Account pill: `accountLabel || "Default"` (drops `"Account:"` prefix).
   - Date pill: format `YYYY-MM-DD` as `DD/MM/YYYY` (e.g., `2026-12-03` -> `03/12/2026`, drops `"Date:"` prefix) and make it an interactive `<button type="button">` like the other pills.
2. **Unified inline picker slot in `MoneyNLInputBar`**:
   - Replace `keypadOpen: boolean` with a single active panel state (`"keypad" | "category" | "account" | "date" | null`) in the exact same position below the pill row.
   - Clicking Amount, Category, Account, or Date toggles its panel open/closed (and switches cleanly if another panel is open).
   - Wire Category, Account, and Date selection callbacks from `MoneyTransactionForm` into `MoneyNLInputBar` (reusing `MoneyCategoryField`, `MoneyUsageQuickPick`, and `MoneyDateQuickPick` or their compact picker controls).
3. **Move `"Show more information"` (`MoneyDetailsToggle`)** (`components/money-transaction-form.tsx`):
   - Remove `useMoneyDetailsHeaderActions(showDetails, setShowDetails)` so `"Show more information"` is no longer rendered in the page header.
   - Render `<MoneyDetailsToggle showDetails={showDetails} onToggle={() => setShowDetails((v) => !v)} />` next to the `Save transaction` button in the form's bottom action row.

## Open Question for User

Before we lock the design and start building (or reply **"just start"** to proceed with the recommended defaults):

- **Inline pickers & "Show more information" placement:** Should the inline Category, Account, and Date panels reuse the existing `MoneyCategoryField`, `MoneyUsageQuickPick`, and `MoneyDateQuickPick` controls in that single mutually-exclusive slot below the pills, and should `"Show more information"` live *only* next to the `Save transaction` button (inside the expanded `All fields` section, removed from the page header)?

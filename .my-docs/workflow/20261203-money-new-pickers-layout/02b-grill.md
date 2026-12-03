# Grill: `/money/new` Inline Pickers, Pill Labels & "Show more information" Placement

Result: frontier-empty

## Settled Decisions

1. **Inline picker slot & styling**: User confirmed `"Option 1 + Use new controls to match with 2036 styles"` — reuse the single mutually-exclusive slot below the pills in `MoneyNLInputBar` (same slot as the Tactile numeric keypad) and build new compact 2036 minimal hairline/pill picker controls for Category, Account, and Date.
2. **Pill labels**:
   - Category pill: `"Auto"` when unset, or `"<Name>"` when selected (no `"Category:"` prefix).
   - Account pill: `"Default"` when unset, or `"<Name>"` when selected (no `"Account:"` prefix).
   - Date pill: `DD/MM/YYYY` format (e.g. `03/12/2026`, no `"Date:"` prefix), interactive button toggling the Date picker.
3. **`"Show more information"` placement**: Remove `useMoneyDetailsHeaderActions` from `MoneyTransactionForm` and render `<MoneyDetailsToggle>` next to the `Save transaction` button in the bottom action row.

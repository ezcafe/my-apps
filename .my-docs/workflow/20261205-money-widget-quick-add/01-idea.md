# Money widgets and Quick add

**Result:** done

**Size:** Project with a written design. **Has UI (tentative):** yes.

## What should work

- **Widget layout.** Match the space between widget sections to the gap between Projected Horizon and Spend by category in Reports. Make section headers easy to distinguish from their bodies. Give all widgets the same Filters & actions button and make widget changes feel smoother. Center the label in the Transactions widget Select button and use the Money 2036 button style.
- **Quick add.** Typing a transaction should keep one natural-language input visible and focused. With Cash available, `100k lunch cash` should save a single VND 100,000 transaction whether the user presses Enter or clicks Confirm & Route. Keep **All fields** and **Hide fields** to toggle the extra fields. Show Type, Amount, Account, Category, and Date only in the main controls. On the VND keypad, replace the period with `000` and the old `000` key with `000.000`. Keep the current keypad for other currencies. Use selectable chips for each Category picker item, grouped by Expense or Income, and for each Account picker item, grouped by account type.
- **One Money home.** Use `/money` for Reports, Settings, and Quick add. Remove the standalone `/money/insights`, `/money/new`, and `/money/settings` screens. **Full edit** opens **Quick add transaction** inside the expanded transaction item and saves changes to that record. Forward the old `/money/transactions/<transaction-id>` address to Transactions with the same item expanded and its editor open.

## Scope and constraints

- Limit page removal to those four screens. Keep access to nested settings, import, and the other Money flows. Check where existing creation links pass along an investment or loan so they still open the right form.
- Use shared design tokens and primitives. Keep loading placeholders aligned with the live view and check light and dark mode. Reproduce the submit bug, then add failing logic and end-to-end tests before fixing it.
- Reuse the existing workspace and transaction data rules for add and edit.

## References

- Reports uses `gap-6` between top-level sections. [Money Reports widget](../../../components/money-command-reports-widget.tsx)
- Quick add already mounts in the Money command center. Full edit currently links to a separate route. [Money command center](../../../components/money-command-center.tsx), [Money transaction stream](../../../components/money-transaction-stream.tsx)
- React documents a form submit handler and an explicit submit button. The installed Next.js redirect guide covers forwarding an old address. [React input reference](https://react.dev/reference/react-dom/components/input), [Next.js redirect guide](../../../node_modules/next/dist/docs/01-app/03-api-reference/04-functions/redirect.md)

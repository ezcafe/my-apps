# Analysis

**Result:** done

## Scope

- Inventory Money routes and shared forms for native selects, single pickers, and multi-select fields. Date, amount, and text entry remain their own input types.
- Group the widget by transaction kind and parent. Preserve group order under filters, retain children when their parent does not match, and verify existing grouping with a failing case before changing it.
- Preserve single and multiple selection, empty choices, disabled options, and edit defaults. Use existing counts from the scoped workspace where available and preserve stable order for static choices and ties. Keep selected values visible when the list is collapsed.
- For long lists, render frequently used chips and current selections first. Place a labeled inline search field beneath them and render matching options as chips beneath the field. Short fixed lists fit inline without a search field. Use semantic tokens, CSS-only feedback, keyboard selection and selected state, and matching loading skeletons. [Material 3 chips](https://developer.android.com/develop/ui/compose/components/chip).

## Analytics

The dev log names the monthly query, which uses a bound timezone within a positional SQL group and order expression. The log omits the original database error, and the direct read-only check was blocked by the sandbox. Confirm the underlying PostgreSQL error with a permitted database fixture before changing SQL. The logged dates are valid ISO timestamps; the report shape and month boundaries should stay stable.

## Risks

- Usage order could hide a selected low-frequency choice or change focus during input.
- Wrapped chips may change loading layout in narrow containers.
- A SQL rewrite could alter timezone grouping, excluded transactions, or uncategorized rows.


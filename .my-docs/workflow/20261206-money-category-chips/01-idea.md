# Idea / framing

## Intent

Make the category list easy to scan, restore analytics distribution, and give choices across Money a consistent chip UI.

## Goals

- **Categories widget.** Show Income, then Expense. Within each type, keep a parent and its children together. For example, show Income → Pay → Salary, Bonus and Expense → Food → Groceries, Dining. The current working tree already splits by type and sorts direct families. Check what still fails with real data, filters, and deeper hierarchies if those are supported.
- **Distribution.** Reproduce the December 2026 date-range failure at the GraphQL entry point, trace the server exception, and cover the fix with a focused test and a browser test.
- **Money pickers.** Inventory the routes and shared forms. Reuse the existing Money option chips and retain each field's selection, labels, and keyboard behavior. For example, a category selection would show a selected Groceries chip alongside other available category chips.

## Non-goals

- Keep the work within Money-owned controls and the distribution query.
- Treat ordinary text, amount, and date entry as field inputs.

## Anti-goals

- Dropped options, lost default values, or a wall of choices that is hard to scan.
- Empty analytics that hide a failed request.

## Constraints

- Follow the [Material 3 chip reference](https://m3.material.io/components/chips/overview) for how chips work. Use the repository’s 2036 colors, spacing, radii, and focus styles in light and dark modes. Preserve in-progress Money changes.
- Mirror changed control layouts in the relevant loading skeletons.
- Keep keyboard operation and selected-state announcements for chip controls. [W3C button pattern](https://www.w3.org/WAI/ARIA/apg/patterns/button/), [W3C listbox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/).

## Has UI (tentative)

Yes. The reported analytics error also crosses the API boundary. The database impact is unknown until the underlying error is reproduced.

## Shared understanding

- [x] User confirmed the direction with a correction. Use inline chips and show the most frequently used choices first. Put a search box below the frequent chips for long lists, with matching choices shown as chips below it.

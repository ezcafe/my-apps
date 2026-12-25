# Money widget fixes and 2036 styling

- **Result** `done`
- **Has UI (tentative)** `yes`

## Intent

Keep the Money dashboard current after a transaction save. Make widget selection predictable and extend the existing 2036 style to the named settings and import pages.

## Goals

- **Summary tiles** refresh Expenses, Net, and Income after a successful transaction add or edit without a manual reload.
- **Widget navigation** opens Accounts at `/money?view=accounts` and Categories at `/money?view=categories`. Selecting Transactions from either opens the transaction widget. Direct links and browser history should agree with the visible widget.
- **Category order** groups categories by type and keeps categories with the same parent together within each type. Expense children of the same parent should appear together.
- **Filters & actions** shows a visible chevron that reflects whether the controls are open.
- **2036 pages** apply the current Money visual style to `/money/settings/accounts`, `/money/settings/categories`, `/money/settings/merchants`, `/money/settings/tags`, `/money/settings/budgets`, `/money/settings/rules`, `/money/settings/recurrence`, `/money/import`, and `/money/import/all`. Exercise their current workflows after the styling changes.

## Scope and constraints

Use the 2036 preset and Money dashboard as the visual reference. Keep the existing settings and import workflows as the basis for the styling work. Follow the repo design guide for tokens, primitives, and matching loading states. Check light and dark modes. Reproduce the widget bugs and add failing regression tests before fixing them.

Next.js documents how query parameters and browser history stay in sync during client navigation. [Next.js Linking and Navigating](https://nextjs.org/docs/app/getting-started/linking-and-navigating#native-history-api)

## Shared understanding

- [x] User confirmed.

I’m treating “2036” as the existing Money dashboard style, applied to the listed pages with their current workflows. Does that match what you want? You can reply “just start with that scope” to skip the brainstorm.

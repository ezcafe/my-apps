Result: clean

## Reviewed cases

- **Widget grouping.** Interleave category types and parents in the fixture. Assert Income precedes Expense, siblings stay together, and filtering out a parent retains the order and labels for its visible children. Verify the widget in the browser.
- **Analytics distribution.** Use the legacy workspace timezone with a transaction on the December boundary. Assert the focused service and browser regressions fail before the alias fix. Assert Distribution and Insights return data with no GraphQL errors, month and day buckets use local time, and the stored timezone stays the same. Include uncategorized and excluded rows, a total over int4, a canonical name, an unrelated name, and the UTC default.
- **Chip fields.** Verify frequent choices render above labeled inline search, matches render below it, browse results stay visible when keyboard focus moves to a chip, and a rare selection stays visible when the search changes. Cover no matches, clearing, single and multiple selection, and existing form defaults and submission values. Check representative migrated pages, narrow layouts, both themes, and matching skeletons. [Playwright locators](https://playwright.dev/docs/locators)

The cases specify expected behavior and use the shared Git worktree as the baseline. Capture each bug's failing regression before changing production code. The browser assertions should use visible state and control roles rather than chip classes.

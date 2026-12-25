clean

# Regression test plan review

- Reproduce each reported bug on the current branch. Add a focused test and a browser regression for each user-visible bug. Run both against unchanged production code and confirm that the assertions fail for the reported behavior before fixing it. Keep those tests and rerun them after the fix.
- Test summary freshness against the actual Yoga cache setup using an identical query and session before create, after create, and after edit. In the browser, assert visible totals after each save without reloading and use a disposable workspace. Check both income and expense and keep the workspace and period fixed.
- Test both widget URLs, returning to Transactions from each widget, reloading from a direct link, and Back and Forward. Check the active widget as well as the URL. Verify the shared keyboard path and the existing quick-add and edit links.
- Use interleaved category fixtures from multiple parents and both types. Confirm siblings stay together and that search keeps a matching child visible when its parent is absent. Check the filter arrow in both disclosure states, including with a filter count.
- Exercise all nine routes in light and dark. Cover settings actions and both import flows with test data, including preview, error, confirmation, and success. Check loading layout against the live page. Report the exact checks blocked if test credentials or data are unavailable.

Use browser assertions that wait for the observable state to settle, such as `toHaveURL` for navigation. [Playwright assertions](https://playwright.dev/docs/test-assertions)

Result: clean

## Planned cases

- Extend the existing return URL unit test with an exact Investments home link and rejected sibling, lookalike, and foreign destinations. The exact home link should fail before the change.
- Extend the existing signed-in browser matrix, which already covers 320px and 1280px in light and dark and holds the first investment summary response to measure loading height. Add assertions for the new layout and navigation that fail against the current pages. Keep the expectations for unchanged detail and insights pages.
- Mock an eligible investment account, a non-investment account, and a preview row. Check that the full ledger link has the expected dates and account IDs, and that no full ledger link appears when eligible IDs are absent. Use role locators and retrying assertions for async content. [Playwright assertions](https://playwright.dev/docs/test-assertions)
- Record the failing assertion before editing production code. If authenticated E2E setup blocks the run, use a focused component test for an observable UI change and report the remaining browser verification gap.

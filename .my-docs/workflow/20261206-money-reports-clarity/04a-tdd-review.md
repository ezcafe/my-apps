Result: clean

# Test plan review

The planned cases cover each approved change through focused code checks and normal browser entry points. They cover real zero versus missing data, filter reset and pagination, both rule types, terminal import outcomes, and skeleton order.

- [x] Reports opens through ordinary navigation and the existing reload and Back check remains useful.
- [x] Cases name the expected behavior and include a way to demonstrate the failure before edits.
- [x] Browser checks account for authentication and keep mocked import test actions away from real workspace records.
- [x] Reports, filters, and imports distinguish loading and errors from successful empty or partial results.
- [x] Loading checks cover both ledger fallbacks and light and dark rendering.

Prefer role and label selectors for browser checks. [Playwright locator guidance](https://playwright.dev/docs/locators)

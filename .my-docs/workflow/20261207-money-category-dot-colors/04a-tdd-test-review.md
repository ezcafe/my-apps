**Result:** clean

# TDD test plan review

- **Palette slot** Use ID `00000000-0000-4000-8000-000000000001`. Its signed hash is negative and its unsigned value selects slot 5 in the eight-color palette. Check that both themes use slot 5 in each preset. This catches negative modulo falling back to slot 0.
- **Category search** Use two alphabetically ordered expense categories with distinct names. Wait for both rows, capture the second dot's computed background, then search for its exact name and verify it is the only visible row. The existing code moves this dot from slot 1 to slot 0, so it fails the color assertion. Repeat in light and dark. [Playwright computed CSS assertions](https://playwright.dev/docs/api/class-locatorassertions#locator-assertions-to-have-css)

# Tasks (TDD-ready)

## Planned tests

| Case | Failing test name | Covers |
|---|---|---|
| Palette slot | `colorByKey keeps the same palette slot across light and dark` | ID-based selection, a signed hash that requires an unsigned result, and theme resolution |
| Widget regression | `keeps the category dot color after searching in light and dark mode` | Computed background stays stable when the search moves the second category to the first row |

1. Reproduce the old behavior. Create two expense category fixtures with distinct names. Open Categories and search for the second one. Its previous color changes to the first palette color.
2. Add the named focused test in `lib/theme-chart-palette.test.ts`. Use a valid ID with a negative signed hash to catch a regression in the unsigned conversion. Compare the slot in both styles and both modes.
3. Add the named regression in `e2e/money-2036-pages.spec.ts` or the existing command-center spec. Use the existing Money workspace test setup and category lookup fixture. In each theme, capture the second dot's computed `background-color`, search for that category, confirm it is the only result, and assert the same CSS value. Verify the test fails on the old code when authenticated browser setup allows it.
4. Add the key-based palette helper and use it for the category dot in `components/money-command-center.tsx`. Update the category loading row placeholder to mirror the live row.
5. Rerun the focused and browser tests. Check the category row in light and dark and record which checks ran.

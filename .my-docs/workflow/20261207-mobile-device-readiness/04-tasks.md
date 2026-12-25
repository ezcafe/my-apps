# Tasks

## Planned tests

| Case | Failing test name | Covers |
|---|---|---|
| Navigation | Current navigation stays identifiable while a different link is hovered | Correct active route and current attribute, visible persistent selection cue, at least 44 × 44 CSS pixel rail targets |
| Tabs | Help tabs expose their selected panel and separate keyboard focus from selection | Tabs relationships, one tab stop per group, nested panel IDs, keyboard selection and focus visibility |
| Ledger | Transaction mode can be changed by keyboard and remains visible at phone width | Checked state and visual cue, mode filtering, existing applied-filter summary |
| Heading | Narrow Money headings keep the complete title and primary action in view | Text reflow, activating the action, and loading heading geometry |

## Build order

1. **Navigation.** Add focused render or matcher coverage where it detects a regression and a browser test on routes that do not require authentication. Allowed files are the shell, shared drawer, and their focused tests. Keep existing current matching and public destinations.
2. **Tabs.** Add contract coverage for IDs and selected panel state, and exercise keyboard input through Help. Allowed files are the shared primitive, both callers, and focused tests. Keep nested groups independent and the existing tab panels intact.
3. **Ledger.** Start with a failing focused state/interaction test and an authenticated browser reproduction for the user flow. Use a disposable authorized fixture for tests that change data. Allowed files are the stream, relevant shared tokens or skeleton, and their tests.
4. **Spacing and narrow headings.** Add a failing focused layout contract and a browser check at a narrow viewport before editing. Allowed files are the shared heading, corresponding skeletons and narrow control layouts, plus tests. Retain actions and reading order in both themes and both presets.

Validate the normal route entry points, browser tab order, narrow wrapping, and absence of loading layout shifts. Report unauthenticated or headset-only verification gaps.

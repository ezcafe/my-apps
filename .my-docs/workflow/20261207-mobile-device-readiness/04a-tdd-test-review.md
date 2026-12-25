**Result:** clean

## Planned cases

| Case | Focused check | Browser reproduction and evidence |
|---|---|---|
| Current navigation | Cover the rendered current link and persistent marker. Reuse existing route matcher tests if a matcher behavior changes. | Use the public Baby shell for the desktop rail and the public app menu for the drawer. Keyboard focus or pointer hover on a neighboring link must leave the current page marker visible. Check one current link per navigation set and a nonoverlapping clickable rail target of at least 44 × 44 CSS pixels. |
| Shared tabs | Check each tab's selected state and its unique, reciprocal relationship to a panel. Cover independent nested groups. | Open public Help. Tab into the group, move with arrow keys and check wrapping. Verify that focus is visible, the selected tab and its panel agree after activation, and only one tab per group is in the page tab order. |
| Ledger mode | Strengthen the existing transaction stream component contract for native grouped radios and retain the filter mode and summary results. Existing stream and summary tests cover the underlying filters. | Open Transactions in a signed-in local test workspace. With the filter disclosure open at 320 CSS pixels, change mode by keyboard and verify checked state, visible selection, and updated filter summary. Use a representative existing fixture with matching and excluded rows when checking results. |
| Narrow heading | Cover shared heading and loading fallback wrapping and action layout. Preserve heading text and action label in the rendered contract. | Measure title and action bounds at 320 CSS pixels. Check both fit, the title can wrap, and the action is reachable. Compare loaded and delayed loading geometry where the route exposes the fallback. Use public coverage of the shared heading when available and keep Money route coverage behind the real signed-in fixture. |

## How to run

- Run each focused check with the repo's `pnpm test` runner and each browser case with the existing Playwright configuration. Confirm the failure is about the reported behavior before editing production code.
- Test both Quiet and 2036 in light and dark across representative narrow and wide layouts. Use role and accessible-name locators for interaction, computed layout or visual inspection for clipping and active marks, and public routes for checks that do not need workspace data. Mobile emulation results cover the tested browser configuration. [Playwright emulation](https://playwright.dev/docs/emulation)
- A readable file exists at the repository's default `e2e/.auth/user.json` path. Its session and environment are unverified. Point `E2E_STORAGE_STATE` to an authorized local test fixture and confirm the target workspace before running. Missing state leaves the authenticated cases unverified. A configured state that redirects to login is an error. Keep fixture files private. [Playwright authentication](https://playwright.dev/docs/auth)

App code and test files are untouched. The planned checks are ready for the gated build.

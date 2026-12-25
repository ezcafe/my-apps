# Test log

**Result:** success  
**Test path last run:** full  
**Smoke source:** Smoke-Task  
**Updated:** 2026-12-07T07:20:08+07:00

## Smoke

**Result:** smoke-pass

- A separate signed-in Chromium run passed all seven responsive UI checks. It covered the current navigation marker during hover and after a landscape resize, selected and focused Help tabs, narrow headings across both presets and themes, and keyboard selection with updated filter summary in Money Transactions.
- The Quiet light Help page had no horizontal overflow at 320 or 1280 CSS pixels. Cropped screenshots showed a distinct selection underline, stacked tabs at 320, and one row at 1280.
- This evidence covers Chromium. A headset or spatial browser simulator was unavailable.

[Playwright viewport and device configuration](https://playwright.dev/docs/emulation)

## Suite / e2e

- The signed-in responsive Chromium suite passed all eight cases. It checks current navigation during hover, after resizing and after a route change, Help tab selection and keyboard focus, the Money Spending and Transactions marker, heading reflow with both presets and themes, and keyboard selection with an updated filter summary at 320 CSS pixels.
- The existing 390 CSS pixel Money Quick Add and filter readability case passed in isolation and in the supplemental run.
- The repository unit suite passed 1,785 tests and skipped 32. Its bundled module-mock suite passed 25. The separate `pnpm test:module-mocks` command passed 23. Typecheck and `git diff --check` passed. Lint returned zero errors and 53 warnings.
- An additional Budget spec timed out waiting for Scope before opening the creation form. Its route implementation and spec are unchanged from HEAD. An independent signed-in browser check opened Add budget, selected Account, and confirmed the pressed state without saving. The scoped responsive cases and required checks passed.
- Signed-in browser checks against the local fixture were read-only. Headset and spatial browser behavior still need device or simulator verification.

[Playwright browser context and authentication](https://playwright.dev/docs/auth)

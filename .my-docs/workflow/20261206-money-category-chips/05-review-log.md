# Code review log

**Overall Result:** clean

## Adversarial

**Result:** clean

- The browser regression now passes when Enter selects a rare category chip and moves it above the search box. The chip group restores focus after the activated button is replaced and falls back to search when the item is no longer rendered. The restore checks that the activated button had focus and that the browser dropped it before focusing either control. [W3C Button Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/button/) · [React DOM focus with refs](https://react.dev/reference/react-dom/components/common)

## Quality

**Result:** clean

- The shared chips use native buttons, selected-state attributes and existing 2036 tokens. The native select replacements use the original controlled values and existing submit validation. Legacy picker callers outside Money still have their original default.
- The Categories widget keeps Income and Expense separate and the hierarchy walker tolerates missing parents and cycles. Analytics normalizes the verified legacy timezone at the shared loader without changing the saved workspace value.
- The build updated the associated picker skeletons and verified representative forms in Chromium. No other critical or major issue was found in the reviewed code.

## Merged

**Result:** clean

- **API.** Distribution and Insights keep their existing GraphQL inputs, outputs, validation, and workspace scope. The authenticated December check covers both payloads and asserts that GraphQL returns no errors. See [API review](05-lens-api.md).
- **Database.** Analytics maps the legacy timezone before caching it for the workspace. The query still uses a bound scalar and preserves its date bounds, filters, and aggregate types. The original SQL succeeded when replayed with the supported timezone. See [database review](05-lens-db.md).
- Neither review found a critical or major issue.

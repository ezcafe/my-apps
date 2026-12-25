# Review fixes

Result: verify-pass

- Cash flow estimates explain how monthly records are averaged and that partial months count.
- Each Reports breakdown shows its own failure and retry control, keeping working charts visible.
- The ledger returns to page one when applied filters or the workspace change. Searching the current page keeps pagination available.
- ZIP review uses the same readable section labels as its result panel.
- Three focused regressions failed before the fix. The focused suite passed all 46 tests after it. Typecheck, changed-file lint, and diff checks passed. Browser cases are available for independent verification.

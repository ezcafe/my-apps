# Build tasks

- [x] Write failing tests first for the overview heading action labels and destinations. Update the existing Investment and Loan header tests and preserve tests for entry, settings, and Insights visibility.
- [x] Add a failing authenticated Chromium test with fixtures for the changed summaries and rows. Exercise 320 and 1280 CSS pixels, both themes, overview actions, Loans filtering, and detail installment browsing. Use fixture delays to test at least the changed summary and row loading states. Use stable accessible names where available and confirm a specific expected assertion fails before changing production code.
- [x] Apply the header and summary changes. Reuse Money tokens and statement typography, and match each summary's loading layout. Keep calculation inputs, currency semantics, and existing controls.
- [x] Flatten narrow rows and align listed skeletons. Check both the route and query loading variants, including the Investments embedded ledger and loan detail pagination.
- [x] Run focused tests, full unit tests, TypeScript, and Chromium. Inspect the changed views and placeholder geometry in all four width and theme combinations. Use the isolated Kiri setup or an updated local app instance.

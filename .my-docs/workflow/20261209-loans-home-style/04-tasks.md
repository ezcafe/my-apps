# Build and verification tasks

- [x] Add a failing check for the Loans home metric rows, six ordered data columns, filter selection, and unchanged detail link. Extend the existing Finance statement Playwright spec with its mocked data. Use the light/dark and narrow/wide coverage already in the spec. Assert table overflow stays inside the section on small screens.
- [x] Add a failing focused check for the shared live/loading column layout and Loans-only summary variant where a source-focused test fits existing conventions.
- [x] Reuse Money's inline metric primitive in the Loans home and mirror its secondary stack in the loading view. Preserve APR help and avoid changing Insights and kiosk.
- [x] Replace the old direct filter group with Money's filter-appearance picker and existing filter options.
- [x] Replace the current list with a semantic Activity-style table. Share its scaffold with placeholders for route and client loading.
- [x] Run the focused tests, then type checking and lint for touched files. Check light and dark themes and narrow and wide layouts. Review the diff for parity and to ensure existing working-tree changes remain in place.

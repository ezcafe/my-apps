# Money code map

**Result:** done

## Dashboard

- `app/(shell)/money/(tabs)/page.tsx` reads query parameters and passes a location to `MoneyCommandCenter`. `lib/money-home-url.ts` currently recognizes Transactions, Reports, Settings, and Quick Add only.
- `components/money-command-center.tsx` combines the URL view with local command input. The widget jump changes local command state. Review the chip's active toggle, command aliases and keyboard shortcuts together when tracing the Transactions switch.
- The Categories branch already renders separate Income and Expense sections. It filters each section from `filteredCategories` and renders rows in that order. Trace the lookup data for parent information and use it within each section.
- `components/money-widget-filters-button.tsx` renders the label and optional active-filter count. It exposes `aria-expanded` and renders no arrow. Accounts, Categories, and the transaction stream share the button.
- `components/money-ledger-summary-stats.tsx` reads the workspace and filter-specific summary through TanStack Query. Quick add and the full transaction form both call `invalidateMoneyWorkspaceQueries` after successful writes. That helper invalidates the `money` query root and refetches active queries. Check whether the refetch returns fresh data. The Money Yoga server response cache has a 45-second summary TTL, and its entity-based invalidation may miss a JSON summary. This is a hypothesis to test.

## Settings and import

- The seven pages under `app/(shell)/money/(tabs)/settings/` wrap their matching sections in `components/money-settings/`. Merchants and Tags share `money-settings-named-entity.tsx`. Include the settings layout and `components/money-tab-content-fallback.tsx` when checking loading parity.
- `app/(shell)/money/(tabs)/import/page.tsx` uses `MoneyCsvImportWizardLazy`, which loads `components/money-settings/money-csv-import-wizard.tsx`. That route has its own layout and loading file, and a matching wizard skeleton in `components/money-csv-import-wizard-skeleton.tsx`.
- `app/(shell)/money/import/all/page.tsx` uses `components/feature-import-all-wizard.tsx` and has its own preview and commit endpoints. Review the parent route loading boundary for parity.
- The existing 2036 tokens are in `app/globals.css`. `docs/DESIGN_GUIDE.md` covers shared UI primitives, concentric radii, CSS interaction states, and light/dark checks.

## Existing coverage

- `components/money-command-center.test.ts`, `components/money-details-disclosure.test.ts`, and `components/money-transaction-stream.test.ts` cover dashboard structure and disclosures.
- `components/money-settings/money-settings-2036.test.ts` asserts existing 2036 layout choices for the settings sections and CSV wizard. Read these expectations before changing styles.
- `e2e/money.spec.ts` is the starting point for browser regression coverage. The skim did not run tests or change application code.

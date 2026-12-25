# Money UI design

**Result:** done

## Approach

- **Update the current components in place (recommended).** Example: render the current Reports summary values above the estimate and use the existing query results for loading and failure. This preserves route and cache behavior. Its main cost is matching each existing fallback and variant.
- **Create new view components for every screen.** Example: a new report shell that accepts a period, a summary, a forecast, and charts. It could simplify completely new views. Here it would repeat layout code and increase the number of affected components.

## Page changes

1. **Reports.** Show Income, Expenses, and Net cash flow for the applied period before the estimate. Label the chart Cash flow estimate and explain that it uses average monthly income minus expenses. Offer 30 days and 1 year through keyboard-operable controls. Show exact actual and estimated endpoint amounts in text and define the chart's two line styles. Remove Debt-free, Debt Velocity, and Portfolio Drift without debt, portfolio, or a product-approved target. Use a reserved summary and chart area while loading, inline unavailable and retry when required queries fail, and an empty state for missing monthly history. Preserve successful actuals if the estimate request fails. Keep the existing breakdown charts accessible.
2. **Overview and Quick Add.** Give the compact activity list a Recent transactions title and View all transactions link. Expose Add transaction directly. Keep command shortcuts in a disclosure and use the workspace currency in the input example. Confirm amount, account, category, and date before submission and give optional fields a Details disclosure.
3. **Filters.** Keep applied date range and current scope visible outside the filter tray. Keep draft filter values separate from applied filters. Badge criteria and show selection count in the bulk control. For filtered results, use No matching transactions and one action that clears the active criteria. Keep the Add transaction action for a successful unfiltered empty ledger.
4. **Settings.** Show saved Budgets and Rules first. Open creation forms with one Add action per collection. Rules can use a single Add rule flow with explicit merchant or categorization type if both forms are available. Call Recurrence Recurring transactions and consolidate duplicate empty-state actions. Keep import and export secondary.
5. **Imports.** Share a Review, Confirm, Result sequence using existing primitives. Keep the CSV review counts together with the error download. Present ZIP success, failure, and partial success in a persistent panel with readable kind labels, committed kinds, the failed kind, and a return action. Keep machine keys out of user text.
6. **Bills and Savings.** Use common period and filter, summary, trend, records order. Keep the same regions and sizes in the route, Suspense, and in-page loading cases. Label a full-workspace CSV export explicitly wherever the existing endpoint produces one.

Use shared Money surfaces, semantic tokens, existing action primitives, and matching skeleton radii. Verify keyboard, narrow widths, light and dark, and pending, ready, empty, and failed states. [Accessible charts guidance](https://analysisfunction.civilservice.gov.uk/policy-store/charts-a-checklist/)

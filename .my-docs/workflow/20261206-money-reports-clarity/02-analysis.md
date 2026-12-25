# Money UI audit changes

**Result:** done

- **Reports:** The widget supplies income, expenses, net, and monthly flows. Zero fallbacks appear before queries succeed. The forecast receives no loan balance. Its portfolio and debt labels do not describe its inputs.
- **Overview and ledger:** Both views share the transaction stream. The compact stream disables paging. Add and destination shortcuts already have links that can be reused.
- **Filters:** The filter badge currently adds selected rows to applied criteria. Empty rows use the no-history action regardless of whether any filter or search was applied.
- **Settings:** Add forms appear before saved budgets and rules. Accounts and named collections already demonstrate the list-first pattern.
- **Import:** CSV already has a staged flow. ZIP receives committed and failed kind information and clears the preview after reporting a partial commit in a toast.
- **Bills and Savings:** Both live routes request summary stats. Their route skeletons use the shared default with no summary strip, and the in-page pending state should reserve the live trend.

Use local UI state and existing responses. The scope is UI=yes, API=no, DB=no, auth/PII/schema=no. Use plain chart labels and explain what each series measures. [ONS chart text guidance](https://service-manual.ons.gov.uk/data-visualisation/guidance/chart-text)

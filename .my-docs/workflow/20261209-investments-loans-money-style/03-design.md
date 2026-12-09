# Design

**Result**: done

## Options

### Reuse Money styles with focused feature changes

Example. Apply the Money statement amount typography to Results and Remaining, render secondary amounts beneath or beside the lead, and use the same responsive row classes for the live Loans list and its placeholder rows.

- **Pros**. Preserves feature fields, query states, routes, and chart controls. Reuses familiar visual rules and supports matching skeletons.
- **Cons**. Investments and Loans still own their section markup. Some CSS classes may need a small shared component or shared constants.

### Use a single statement component for all five routes

Example. Pass each route's metrics and rows into a shared statement with slots for charts, status, and actions.

- **Pros**. Gives every page the same frame and summary order.
- **Cons**. The general component would need slots for different tables, pending states, urgency, and chart drilldowns. That increases the chance of changing behavior shared with Money.

**Recommendation**. Reuse Money styles with focused feature changes. Keep a small shared frame only where both live summaries and their skeletons have the same structure.

## Page changes

- On Investments overview and Insights, make Results the clear lead amount. Keep Open notional, Realized P&L, and Open lots quieter. Preserve the summary ranges, explanations, signed values, and current data sources.
- On Loans overview and Insights, make Remaining the clear lead amount. Keep other summary metrics quieter. Preserve the urgent signals, current currency formatting, and filter behavior.
- Use the shared Money teal ghost heading action with plus icon and visible text for overview creation. Use Add activity and Add loan with their existing destinations. Keep existing route visibility and loan detail options.
- Place investment snapshot sections in a container-aware grid that can stack and wrap. Keep held and open activity rows flat and leave the embedded transactions workflow intact.
- Flatten mobile Loans overview and installment rows to hairline dividers, allowing long names and amounts to wrap. Preserve the order of displayed fields and existing links, filters, pagination, and payment actions. Keep the existing desktop tables.
- Keep Insights primary charts and More insights content. Use semantic tokens in both themes, retain chart theme colors, and keep existing chart interactions.
- Align the overview page skeletons, shared Insights skeleton, partial summaries, loan detail ledger skeleton, and in-table paging skeleton with the changed live structures. Use the same grid and row classes where useful. Omit overlays and fake actions from keyboard focus.
- Change UI and tests only. Data queries, calculations, endpoints, schema, auth, and mutation behavior stay as they are.

## Verification

Use populated and delayed fixture responses, checking 320 and 1280 CSS pixels in light and dark. Assert visible action labels and destinations, no horizontal overflow at the page level, filter and ledger controls, and stable alignment through loading. [Next.js loading convention](https://nextjs.org/docs/app/api-reference/file-conventions/loading) · [Playwright emulation](https://playwright.dev/docs/emulation)

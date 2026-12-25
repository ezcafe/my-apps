# Grill log

**Result:** frontier-empty

- **Scope** follows the user's request for a rewrite of the detail UI using the Loans home pattern. The work is limited to that surface and its loading states.
- **First glance** follows the existing brief and home hierarchy. Lead with the balance and supporting metrics, then make the next payment amount and action easy to find in a short status row.
- **History** follows the detail's existing interaction contract. Keep the schedule primary, with its existing filters and paging. Put the payoff chart last with its legend and drilldown intact.
- **Exceptional states** follow the present data model. Overdue, due soon, normal upcoming, and paid off retain their distinct messages. Existing empty, loading, and error paths stay available.
- **Responsive behavior** follows home and the design guide. Use the given shell width, natural wrapping, and section-local container queries. The shared design tokens define both themes.

These decisions follow the request, the brief, and the current behavior. No open product tradeoff changes scope or requires a choice.

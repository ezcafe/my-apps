# Loans home analysis

**Result:** done

- Money home renders Income and Budget through MoneyStatementMetric. The label and regular-weight value share a line, with a muted label and normal foreground value. MoneyStatementFigures stacks them below the main amount. Loans currently uses a three-column metric grid through LoansInsightsStats. Restrict the new layout to the home variant because Insights and kiosk use the same component.
- Money's Activity preview uses a flat top rule plus ruled rows, 48px base row rhythm, muted dates, regular-weight descriptions, right-aligned medium amounts, and accent link hover. Loans currently uses those tokens in a three-field list. A six-field section needs semantic column headers and its own layout.
- Money's Account picker for statement entry is MoneyRowPicker with compact filter appearance. Loans can use its option kind for the existing choices and keep the single selected filter.
- The current loan list payload already provides name, nextDueDate, paymentMinor, percentComplete, remainingMinor, currency, and status. Use the existing date and status helpers, including the overdue and due-soon tests. Keep due-first sorting and the detail link.
- Route and in-page loading both use LoansOverviewPageSkeleton. It currently renders a three-column summary and a three-field Activity-style list, which need matching Loans-specific variants.
- The working tree contains existing Loans and Money edits. Build on current files and leave the broader Investments work alone. This change has no API, database, auth, personal data, or schema work.

[W3C accessible data tables](https://www.w3.org/WAI/tutorials/tables/)

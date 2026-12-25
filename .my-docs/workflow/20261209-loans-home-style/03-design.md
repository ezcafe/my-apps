# Loans home design

**Result:** done

## Option A — reuse Money primitives and add a Loans table frame

Use MoneyStatementMetric for the three lines and MoneyRowPicker with filter appearance for the existing status options. Build the six-column view with the shared Table primitives, using Money Activity's flat hairline edges and matching row typography and spacing. For example, Weather Loan | 25 Dec | 1.000.000₫ | 20.0% | 8.000.000₫ | Active uses a normal title link, muted date and status, and right-aligned figures.

- **Pros** — Shares the reference styling and picker behavior. Gives screen readers column headers. The loading and live views can share the column definitions and filter footprint.
- **Cons** — The Table primitive's default padding and background need local overrides to match Activity.

## Option B — copy Activity's list layout with a six-track grid

Render a list of six-item rows with headings styled separately. For example, each item is a six-track grid link, with the matching grid on the headings.

- **Pros** — Retains the preview's full-row link and easy reuse of list-level styling.
- **Cons** — Requires extra accessibility work to associate cells with headings. The shared Table primitive already provides those associations.

## Recommendation

Use Option A. Keep the current primary Remaining amount, secondary values, data sources, date order, overdue reminders, empty states, and links. Apply Money's stacked one-line metric style only to the Loans home. Keep the APR explanation accessible. Preserve full amount formatting with each row's currency and the previous one-decimal percentage display. Use an em dash for missing or paid-off next dates. Use the name as the keyboard-accessible link.

Keep one horizontally scrollable table inside the section on narrow screens. Use semantic column headers and a labeled scroll region. Apply Activity's quiet row style with a sharp frame, hairline rules, and no card or vertical borders. Keep currency and percentage headers aligned to their values. Use the same header, column sizing, and row frame for loading placeholders.

Use the Money Account picker pill, chevron, and tray appearance via MoneyRowPicker's option mode. Keep All as the default, plus Overdue, Due soon, Active, and Paid off. Keep filter empty-state feedback and return focus to the filter after selecting or pressing Escape.

Mirror the live area with a single picker placeholder and three compact secondary metric lines. Leave other FeatureStatementSummarySkeleton consumers at their present layout. Check that the first load and in-page loading both show the revised shell. Verify light and dark modes.

**Proposed Has:** UI yes, API no, DB no, auth/PII/schema no.

[W3C accessible data tables](https://www.w3.org/WAI/tutorials/tables/)

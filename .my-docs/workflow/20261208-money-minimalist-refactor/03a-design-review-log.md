Result: clean

## Statement design review

- **Visual hierarchy.** The revised phone layout gives the spending figure the most space. A single month control, a quieter income line and date-grouped activity remove the repeated period and metric cards. Entry and detail lead with the amount. Reports retain charts, while Settings and Import use labeled controls suited to their tasks. The build plan includes the Money-specific design guide change.
- **Readability and access.** Signed amounts, currency labels and text or shape for selection preserve meaning in both themes. The month control has an accessible state and returns focus on dismissal. The plan exercises long values, wrapping at 320 CSS pixels and loading geometry. Actual contrast, focus visibility and reflow still need browser verification. [W3C use of color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color) · [W3C reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow)
- **Money and navigation.** The headline totals use eligible accounts in the workspace currency, with a defined zero for an empty eligible set. Each activity row keeps its recorded currency. View all carries the selected month and Spending scope. The detail return link restores the applied query. The plan also checks the general Transactions menu entry and a slow workspace switch.

No critical or major design findings remain. The run card scopes this revision to UI. Build and visual verification are pending.

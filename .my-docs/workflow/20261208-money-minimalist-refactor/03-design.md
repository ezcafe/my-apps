# Money workspace rebuild

Result: done

## Recommended design

**A. Monthly statement (recommended).** A parent opens December, reads spending at a glance and opens Lunch to inspect the account. The statement gives recent purchases a direct path. Category comparisons take one more action through Reports.

**B. Category dashboard.** A parent opens December and selects Food from a ranked list. Comparing categories is quick, but finding Lunch takes another action. The requested spending-first design uses A.

## Phone wireframe

```text
☰  Spending                      Add

December 2026 ⌄

2,460,000  VND
Income  8,000,000 VND

Activity                    View all
────────────────────────────────────
08 Dec   Lunch               −50,000 ₫
         Groceries          −315,000 ₫
────────────────────────────────────
07 Dec   Salary           +8,000,000 ₫
```

Use one continuous page surface. Set the spending number in large, tightly spaced tabular digits with a smaller baseline-aligned currency unit. Give income one quiet line. Use whitespace between the header, amount and activity. Only the activity rows use hairlines. Add is a small visible teal text action named “Add transaction”. Keep its hit area generous. The month button opens month selection, exact start and end dates, and included account types. It announces its expanded state, supports Enter and Space and returns focus when dismissed. [W3C disclosure pattern](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/)

Align local dates in a narrow gutter, merchants in the middle and signed amounts on the trailing edge. Each date group has an accessible date label. Detail shows muted category and account labels with readable values. At wide widths keep the same reading order and limit the statement width. At 320 CSS pixels let merchant text wrap and long amounts move to a full-width line before clipping. [W3C reflow guidance](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)

## Spending scope, period and currency

- **View all.** December's link opens `/money/transactions?scope=spending&month=2026-12`. Parse the scope with the existing preset resolver. Resolve the validated month to local calendar boundaries through the shared date helpers. Use the same boundaries and Spending preset for the home ledger and the destination. The preset excludes savings, investment and loan accounts. Direction, search and other filters can narrow that scope. The ledger labels the active preset and selected period, and Clear filters retains both. A deliberate scope or date change updates the URL. Opening Transactions from the menu starts in its general scope.
- **Returning from detail.** Store the originating internal Money list route and its applied query in the detail link. Reuse the route parser to validate return destinations. A visible return link and browser Back restore scope, dates and applied filters. Keep breadcrumbs tied to the Transactions section. Detail opened without list context returns to the general ledger.
- **Currencies.** Label Spending metrics with the active workspace's default currency. Use the existing account filter to request report totals for eligible accounts in that currency. When that account set is empty after lookups finish, return zero for the two metrics. An empty account filter would request an unscoped sum. The Spending ledger and View all both include the full Spending scope. Each row and detail use the recorded account currency. Avoid daily subtotals across currencies. Use the same currency separation in any rebuilt aggregate display, including Reports, and use account currency for account balances. Recompute reads when workspace or applied filters change and keep prior-workspace records out of the pending view.

## Screens and actions

| Destination | Composition and behavior |
| --- | --- |
| Spending · /money | One header with menu, Spending and Add, one month disclosure, one large spending amount, one income line and dated activity rows. View all carries the Spending preset and selected month. |
| Transactions · /money/transactions | Search and Filters precede date-grouped records. Show the active scope, period and filter count. Reuse supported ledger filters, paging, selection, bulk edit and delete. Selecting records swaps in the selection toolbar. Provide Clear filters within the active scope and period. |
| Add · /money/new | Lead with the editable amount and small currency unit. Follow with a labeled kind selector, plain account and category controls as appropriate, and Save. Transfer exposes both accounts. Date defaults to today in the existing workspace flow. Keep supported entry fields, recurrence and optional details behind a labeled disclosure. Confirm the saved amount in the toast and return to the ledger. Invalid or failed saves retain the draft. |
| Detail · /money/transactions/[id] | Lead with the recorded amount and currency, then show merchant, date, accounts and classification in aligned text rows. Put Edit in the heading and Delete behind its existing confirmation. Return to the originating filter and period. Handle missing or inaccessible records using the existing access rules. |
| Accounts and Categories · /money/accounts and /money/categories | Accounts show balances by currency and open scoped activity. Categories group by income or expense and show their existing hierarchy, period totals and filtered activity. Link to the appropriate management editor. |
| Bills and Savings · /money/bills and /money/savings | Render the respective existing ledger preset with its totals, scoped rows, filters and record actions. Honor workspace visibility preferences. |
| Reports · /money/insights | Period selector, existing KPIs, spending by category and income versus expense. Place further available reports under More insights. Label chart values and use links opening the matching ledger scope where supported. |
| Settings · /money/settings | Workspace preferences first. Link to Accounts, Categories, Merchants, Tags, Budgets, Rules and Recurring transactions under their existing settings paths. Each management page has a heading action, searchable records where supported and its existing create/edit/delete operations. |
| Import · /money/import | Choose data kind or combined import. Recompose existing file selection, mapping/preview, validation and completion steps around one action per step. Keep supported per-kind paths, combined import and entry links from management pages. Link from completion to the relevant records. |
| Shell entry points | Rewire links from the shell, signed-in landing, feature menu, settings, reports and shared pickers to the chosen routes. Replace retired view query links in first-party callers and tests. Keep Workspace selection and shell navigation accessible. |

## Visual and interaction contract

Add a Money statement pattern to `docs/DESIGN_GUIDE.md` during implementation. For these screens it supersedes the KPI-card grid and separate period chip. Use one heading per destination. On financial lists lead with the relevant balance or total, then aligned records. Reports retain data-bearing charts with shared palette colors. Settings and Import use flat lists, labeled controls and one primary action per step.

Keep Inter, shared primitives, semantic tokens and sharp tables in both themes. Use teal for Add, selected controls and focus, with shape or text to identify selection. Use specific CSS transitions and suppress nonessential motion when reduced motion is enabled. Preserve accessible names, visible errors, keyboard operation, 44-pixel icon targets, focus return and tokenized control radii. [W3C reduced-motion technique](https://www.w3.org/WAI/WCAG22/Techniques/css/C39)

For route loading, Suspense and refresh, reserve the actual header, month, amount baseline, income line, activity heading and date/merchant/amount columns at each width. Keep known controls mounted during refresh. Match the corresponding entry, detail, ledger, reports, settings and import skeletons to their live sections. Verify delayed data in both themes. [Next.js loading convention](https://nextjs.org/docs/app/api-reference/file-conventions/loading)

Show an Add action for an empty workspace and Clear filters for zero matches. On a failed read show an inline alert with Retry for the failed region, carrying the current workspace, scope and period into the retry. For entry errors use the existing field messages or a form alert, keep the draft and disable duplicate submissions while saving. Announce a successful save with the existing toast and refresh affected queries. A missing or inaccessible detail uses the existing access behavior and provides a way back to Transactions. [Next.js error handling](https://nextjs.org/docs/app/getting-started/error-handling)

Clarity check completed. Use the installed libraries and existing service contracts. Keep Money routes under the existing registry entry and scoped provider. Reuse scoped prefetch, hooks, parsers and mutation helpers behind the new screens. [Next.js navigation](https://nextjs.org/docs/app/getting-started/linking-and-navigating)

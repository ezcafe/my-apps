# Build and verification

**Result:** done

- [ ] Reports first. Capture current misleading labels and loading zeros in failing focused and browser checks. Implement actuals, estimate copy and controls, explicit states, and matching skeleton.
- [ ] Capture overview and transaction scope behavior. Add direct entry and ledger link, visible applied scope, filter counts and reset, and an appropriate Quick Add example.
- [ ] Capture first-open and Add behavior for Budgets, Rules, and Recurring transactions. Bring their list and editor order into line and align loading.
- [ ] Capture a partially committed ZIP and CSV review feedback in tests. Show persistent outcomes and short review summaries.
- [ ] Capture Bills/Savings skeleton structure and visible export scope. Align loading order.
- [ ] Run targeted unit and Playwright checks, lint and typecheck. Review light and dark at narrow and wide widths. Leave delivery actions for Gate C.

## Planned tests

| Area | Focused case | Browser case |
| --- | --- | --- |
| Reports | Distinguish pending, failed, empty, and real zero. Preserve actual values if only the estimate fails. Verify the two forecast ranges and unsupported labels. | Open Reports via the widget, read actuals before the estimate, change range by keyboard, reload, and go back. Use mocked query responses for loading, error, and no history. |
| Overview and Quick Add | Check a workspace-currency example and that the current draft values are reflected before save. | Follow Add transaction and View all transactions, open Details, and verify the amount, account, category, and date. |
| Filters | Apply a date and account, verify the effective query and outside-tray scope agree, and clear criteria without removing structural scope. Keep selected rows out of the filter badge count. | Trigger a filtered zero, clear it, then verify the unfiltered empty action separately. A page with older rows keeps pagination. |
| Settings | Check saved records precede the closed creation editor in Budgets and both Rules variants. | Open the creation action and exercise both rule types. Verify the recurring empty state offers one Add route. |
| Imports | Classify partial ZIP results from the response and preview, including failed-first and imported counts. | Keep partial result visible, require a fresh preview, and assert no repeat commit. Verify CSV review has one count summary and preserves the error download. |
| Bills and Savings | Verify route and in-page skeletons mirror the period, summary, trend, and records order. | Check scoped ledger export uses an explicit full-workspace label. Compare light and dark loading and loaded layouts with a delayed response. |

Use mocked read-only responses or import endpoints for browser checks that would otherwise change workspace records. Confirm each focused test fails for the intended reason before editing its production path.

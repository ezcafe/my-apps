# Analysis

**Result**: done

- Results and Remaining are already the first metrics in their respective overview and Insights summaries. Use these same values as the lead amounts with existing currency and date semantics. Keep the other metrics within reach in a quieter group.
- The Loans overview and installment table currently use separate narrow renderers with raised cards. Flatten them into rows while retaining fields, links, filters, payment actions, and accessibility labels. Existing wide tables already provide the right shape.
- Investment holdings and open activities use the same section loading component. Their responsive rows and the embedded ledger loading state need comparison against the live layout.
- The Insights dashboards already group two main charts ahead of More insights. Keep that order and preserve the urgency strip and all chart drilldowns.
- Header action labels and visuals belong in route heading configuration and the shared shell. Keep existing destinations and page-specific action visibility.
- Loading risks include the different loan chart/payment order during urgent states, route and nested fallback mismatches, and different search/filter strips from live states. Use shared class constants or frames for changed sections. Check every affected fallback and keep unrelated route layouts stable.
- Baseline checkout is `127ee0f` on `main`. Two tracked Docker scripts are already deleted locally. Kiri's isolated test stack is healthy and uses temporary mounts. Preserve those local deletions and rebuild or use a local dev process so visual tests exercise the new source.

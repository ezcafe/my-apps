# Analysis

**Result:** done

Loans home renders a flat stack in `LoansDashboard`. It has a statement summary, a short `MoneyStatusStrip`, and a table with a compact filter header. Detail already uses the statement summary tokens but wraps its sections in a nested viewport grid. Its payment callout takes several rows and duplicates overdue wording. The installment list already supports mobile rows, filters, pagination, empty states, and retry.

The route fallback, dynamic page fallback, and workspace/query loading all render `LoanDetailPageSkeleton`. The table reuses `LoanInstallmentsRowsSkeleton` during its own fetch. The payoff chart has a separate dynamic skeleton. Keep all relevant fallbacks aligned with the live layout. [Next.js loading convention](https://nextjs.org/docs/app/api-reference/file-conventions/loading)

Payment actions, management menu, and chart drilldown rely on the current data and callbacks. Relocate them as whole units. The shared finance frame and active adjacent edits belong to an existing workspace change. Detail can use the shell span without changing those files.

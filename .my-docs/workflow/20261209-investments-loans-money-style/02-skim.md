# Route skim

**Result**: done

- Investments overview uses `InvestmentOverviewPage` for summary, holdings, open activities, and the transactions section. Its layout and route use `MoneyInvestmentsPageSkeleton`.
- Loans overview uses `MoneyLoansHome` and `LoansDashboard` for the due banner, summary, filter chips, and loan rows. Its route, layout, and query loading use `LoansOverviewPageSkeleton`.
- Both Insights dashboards share `FeatureInsightsPageSkeleton` through route loading, Suspense, and pending queries. Their first two charts already reflect the design guide. Loans also has an urgency strip.
- Loan detail uses `LoanDetailStats` and `LoanInstallmentsTable`, with desktop and phone renderers. The dynamic detail fallback is `LoanDetailPageSkeleton`. Pagination also has an in-table fallback.
- Overview actions come from `lib/investment-app-header.ts` and `lib/loan-app-header.ts`. The Money family heading merges route actions in shared shell chrome.
